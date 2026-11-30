import 'package:flutter/material.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/services/groups/event/repository/i_event_repository.dart';
import 'package:hexora/services/groups/event/string_utils.dart';
import 'package:hexora/services/groups/errors/group_limit_exception.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';
import 'package:hexora/presentation/utils/errors/group_membership_error_mapper.dart';
import 'package:hexora/presentation/viewmodels/groups/ui_messenger.dart';
import 'package:hexora/presentation/viewmodels/groups/group_editor_state.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/create_group_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/update_group_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/invite_members_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/search_users_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/upload_group_photo_usecase.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/presentation/utils/roles/role_policy.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;

enum GroupEditorStatus { idle, loading, error, success }

/// The backtick character (`) in Dart is used to create a multi-line string. It allows you to write a
/// string that spans multiple lines without having to use escape characters like \n for new lines. This
/// can make your code more readable and maintainable when dealing with long strings or multiline text.

class GroupEditorViewModel extends ChangeNotifier {
  GroupEditorState _state = const GroupEditorState();
  GroupEditorStatus status = GroupEditorStatus.idle;

  final User currentUser;
  final UiMessenger ui;
  final CreateGroupUseCase createGroup;
  final InviteMembersUseCase inviteMembers;
  final UploadGroupPhotoUseCase uploadPhoto;
  final SearchUsersUseCase searchUsersUseCase; // <-- NEW
  // + inject update use case
  final UpdateGroupUseCase updateGroup;

  Group? _editingGroup;
  String? _editingGroupId;
  final BillingProfileApi _billingProfileApi = BillingProfileApi();

  String _businessType = '';
  String? _businessSector;
  List<String> _businessActivities = const [];
  String _legalName = '';
  String _taxId = '';
  String _addressStreet = '';
  String _addressCity = '';
  String _addressProvince = '';
  String _addressPostalCode = '';
  String _addressCountry = '';
  String _businessEmail = '';
  String _website = '';
  String _currency = 'EUR';
  num _vatRate = 21;
  String _invoiceLanguage = 'es';
  List<Map<String, dynamic>> _creationInvitations = const [];

  GroupEditorViewModel({
    required this.currentUser,
    required this.ui,
    required this.createGroup,
    required this.inviteMembers,
    required this.uploadPhoto,
    required this.searchUsersUseCase,
    required this.updateGroup,
  }) {
    _state = _state.copyWith(
      membersById: {currentUser.id: currentUser},
      roles: {currentUser.id: GroupRole.owner},
    );
  }

  GroupEditorState get state => _state;

  // Temporary alias so old widgets keep compiling
  Future<void> submitGroupFromUI() => submit();

  // setters
  void setName(String v) => _update(_state.copyWith(name: v.trim()));
  void setDescription(String v) =>
      _update(_state.copyWith(description: v.trim()));
  void setImage(XFile? f) => _update(_state.copyWith(image: f));
  void setBusinessType(String? value) {
    _businessType = value?.trim() ?? '';
    notifyListeners();
  }

  void setBusinessSector(String? value) {
    _businessSector = value?.trim().isNotEmpty == true ? value!.trim() : null;
    if (_businessSector == null) _businessType = '';
    notifyListeners();
  }

  void setBusinessActivities(List<String> value) {
    _businessActivities = value
        .map((item) => item.trim())
        .where((item) => item.isNotEmpty)
        .toSet()
        .take(12)
        .toList(growable: false);
    notifyListeners();
  }

