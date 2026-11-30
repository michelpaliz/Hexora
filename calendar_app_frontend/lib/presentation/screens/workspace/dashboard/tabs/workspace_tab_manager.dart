import 'dart:async';
import 'dart:collection';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'workspace_tab.dart';

typedef WorkspaceTabResolver = WorkspaceTab? Function(
  WorkspaceTabSnapshot snapshot,
);
typedef WorkspaceTabSaveHandler = Future<bool> Function();

/// Single source of truth for desktop workspace tabs.
class WorkspaceTabManager extends ChangeNotifier {
  WorkspaceTabManager({required this.businessId});

  static const _persistenceDebounce = Duration(milliseconds: 180);
  static const recentlyUsedLimit = 5;
  static const recentlyClosedLimit = 10;

  final String businessId;
  final List<WorkspaceTab> _tabs = <WorkspaceTab>[];
  late final List<WorkspaceTab> _tabsView = UnmodifiableListView(_tabs);
  final List<WorkspaceTabIdentity> _recentlyUsed = <WorkspaceTabIdentity>[];
  final Map<WorkspaceTabIdentity, DateTime> _lastActivatedAt =
      <WorkspaceTabIdentity, DateTime>{};
  final List<RecentlyClosedWorkspaceTab> _recentlyClosed =
      <RecentlyClosedWorkspaceTab>[];
  final Set<WorkspaceTabIdentity> _dirtyTabs = <WorkspaceTabIdentity>{};
  final Map<WorkspaceTabIdentity, WorkspaceTabSaveHandler> _saveHandlers =
      <WorkspaceTabIdentity, WorkspaceTabSaveHandler>{};

  WorkspaceTabIdentity? _activeIdentity;
  int _activationRevision = 0;
  String? _userId;
  WorkspaceTabResolver? _resolver;
  int _persistenceRevision = 0;
  Timer? _persistTimer;

  List<WorkspaceTab> get tabs => _tabsView;
  WorkspaceTabIdentity? get activeIdentity => _activeIdentity;
  WorkspaceTab? get activeTab => _find(_activeIdentity);
  int get activationRevision => _activationRevision;
  List<WorkspaceTab> get recentlyUsedTabs {
    final result = <WorkspaceTab>[];
    for (final identity in _recentlyUsed.reversed) {
      final tab = _find(identity);
      if (tab != null) result.add(tab);
      if (result.length == recentlyUsedLimit) break;
    }
    return List<WorkspaceTab>.unmodifiable(result);
  }

  List<RecentlyClosedWorkspaceTab> get recentlyClosedTabs =>
      List<RecentlyClosedWorkspaceTab>.unmodifiable(
        _recentlyClosed.where((entry) => entry.tab != null),
      );

  DateTime? lastActivatedAt(WorkspaceTabIdentity identity) =>
      _lastActivatedAt[identity];

  /// General menu navigation resumes a tab without overwriting its arguments.
  /// Explicit deep links should continue to use [openOrActivateTab].
  void resumeOrOpenTab(WorkspaceTab tab) {
    if (_find(tab.identity) != null) {
      activateTab(tab.identity);
    } else {
      openOrActivateTab(tab);
    }
  }

  WorkspaceTab openOrActivateTab(WorkspaceTab tab) {
    final existing = _find(tab.identity);
    if (existing != null) {
      final index = _tabs.indexOf(existing);
      final resolved = existing.copyWith(
        title: tab.title,
        arguments: tab.arguments,
      );
      _tabs[index] = resolved;
      _activate(existing.identity);
      _changed();
      return resolved;
    }
    _tabs.add(tab);
    _recentlyClosed.removeWhere((entry) => entry.identity == tab.identity);
    _activate(tab.identity);
    _changed();
    return tab;
  }

  void activateTab(WorkspaceTabIdentity identity) {
    if (_find(identity) == null) return;
    if (_activeIdentity == identity) {
      // A repeated navigation selection should still bring its Chrome tab
      // back into view when the user has horizontally scrolled the strip.
      _signalActivation();
      notifyListeners();
      return;
    }
    _activate(identity);
    _changed();
  }

