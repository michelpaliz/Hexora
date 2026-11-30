// lib/services/groups/domain/group_domain.dart
import 'dart:async';
import 'dart:developer' as devtools show log;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/groups/group_business_hours.dart';
import 'package:hexora/models/notifications/user_invitation_status.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/services/groups/event/resolver/event_group_resolver.dart';
// Repos (interfaces)
import 'package:hexora/services/groups/repository/i_group_repository.dart';
// UserDomain is referenced for refresh flow
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/services/user/repository/i_user_repository.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/services/groups/domain/last_group_selection.dart';

class GroupDomain extends ChangeNotifier {
  // Dependencies
  final IGroupRepository groupRepository; // repo owns group streams
  final IUserRepository userRepository; // interface, DI-provided
  final GroupEventResolver groupEventResolver;

  // Current user & group
  late User currentUser;
  Group? _currentGroup;
  Group? get currentGroup => _currentGroup;

  Group? _lastUpdatedGroup;
  Group? get lastUpdatedGroup => _lastUpdatedGroup;

  // ---- UI-facing state (no StreamControllers here) -------------------------
  final ValueNotifier<List<User>> usersInGroup = ValueNotifier<List<User>>([]);
  final ValueNotifier<Map<String, String>> userRoles =
      ValueNotifier<Map<String, String>>({});
  final ValueNotifier<Map<String, UserInviteStatus>?> invitationStatus =
      ValueNotifier<Map<String, UserInviteStatus>?>(null);

  bool _groupsInitialized = false;
  bool _groupsLoading = false;
  Object? _groupsLoadError;
  String? _lastGroupRefreshKey;
  int _groupsRefreshGeneration = 0;

  bool get groupsLoading => _groupsLoading;
  Object? get groupsLoadError => _groupsLoadError;

  GroupDomain({
    required this.groupRepository,
    required this.userRepository, // <-- inject IUserRepository
    required this.groupEventResolver,
    required User? user,
  }) {
    if (user != null) setCurrentUser(user);
  }

  // ── Current user wiring ────────────────────────────────────────────────────
  void setCurrentUser(User? user) {
    if (user == null) return;
    final previousUserId = _groupsInitialized ? currentUser.id : null;
    final changedUser = previousUserId != null && previousUserId != user.id;
    final selectedGroupIsUnavailable =
        _currentGroup != null && !user.groupIds.contains(_currentGroup!.id);
    if (changedUser || selectedGroupIsUnavailable) {
      _currentGroup = null;
      _lastUpdatedGroup = null;
      usersInGroup.value = const [];
      userRoles.value = const {};
      invitationStatus.value = null;
    }
    currentUser = user;
    final refreshKey = _groupRefreshKey(user);
    if (_groupsInitialized && _lastGroupRefreshKey == refreshKey) return;
    _groupsInitialized = true;
    _lastGroupRefreshKey = refreshKey;
    unawaited(_refreshGroupsForUser(user));
  }

  String _groupRefreshKey(User user) {
    final ids = user.groupIds.toSet().toList()..sort();
    return '${user.id}|${user.userName}|${ids.join(',')}';
  }

  int _beginGroupsRefresh() {
    final generation = ++_groupsRefreshGeneration;
    _groupsLoading = true;
    _groupsLoadError = null;
    notifyListeners();
    return generation;
  }

  void _finishGroupsRefresh(int generation, {Object? error}) {
    if (generation != _groupsRefreshGeneration) return;
    _groupsLoading = false;
    _groupsLoadError = error;
    notifyListeners();
  }

  Future<void> _refreshGroupsForUser(User user) async {
    final generation = _beginGroupsRefresh();
    try {
      await groupRepository.refreshUserGroupsByIds(
        user.id,
        user.groupIds,
        userName: user.userName,
      );
      _finishGroupsRefresh(generation);
    } catch (e) {
      devtools.log('❌ initial group refresh failed: $e');
      _finishGroupsRefresh(generation, error: e);
    }
  }