  void configureBusinessSetup({
    String? businessType,
    String? businessSector,
    List<String> businessActivities = const [],
    required String legalName,
    required String taxId,
    required String addressStreet,
    required String addressCity,
    required String addressProvince,
    required String addressPostalCode,
    required String addressCountry,
    required String businessEmail,
    required String website,
    required String currency,
    required num vatRate,
    required String invoiceLanguage,
  }) {
    _businessType = businessType?.trim() ?? '';
    _businessSector = businessSector?.trim().isNotEmpty == true
        ? businessSector!.trim()
        : null;
    _businessActivities = businessActivities;
    _legalName = legalName.trim();
    _taxId = taxId.trim();
    _addressStreet = addressStreet.trim();
    _addressCity = addressCity.trim();
    _addressProvince = addressProvince.trim();
    _addressPostalCode = addressPostalCode.trim();
    _addressCountry = addressCountry.trim();
    _businessEmail = businessEmail.trim();
    _website = website.trim();
    _currency = currency.trim().toUpperCase();
    _vatRate = vatRate;
    _invoiceLanguage = invoiceLanguage == 'en' ? 'en' : 'es';
  }

  void configureTeamInvitations(List<Map<String, dynamic>> invitations) {
    _creationInvitations = invitations
        .map((item) => {
              'email': (item['email'] ?? '').toString().trim().toLowerCase(),
              'role': (item['role'] ?? 'member').toString(),
            })
        .where((item) => (item['email'] ?? '').isNotEmpty)
        .toList(growable: false);
  }

  bool get isEditing => _editingGroup != null;

  bool get isSubmitting => status == GroupEditorStatus.loading;
  bool get canSubmit =>
      _state.name.trim().isNotEmpty &&
      _legalName.isNotEmpty &&
      _taxId.isNotEmpty &&
      _addressStreet.isNotEmpty &&
      _addressCity.isNotEmpty &&
      _addressPostalCode.isNotEmpty &&
      _addressCountry.isNotEmpty &&
      !isSubmitting;

  bool canEditRole(String userId) {
    return RolePolicy.canEditRole(
      actorId: currentUser.id,
      targetId: userId,
      ownerId: currentUser.id, // in editor, current user is the owner/creator
      roleOf: (id) => _state.roles[id] ?? GroupRole.member,
    );
  }

// Seed VM when entering edit mode
  // update this
  void enterEditFrom(Group g) {
    _editingGroup = g; // ← keep the original
    _editingGroupId = g.id;
    _businessType = (g.businessType?.trim().isNotEmpty ?? false)
        ? g.businessType!.trim()
        : '';
    _businessSector = g.effectiveBusinessSector;
    _businessActivities = g.businessActivities;
    _update(_state.copyWith(
      name: g.name,
      description: g.description,
    ));
  }

// (optional) if you want to drive dropdown options with policy too:
  List<GroupRole> assignableRolesFor(String targetUserId) {
    return RolePolicy.assignableRoles(
      actorId: currentUser.id,
      targetId: targetUserId,
      ownerId: currentUser.id,
      roleOf: (id) => _state.roles[id] ?? GroupRole.member,
      includeOwner: false, // keep owner out of UI
      availableRoles: GroupRole.defaults,
    );
  }

  // members
  void addMember(User u) {
    if (_state.membersById.containsKey(u.id)) return;
    final m = Map<String, User>.from(_state.membersById)..[u.id] = u;
    final r = Map<String, GroupRole>.from(_state.roles)
      ..putIfAbsent(u.id, () => GroupRole.member);
    _update(_state.copyWith(membersById: m, roles: r));
  }

  void removeMember(String userId) {
    if (userId == currentUser.id) {
      ui.showSnack("You can't remove yourself");
      return;
    }
    final m = Map<String, User>.from(_state.membersById)..remove(userId);
    final r = Map<String, GroupRole>.from(_state.roles)..remove(userId);
    _update(_state.copyWith(membersById: m, roles: r));
  }

  void setRole(String userId, GroupRole role) {
    if (userId == currentUser.id) return;
    if (_state.roles[userId] == GroupRole.owner) return;
    final r = Map<String, GroupRole>.from(_state.roles)..[userId] = role;
    _update(_state.copyWith(roles: r));
  }

  Future<List<User>> searchUsers(String query, {int limit = 20}) async {
    final q = query.trim();
    if (q.isEmpty) return [];
    // ❌ return await searchUsersUseCase(ApiConstants.baseUrl, q, limit: limit);
    return await searchUsersUseCase(q,
        limit: limit); // ✅ keep infra in the use case
  }