  /// Moves an open tab to [newIndex] without changing the active tab or the
  /// recently-used order. The new visual order is persisted with the session.
  void reorderTab(WorkspaceTabIdentity identity, int newIndex) {
    final oldIndex = _tabs.indexWhere((tab) => tab.identity == identity);
    if (oldIndex < 0 || _tabs.length < 2) return;
    final targetIndex = newIndex.clamp(0, _tabs.length - 1);
    if (oldIndex == targetIndex) return;

    final tab = _tabs.removeAt(oldIndex);
    _tabs.insert(targetIndex, tab);
    _changed();
  }

  void closeTab(WorkspaceTabIdentity identity) {
    final index = _tabs.indexWhere((tab) => tab.identity == identity);
    if (index < 0) return;
    final closed = _tabs.removeAt(index);
    _rememberClosed(closed);
    _recentlyUsed.remove(identity);
    _lastActivatedAt.remove(identity);
    _dirtyTabs.remove(identity);
    _saveHandlers.remove(identity);

    if (_activeIdentity == identity) {
      _activeIdentity = null;
      for (final candidate in _recentlyUsed.reversed) {
        if (_find(candidate) != null) {
          _activeIdentity = candidate;
          break;
        }
      }
      _activeIdentity ??= _tabs.isEmpty
          ? null
          : _tabs[index.clamp(0, _tabs.length - 1)].identity;
      final active = _activeIdentity;
      if (active != null) {
        _touch(active);
        _signalActivation();
      }
    }
    _changed();
  }

  void closeOtherTabs(WorkspaceTabIdentity identity) {
    final keep = _find(identity);
    if (keep == null) return;
    final closed = _tabs.where((tab) => tab.identity != identity).toList();
    for (final tab in closed) {
      _rememberClosed(tab);
      _lastActivatedAt.remove(tab.identity);
    }
    _tabs.removeWhere((tab) => tab.identity != identity);
    _recentlyUsed.clear();
    _touch(identity);
    _dirtyTabs.removeWhere((candidate) => candidate != identity);
    _saveHandlers.removeWhere((candidate, _) => candidate != identity);
    _activeIdentity = identity;
    _signalActivation();
    _changed();
  }

  void updateTabTitle(WorkspaceTabIdentity identity, String title) {
    final cleanTitle = title.trim();
    if (cleanTitle.isEmpty) return;
    final index = _tabs.indexWhere((tab) => tab.identity == identity);
    if (index < 0 || _tabs[index].title == cleanTitle) return;
    _tabs[index] = _tabs[index].copyWith(title: cleanTitle);
    _changed();
  }

  bool isDirty(WorkspaceTabIdentity identity) => _dirtyTabs.contains(identity);

  void setDirty(
    WorkspaceTabIdentity identity, {
    required bool dirty,
    WorkspaceTabSaveHandler? onSave,
  }) {
    if (_find(identity) == null) return;
    final wasDirty = _dirtyTabs.contains(identity);
    final previousHandler = _saveHandlers[identity];
    dirty ? _dirtyTabs.add(identity) : _dirtyTabs.remove(identity);
    if (onSave != null) {
      _saveHandlers[identity] = onSave;
    } else if (!dirty) {
      _saveHandlers.remove(identity);
    }
    if (wasDirty == dirty &&
        (onSave == null || identical(previousHandler, onSave))) {
      return;
    }
    notifyListeners();
  }

  bool canSave(WorkspaceTabIdentity identity) =>
      _saveHandlers.containsKey(identity);

  Future<bool> save(WorkspaceTabIdentity identity) async {
    final handler = _saveHandlers[identity];
    if (handler == null) return false;
    final saved = await handler();
    if (saved) setDirty(identity, dirty: false);
    return saved;
  }