  // ── Current group selection ────────────────────────────────────────────────
  set currentGroup(Group? group) {
    if (identical(_currentGroup, group)) return;
    _currentGroup = group;
    if (group != null && _groupsInitialized) {
      unawaited(_rememberSelectedGroup(currentUser.id, group.id));
    }

    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.idle) {
      notifyListeners();
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (hasListeners) notifyListeners();
      });
    }
  }

  /// Publishes a confirmed mutation of the active group to every dashboard
  /// surface that derives UI state from its membership or role map.
  void publishCurrentGroupUpdate(Group updated) {
    _lastUpdatedGroup = updated;
    currentGroup = updated;
  }

  Future<void> _rememberSelectedGroup(String userId, String groupId) async {
    try {
      await LastGroupSelection.save(userId, groupId);
    } catch (_) {
      // Browser storage may be unavailable; normal navigation still works.
    }
  }

  // ── Repo-owned stream surface for UI ───────────────────────────────────────
  Stream<List<Group>> watchGroupsForUser(String userId) =>
      groupRepository.userGroups$(userId);

  /// Re-fetches the current user, then refreshes the repo stream from latest groupIds.
  Future<void> refreshGroupsForCurrentUser(UserDomain userDomain) async {
    final generation = _beginGroupsRefresh();
    try {
      final freshUser = await userDomain.getUser();
      final effectiveUser = freshUser ?? userDomain.user;
      if (effectiveUser == null) {
        throw StateError('No current user is available.');
      }
      if (freshUser != null) userDomain.setCurrentUser(freshUser);
      currentUser = effectiveUser;
      _groupsInitialized = true;
      _lastGroupRefreshKey = _groupRefreshKey(effectiveUser);
      await groupRepository.refreshUserGroupsByIds(
        effectiveUser.id,
        effectiveUser.groupIds,
        userName: effectiveUser.userName,
      );
      _finishGroupsRefresh(generation);
    } catch (error) {
      devtools.log('❌ group refresh failed: $error');
      _finishGroupsRefresh(generation, error: error);
    }
  }

  /// Refresh only the currently selected group (if any).
  Future<void> refreshCurrentGroup() async {
    final cg = _currentGroup;
    if (cg == null) return;
    try {
      final updated = await groupRepository.getGroupById(cg.id);
      currentGroup = updated;
    } catch (e) {
      devtools.log('⚠️ refreshCurrentGroup failed: $e');
    }
  }

  /// Accept/decline invitation then refresh groups stream.
  Future<void> respondToInviteAndRefresh({
    required String groupId,
    required String userId,
    required bool accepted,
    required UserDomain userDomain,
  }) async {
    await groupRepository.respondToInvite(
      groupId: groupId,
      userId: userId,
      accepted: accepted,
    );
    await refreshGroupsForCurrentUser(userDomain);
  }

  // ── Metadata helpers (roles / invites) ------------------------------------
  Future<void> fetchAndPopulateUsersAndRoles(String groupId) async {
    try {
      final meta = await groupRepository.getGroupMembersMeta(groupId);
      final roles = Map<String, String>.from(meta['userRoles'] ?? {});
      userRoles.value = roles;
    } catch (e) {
      devtools.log('❌ fetchAndPopulateUsersAndRoles: $e');
    }
  }

  Future<void> fetchAndPopulateUsersInvitationStatus(String groupId) async {
    try {
      final meta = await groupRepository.getGroupMembersMeta(groupId);
      if (meta['invitedUsers'] != null) {
        final invitesMap =
            Map<String, dynamic>.from(meta['invitedUsers'] as Map);
        final invites = invitesMap.map(
          (k, v) => MapEntry(k, UserInviteStatus.fromJson(v)),
        );
        invitationStatus.value = invites;
      } else {
        invitationStatus.value = null;
      }
    } catch (e) {
      devtools.log('❌ fetchAndPopulateUsersInvitationStatus: $e');
    }
  }

  // ── Mutations that should trigger a repo refresh ───────────────────────────
  Future<bool> createGroup(Group group, UserDomain userDomain) async {
    try {
      await groupRepository.createGroup(group);
      await refreshGroupsForCurrentUser(userDomain);
      return true;
    } catch (e) {
      devtools.log('❌ Failed to create group: $e');
      return false;
    }
  }

  Future<Group> createGroupReturning(Group group, UserDomain userDomain) async {
    final created = await groupRepository.createGroup(group);
    await refreshGroupsForCurrentUser(userDomain);
    return created;
  }

  Future<bool> updateGroup(Group updatedGroup, UserDomain userDomain) async {
    try {
      await groupRepository.updateGroup(updatedGroup);
      final previous =
          _currentGroup?.id == updatedGroup.id ? _currentGroup : null;
      final merged = previous == null
          ? updatedGroup
          : preserveServerManagedGroupFields(updatedGroup, previous);
      _lastUpdatedGroup = merged;
      if (previous != null) _currentGroup = merged;
      notifyListeners();
      await refreshGroupsForCurrentUser(userDomain);
      if (previous != null) await refreshCurrentGroup();
      return true;
    } catch (e) {
      devtools.log('❌ Failed to update group: $e');
      return false;
    }
  }

  Future<bool> removeGroup(Group group, UserDomain userDomain) async {
    try {
      await groupRepository.deleteGroup(group.id);
      await refreshGroupsForCurrentUser(userDomain);
      return true;
    } catch (e) {
      devtools.log('❌ Failed to remove group: $e');
      return false;
    }
  }

  Future<Group?> setBusinessHours({
    required String groupId,
    required GroupBusinessHours hours,
  }) async {
    try {
      final updated = await groupRepository.setBusinessHours(groupId, hours);
      if (_currentGroup?.id == updated.id) {
        currentGroup = updated;
      }
      return updated;
    } catch (e) {
      devtools.log('❌ Failed to set business hours: $e');
      return null;
    }
  }

  Future<void> updateGroupPhoto({
    required String groupId,
    required String photoUrl,
    required String photoBlobName,
    required UserDomain userDomain,
  }) async {
    try {
      await refreshGroupsForCurrentUser(userDomain);
    } catch (e) {
      devtools.log('⚠️ updateGroupPhoto refresh failed: $e');
    }
  }

  // ── Cleanup ────────────────────────────────────────────────────────────────
  @override
  void dispose() {
    usersInGroup.dispose();
    userRoles.dispose();
    invitationStatus.dispose();
    super.dispose();
  }

  /// Fetch supported group roles from backend and map to GroupRole.
  Future<List<GroupRole>> fetchGroupRoles() async {
    try {
      final wires = await groupRepository.getGroupRoles();
      return wires.map((w) => GroupRole.fromWire(w)).toList();
    } catch (_) {
      return GroupRole.defaults;
    }
  }
}