  Future<void> submit() async {
    if (status == GroupEditorStatus.loading) return;
    if (!canSubmit && !isEditing) {
      await ui.showError('Complete the required business details');
      return;
    }
    status = GroupEditorStatus.loading;
    notifyListeners();
    try {
      if (isEditing) {
        // ---------- EDIT PATH ----------
        await updateGroup(
          original:
              _editingGroup!, // or pass original Group if that’s your UC signature
          name: _state.name,
          description: _state.description,
          businessType: _businessType,
          businessSector: _businessSector,
          businessActivities: _businessActivities,
        );

        if (_state.image != null) {
          await uploadPhoto(groupId: _editingGroupId!, file: _state.image!);
        }

        status = GroupEditorStatus.success;
        notifyListeners();
        ui.showSnack('Group updated!');
        ui.pop();
        return;
      }

      // ---------- CREATE PATH (existing) ----------
      final created = await createGroup(
        name: _state.name,
        description: _state.description,
        businessType: _businessType.isEmpty ? null : _businessType,
        businessSector: _businessSector,
        businessActivities: _businessActivities,
        invoiceLanguage: _invoiceLanguage,
        legalName: _legalName,
        taxId: _taxId,
        addressStreet: _addressStreet,
        addressCity: _addressCity,
        addressProvince: _addressProvince,
        addressPostalCode: _addressPostalCode,
        addressCountry: _addressCountry,
        businessEmail: _businessEmail,
        website: _website,
        currency: _currency,
        vatRate: _vatRate,
        invitations: _creationInvitations,
        owner: currentUser,
      );

      await inviteMembers(
        groupId: created.id,
        members: _state.membersById.values.toList(),
        owner: currentUser,
        roles: _state.roles,
      );

      if (_state.image != null) {
        await uploadPhoto(groupId: created.id, file: _state.image!);
        await _billingProfileApi.uploadLogo(
          groupId: created.id,
          filename: _state.image!.name,
          bytes: await _state.image!.readAsBytes(),
        );
      }

      status = GroupEditorStatus.success;
      notifyListeners();
      final summary = created.invitationSummary;
      final requested = (summary?['requested'] as num?)?.toInt() ?? 0;
      final createdCount = (summary?['created'] as num?)?.toInt() ?? 0;
      final emailSent = (summary?['emailSent'] as num?)?.toInt() ?? 0;
      if (requested == 0) {
        ui.showSnack('Business created!');
      } else if (createdCount == requested && emailSent == requested) {
        ui.showSnack('Business created and all invitations sent!');
      } else {
        ui.showSnack(
          'Business created. $createdCount of $requested invitations were created; '
          '$emailSent emails were sent.',
        );
      }
      ui.pop();
    } on GroupLimitException catch (e) {
      status = GroupEditorStatus.error;
      notifyListeners();
      await ui.showGroupCreationError(e);
    } catch (e) {
      status = GroupEditorStatus.error;
      notifyListeners();
      if (GroupMembershipErrorMapper.isOwnedGroupLimitError(e)) {
        await ui.showOwnedBusinessLimit(3);
        return;
      }
      if (GroupMembershipErrorMapper.isManagedGroupLimitError(e)) {
        await ui.showManagedGroupLimit(
          GroupMembershipErrorContext.createGroup,
        );
        return;
      }
      if (GroupMembershipErrorMapper.isPremiumMultiGroupError(e)) {
        await ui.showPremiumRequired(GroupMembershipErrorContext.createGroup);
        return;
      }
      if (isEditing) {
        await ui.showError('Failed to update group');
      } else {
        await ui.showGroupCreationError(e);
      }
    }
  }

  void _update(GroupEditorState s) {
    _state = s;
    notifyListeners();
  }
}

typedef UserResolver = Future<User?> Function(String userId);