  Future<void> configureSession(String userId) async {
    if (_userId != null && _userId != userId) {
      _persistTimer?.cancel();
      _persistTimer = null;
      ++_persistenceRevision;
      _tabs.clear();
      _recentlyUsed.clear();
      _lastActivatedAt.clear();
      _recentlyClosed.clear();
      _dirtyTabs.clear();
      _saveHandlers.clear();
      _activeIdentity = null;
      _resolver = null;
      notifyListeners();
    }
    _userId = userId;
  }

  Future<bool> restore({required WorkspaceTabResolver resolver}) async {
    _resolver = resolver;
    final key = _storageKey;
    if (key == null) return false;
    try {
      final preferences = await SharedPreferences.getInstance();
      final encoded = preferences.getString(key);
      if (encoded == null || encoded.isEmpty) return false;
      final decoded = jsonDecode(encoded);
      if (decoded is! Map<String, dynamic>) return false;
      final rawTabs = decoded['tabs'];
      if (rawTabs is! List) return false;

      final restored = <WorkspaceTab>[];
      for (final raw in rawTabs) {
        if (raw is! Map) continue;
        final snapshot = WorkspaceTabSnapshot.fromJson(
          Map<String, dynamic>.from(raw),
        );
        if (snapshot.identity.isEmpty || snapshot.section.isEmpty) continue;
        final tab = resolver(snapshot);
        if (tab != null &&
            !restored.any((item) => item.identity == tab.identity)) {
          restored.add(tab);
        }
      }
      final restoredActivationTimes = <WorkspaceTabIdentity, DateTime>{};
      final rawActivationTimes = decoded['lastActivatedAt'];
      if (rawActivationTimes is Map) {
        for (final entry in rawActivationTimes.entries) {
          final identity = WorkspaceTabIdentity(entry.key.toString());
          final timestamp = DateTime.tryParse(entry.value.toString());
          if (timestamp != null &&
              restored.any((tab) => tab.identity == identity)) {
            restoredActivationTimes[identity] = timestamp;
          }
        }
      }

      final restoredClosed = <RecentlyClosedWorkspaceTab>[];
      final rawClosed = decoded['recentlyClosed'];
      if (rawClosed is List) {
        for (final raw in rawClosed) {
          if (raw is! Map) continue;
          final map = Map<String, dynamic>.from(raw);
          final rawSnapshot = map['tab'];
          final closedAt = DateTime.tryParse(map['closedAt']?.toString() ?? '');
          if (rawSnapshot is! Map || closedAt == null) continue;
          final snapshot = WorkspaceTabSnapshot.fromJson(
            Map<String, dynamic>.from(rawSnapshot),
          );
          if (snapshot.identity.isEmpty || snapshot.section.isEmpty) continue;
          final resolvedTab = resolver(snapshot);
          if (resolvedTab == null ||
              restored.any((tab) => tab.identity == resolvedTab.identity) ||
              restoredClosed.any(
                (entry) => entry.identity == resolvedTab.identity,
              )) {
            continue;
          }
          restoredClosed.add(RecentlyClosedWorkspaceTab(
            snapshot: resolvedTab.toSnapshot(),
            closedAt: closedAt,
            tab: resolvedTab,
          ));
          if (restoredClosed.length == recentlyClosedLimit) break;
        }
      }

      _recentlyClosed
        ..clear()
        ..addAll(restoredClosed);
      if (restored.isEmpty) {
        if (restoredClosed.isNotEmpty) notifyListeners();
        return false;
      }

      _tabs
        ..clear()
        ..addAll(restored);
      _recentlyUsed
        ..clear()
        ..addAll(
          restored.map((tab) => tab.identity).toList()
            ..sort((a, b) => (restoredActivationTimes[a] ?? DateTime(1970))
                .compareTo(restoredActivationTimes[b] ?? DateTime(1970))),
        );
      _lastActivatedAt
        ..clear()
        ..addAll(restoredActivationTimes);
      final activeValue = decoded['activeIdentity'] as String?;
      final requested =
          activeValue == null ? null : WorkspaceTabIdentity(activeValue);
      _activeIdentity = requested != null && _find(requested) != null
          ? requested
          : restored.last.identity;
      _touch(_activeIdentity!);
      _signalActivation();
      notifyListeners();
      return true;
    } catch (_) {
      return false;
    }
  }