/// Edit forms rebuild [Group] from the editable fields only. Keep the
/// server-managed plan, subscription and Premium entitlement data of the
/// previously loaded business so a local update never hides them.
@visibleForTesting
Group preserveServerManagedGroupFields(Group edited, Group previous) {
  return edited.copyWith(
    userRolesMeta: edited.userRolesMeta.isEmpty ? previous.userRolesMeta : null,
    businessType: edited.businessType ?? previous.businessType,
    businessSector: edited.businessSector,
    businessActivities: edited.businessActivities,
    defaultInvoiceLanguage:
        edited.defaultInvoiceLanguage ?? previous.defaultInvoiceLanguage,
    planName: edited.planName ?? previous.planName,
    subscriptionStatus:
        edited.subscriptionStatus ?? previous.subscriptionStatus,
    freePeriodEndsAt: edited.freePeriodEndsAt ?? previous.freePeriodEndsAt,
    subscription: edited.subscription ?? previous.subscription,
    invitationSummary: edited.invitationSummary ?? previous.invitationSummary,
    photoBlobName: edited.photoBlobName ?? previous.photoBlobName,
    computedPhotoUrl: edited.computedPhotoUrl ?? previous.computedPhotoUrl,
    inviteCount: edited.inviteCount == 0 ? previous.inviteCount : null,
    lastInviteAt: edited.lastInviteAt ?? previous.lastInviteAt,
    defaultCalendarId: edited.defaultCalendarId ?? previous.defaultCalendarId,
    defaultCalendar: edited.defaultCalendar ?? previous.defaultCalendar,
    features: edited.features ?? previous.features,
    businessHours: edited.businessHours ?? previous.businessHours,
  );
}