class GroupUndoneEventsViewModel extends ChangeNotifier {
  GroupUndoneEventsViewModel({
    required this.groupId,
    required this.currentUserId,
    required this.role,
    required IEventRepository eventRepository,
    required UserResolver userResolver,
  })  : _eventRepository = eventRepository,
        _userResolver = userResolver;

  final String groupId;
  final String currentUserId;
  final GroupRole role;
  final IEventRepository _eventRepository;
  final UserResolver _userResolver;

  bool get _canViewAll => role != GroupRole.member;
  bool _canManageEvent(Event event) =>
      event.ownerId == currentUserId ||
      event.recipients.contains(currentUserId);

  List<Event> _pendingEvents = const [];
  List<Event> _completedEvents = const [];
  List<Event> _allVisibleEvents = const [];
  final Map<String, EventOwnerInfo> _ownerCache = {};
  final Set<String> _ownerFetchInFlight = {};
  final Set<String> _participants = <String>{};
  bool _isLoading = false;
  String? _errorMessage;
  final Set<String> _processingIds = <String>{};
  final Set<String> _evidenceUploadingIds = <String>{};
  bool _isDisposed = false;
  String? _filterUserId;

  List<Event> get pendingEvents => List.unmodifiable(_pendingEvents);
  List<Event> get completedEvents => List.unmodifiable(_completedEvents);
  bool _isCompletingAll = false;
  int _bulkFinished = 0;
  int _bulkTotal = 0;
  bool get isCompletingAll => _isCompletingAll;
  bool get hasPendingWrites => _isCompletingAll || _processingIds.isNotEmpty;
  int get bulkFinished => _bulkFinished;
  int get bulkTotal => _bulkTotal;
  List<Event> get completablePendingEvents => pendingEvents
      .where((event) =>
          canManageEvent(event) &&
          !isProcessing(event.id) &&
          !event.needsMorePhotosToComplete)
      .toList();
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;
  String? get filterUserId => _filterUserId;
  bool canManageEvent(Event event) => _canManageEvent(event);

  List<EventOwnerInfo> get participantInfos {
    final list = _participants
        .map((id) => _ownerCache[id] ?? EventOwnerInfo.fallback(id))
        .toList();
    list.sort(
      (a, b) => a.displayName.toLowerCase().compareTo(
            b.displayName.toLowerCase(),
          ),
    );
    return list;
  }

  EventOwnerInfo? ownerInfoOf(String ownerId) => _ownerCache[ownerId];

  bool isProcessing(String eventId) => _processingIds.contains(baseId(eventId));
  bool isUploadingEvidence(String eventId) =>
      _evidenceUploadingIds.contains(baseId(eventId));
  Event? eventById(String eventId) {
    final key = baseId(eventId);
    for (final event in _allVisibleEvents) {
      if (baseId(event.id) == key) return event;
    }
    return null;
  }