  WorkspaceTab? _find(WorkspaceTabIdentity? identity) {
    if (identity == null) return null;
    for (final tab in _tabs) {
      if (tab.identity == identity) return tab;
    }
    return null;
  }

  void _activate(WorkspaceTabIdentity identity) {
    _activeIdentity = identity;
    _touch(identity);
    _signalActivation();
  }

  void _signalActivation() => ++_activationRevision;

  void _touch(WorkspaceTabIdentity identity) {
    _recentlyUsed
      ..remove(identity)
      ..add(identity);
    _lastActivatedAt[identity] = DateTime.now().toUtc();
  }

  WorkspaceTab? reopenRecentlyClosed(WorkspaceTabIdentity identity) {
    final index = _recentlyClosed.indexWhere(
      (entry) => entry.identity == identity,
    );
    if (index < 0) {
      final open = _find(identity);
      if (open != null) activateTab(identity);
      return open;
    }
    final entry = _recentlyClosed[index];
    // Once a session resolver is installed it remains authoritative. Falling
    // back to the in-memory tab after it rejects a snapshot could reopen a
    // destination whose permission was removed while the tab was closed.
    final resolver = _resolver;
    final resolved = resolver == null ? entry.tab : resolver(entry.snapshot);
    if (resolved == null) {
      _recentlyClosed.removeAt(index);
      _changed();
      return null;
    }
    _recentlyClosed.removeAt(index);
    return openOrActivateTab(resolved);
  }

  void _rememberClosed(WorkspaceTab tab) {
    _recentlyClosed.removeWhere((entry) => entry.identity == tab.identity);
    _recentlyClosed.insert(
      0,
      RecentlyClosedWorkspaceTab(
        snapshot: tab.toSnapshot(),
        closedAt: DateTime.now().toUtc(),
        tab: tab,
      ),
    );
    if (_recentlyClosed.length > recentlyClosedLimit) {
      _recentlyClosed.removeRange(recentlyClosedLimit, _recentlyClosed.length);
    }
  }

  void _changed() {
    notifyListeners();
    ++_persistenceRevision;
    if (_storageKey == null) return;
    // Browser storage is synchronous beneath SharedPreferences and can block
    // the UI isolate. Let the selected tab paint first and coalesce rapid tab
    // changes into one session write.
    _persistTimer?.cancel();
    _persistTimer = Timer(_persistenceDebounce, () {
      _persistTimer = null;
      unawaited(_persist(_persistenceRevision));
    });
  }

  @override
  void dispose() {
    final pendingPersistence = _persistTimer?.isActive == true;
    _persistTimer?.cancel();
    _persistTimer = null;
    if (pendingPersistence) unawaited(_persist(_persistenceRevision));
    super.dispose();
  }

  String? get _storageKey {
    final userId = _userId;
    if (userId == null || userId.isEmpty || businessId.isEmpty) return null;
    return 'hexora.workspace_tabs.$userId.$businessId';
  }

  Future<void> _persist(int revision) async {
    final key = _storageKey;
    if (key == null) return;
    try {
      final preferences = await SharedPreferences.getInstance();
      if (revision != _persistenceRevision) return;
      await preferences.setString(
        key,
        jsonEncode(<String, Object?>{
          'activeIdentity': _activeIdentity?.value,
          'tabs': _tabs.map((tab) => tab.toSnapshot().toJson()).toList(),
          'lastActivatedAt': _lastActivatedAt.map(
            (identity, timestamp) =>
                MapEntry(identity.value, timestamp.toIso8601String()),
          ),
          'recentlyClosed':
              _recentlyClosed.map((entry) => entry.toJson()).toList(),
        }),
      );
    } catch (_) {
      // Navigation must keep working when browser storage is unavailable.
    }
  }
}