  Future<bool> addEvidencePhotos(String eventId,
      {String photoType = 'general',
      ImageSource source = ImageSource.gallery}) async {
    final key = baseId(eventId);
    final target = eventById(eventId);
    if (key.isEmpty ||
        target == null ||
        !_canManageEvent(target) ||
        _evidenceUploadingIds.contains(key)) {
      return false;
    }
    late final List<XFile> photos;
    try {
      if (photoType == 'general' && source == ImageSource.gallery) {
        photos = await ImagePicker().pickMultiImage(imageQuality: 85);
      } else {
        final photo = await ImagePicker()
            .pickImage(source: ImageSource.camera, imageQuality: 85);
        photos = photo == null ? [] : [photo];
      }
    } catch (error) {
      _errorMessage = error.toString();
      _notify();
      return false;
    }
    if (photos.isEmpty) return false;
    _evidenceUploadingIds.add(key);
    _errorMessage = null;
    _notify();
    try {
      for (final photo in photos) {
        final path = photo.path.toLowerCase();
        final mimeType = path.endsWith('.png')
            ? 'image/png'
            : path.endsWith('.webp')
                ? 'image/webp'
                : 'image/jpeg';
        final sas = await _eventRepository.getEvidenceUploadSas(eventId,
            mimeType: mimeType);
        final uploadUrl = sas['uploadUrl'] as String?;
        final blobName = sas['blobName'] as String?;
        if (uploadUrl == null || blobName == null) {
          throw StateError(
              'Evidence upload response is missing a URL or blob name');
        }
        final response = await http.put(Uri.parse(uploadUrl),
            headers: {'x-ms-blob-type': 'BlockBlob', 'Content-Type': mimeType},
            body: await photo.readAsBytes());
        if (response.statusCode != 200 && response.statusCode != 201) {
          throw StateError('Photo upload failed: ${response.statusCode}');
        }
        final updated = await _eventRepository.addEvidencePhoto(eventId,
            blobName: blobName, mimeType: mimeType, photoType: photoType);
        _allVisibleEvents = [
          ..._allVisibleEvents.where((e) => baseId(e.id) != key),
          updated,
        ];
        _applyFilterAndSplit();
      }
      return true;
    } catch (error) {
      _errorMessage = error.toString();
      return false;
    } finally {
      _evidenceUploadingIds.remove(key);
      _notify();
    }
  }

  void _notify() {
    if (_isDisposed) return;
    notifyListeners();
  }

  @override
  void dispose() {
    _isDisposed = true;
    super.dispose();
  }

  Future<void> refresh() async {
    if (_isLoading || hasPendingWrites) return;
    _isLoading = true;
    _errorMessage = null;
    _notify();
    try {
      final events = await _eventRepository.getEventsByGroupId(groupId);
      final visibleEvents = _canViewAll
          ? events
          : events.where((event) => _canManageEvent(event)).toList();

      _participants
        ..clear()
        ..addAll(visibleEvents.map((e) => e.ownerId))
        ..addAll(visibleEvents.expand((e) => e.recipients));

      _allVisibleEvents = visibleEvents;
      await _ensureOwnersLoaded(_allVisibleEvents);
      _applyFilterAndSplit();
    } catch (error) {
      _errorMessage = error.toString();
    } finally {
      _isLoading = false;
      _notify();
    }
  }

  Future<void> markEventAsDone(String eventId) async {
    if (_isCompletingAll || _isLoading) return;
    await _completeEvent(eventId);
  }

  Future<({int completed, int failed})> markAllAsDone(
      List<String> eventIds) async {
    if (_isCompletingAll || _isLoading || _processingIds.isNotEmpty) {
      return (completed: 0, failed: 0);
    }
    // Snapshot and deduplicate the confirmed selection; recheck permissions below.
    final eligible = completablePendingEvents.map((e) => baseId(e.id)).toSet();
    final targets = <String, String>{
      for (final id in eventIds)
        if (eligible.contains(baseId(id))) baseId(id): id,
    }.values.toList();
    _isCompletingAll = true;
    _bulkFinished = 0;
    _bulkTotal = targets.length;
    _errorMessage = null;
    _notify();
    var completed = 0;
    try {
      for (final id in targets) {
        if (await _completeEvent(id)) completed++;
        _bulkFinished++;
        _notify();
      }
      return (completed: completed, failed: targets.length - completed);
    } finally {
      _isCompletingAll = false;
      _notify();
    }
  }

  Future<bool> _completeEvent(String eventId) async {
    final key = baseId(eventId);
    if (key.isEmpty || _processingIds.contains(key)) return false;

    Event? target;
    for (final event in [..._pendingEvents, ..._completedEvents]) {
      if (baseId(event.id) == key) {
        target = event;
        break;
      }
    }

    if (target == null || target.isDone == true || !_canManageEvent(target)) {
      return false;
    }
    if (target.needsMorePhotosToComplete) {
      _errorMessage = 'Required photos must be uploaded before completion';
      _notify();
      return false;
    }

    _processingIds.add(key);
    _notify();

    try {
      final updated =
          await _eventRepository.markEventAsDone(eventId, isDone: true);
      _allVisibleEvents = [
        ..._allVisibleEvents.where((e) => baseId(e.id) != baseId(updated.id)),
        updated,
      ];
      await _ensureOwnersLoaded([updated]);
      _applyFilterAndSplit();
      return true;
    } catch (error) {
      _errorMessage = error.toString();
      return false;
    } finally {
      _processingIds.remove(key);
      _notify();
    }
  }

  void setFilterUser(String? userId) {
    if (!_canViewAll || _isCompletingAll) return;
    _filterUserId = userId;
    _applyFilterAndSplit();
  }

  bool _matchesFilter(Event event) {
    if (!_canViewAll) return true;
    if (_filterUserId == null) return true;
    return event.ownerId == _filterUserId ||
        event.recipients.contains(_filterUserId);
  }

  void _applyFilterAndSplit() {
    final filtered = _allVisibleEvents.where(_matchesFilter).toList();
    final pending = filtered.where((event) => event.isDone != true).toList()
      ..sort((a, b) => a.startDate.compareTo(b.startDate));
    final completed = filtered.where((event) => event.isDone == true).toList()
      ..sort((a, b) =>
          (b.completedAt ?? b.endDate).compareTo(a.completedAt ?? a.endDate));

    _pendingEvents = pending;
    _completedEvents = completed;
    _notify();
  }

  Future<void> _ensureOwnersLoaded(Iterable<Event> events) async {
    final idsToFetch = <String>{};
    for (final event in events) {
      final ownerId = event.ownerId;
      if (ownerId.isNotEmpty) {
        if (!_ownerCache.containsKey(ownerId) &&
            !_ownerFetchInFlight.contains(ownerId)) {
          idsToFetch.add(ownerId);
        }
      }
      for (final rid in event.recipients) {
        if (rid.isEmpty) continue;
        if (_ownerCache.containsKey(rid)) continue;
        if (_ownerFetchInFlight.contains(rid)) continue;
        idsToFetch.add(rid);
      }
    }
    if (idsToFetch.isEmpty) return;
    _ownerFetchInFlight.addAll(idsToFetch);
    try {
      await Future.wait(idsToFetch.map((id) async {
        try {
          final user = await _userResolver(id);
          if (user != null) {
            _ownerCache[id] = EventOwnerInfo.fromUser(user);
          } else {
            _ownerCache[id] = EventOwnerInfo.fallback(id);
          }
        } catch (_) {
          _ownerCache[id] = EventOwnerInfo.fallback(id);
        }
      }));
    } finally {
      _ownerFetchInFlight.removeAll(idsToFetch);
      _notify();
    }
  }
}

class EventOwnerInfo {
  final String id;
  final String displayName;
  final String? username;

  const EventOwnerInfo({
    required this.id,
    required this.displayName,
    this.username,
  });

  factory EventOwnerInfo.fromUser(User user) {
    final display = _resolveDisplayName(user);
    final username = _resolveUsername(user);
    return EventOwnerInfo(
        id: user.id, displayName: display, username: username);
  }

  factory EventOwnerInfo.fallback(String id) => EventOwnerInfo(
        id: id,
        displayName: id,
      );

  static String _resolveDisplayName(User user) {
    final display = (user.displayName ?? '').trim();
    if (display.isNotEmpty) return display;
    final name = user.name.trim();
    if (name.isNotEmpty) return name;
    final handle = user.userName.trim();
    if (handle.isNotEmpty) return handle;
    final email = user.email.trim();
    return email.contains('@') ? email.split('@').first : 'User';
  }

  static String? _resolveUsername(User user) {
    final handle = user.userName.trim();
    if (handle.isEmpty) return null;
    final at = handle.startsWith('@') ? handle : '@$handle';
    if ((user.displayName ?? '').trim() == at || user.name.trim() == at) {
      return null;
    }
    return at;
  }
}
