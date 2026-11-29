import 'package:flutter/material.dart';
import 'package:hexora/models/calendar/agenda_model.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/service_catalog/service_api_client.dart';
import 'package:hexora/services/user/domain/user_agenda_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:provider/provider.dart';

import 'home_agenda_loader.dart';

/// Display names for the ids stored on events. Anything missing simply is
/// not shown; the agenda never blocks on it.
class AgendaDirectory {
  const AgendaDirectory({
    this.clients = const {},
    this.services = const {},
    this.members = const {},
  });

  static const empty = AgendaDirectory();

  final Map<String, String> clients;
  final Map<String, String> services;
  final Map<String, String> members;

  String? client(String? id) => id == null ? null : clients[id];
  String? service(String? id) => id == null ? null : services[id];
  String? member(String? id) => id == null ? null : members[id];
}

/// Where the agenda gets its data. The default reads the existing domains and
/// APIs from the widget tree; tests pass their own.
abstract class AgendaDataSource {
  const AgendaDataSource();

  /// Work items starting on [from] (a local date) and the following [days].
  Future<List<Event>> loadEvents(String groupId, DateTime from, int days);

  Future<AgendaDirectory> loadDirectory(String groupId);
}

class ContextAgendaDataSource extends AgendaDataSource {
  const ContextAgendaDataSource(this.context);

  final BuildContext context;

  @override
  Future<List<Event>> loadEvents(String groupId, DateTime from, int days) {
    return HomeAgendaLoader(agenda: context.read<UserAgendaDomain>())
        .load(groupId: groupId, days: days, now: from);
  }

  @override
  Future<AgendaDirectory> loadDirectory(String groupId) async {
    GroupDomain? groups;
    UserDomain? users;
    try {
      groups = context.read<GroupDomain>();
      users = context.read<UserDomain>();
    } on ProviderNotFoundException {
      // Focused routes may not mount every domain; names are optional.
    }

    Future<Map<String, String>> clients() async {
      try {
        final list = await ClientsApi().list(groupId: groupId);
        return {for (final c in list) c.id: c.name};
      } catch (_) {
        return const {};
      }
    }

    Future<Map<String, String>> services() async {
      try {
        final list = await ServiceApi().list(groupId: groupId);
        return {for (final s in list) s.id: s.name};
      } catch (_) {
        return const {};
      }
    }

    Future<Map<String, String>> members() async {
      if (groups == null || users == null) return const {};
      try {
        Group? group = groups.currentGroup;
        if (group?.id != groupId) {
          group = await groups.groupRepository.getGroupById(groupId);
        }
        final list = await users.getUsersForGroup(group!);
        return {for (final u in list) u.id: agendaUserName(u)};
      } catch (_) {
        return const {};
      }
    }

    final results = await Future.wait([clients(), services(), members()]);
    return AgendaDirectory(
      clients: results[0],
      services: results[1],
      members: results[2],
    );
  }
}

String agendaUserName(User user) {
  final preferred = user.displayName?.trim();
  if (preferred != null && preferred.isNotEmpty) return preferred;
  if (user.name.trim().isNotEmpty) return user.name.trim();
  return user.userName;
}

enum AgendaStatusFilter { all, pending, completed }

/// Compact filters applied on top of the loaded period.
@immutable
class AgendaFilters {
  const AgendaFilters({
    this.memberId,
    this.clientId,
    this.serviceId,
    this.status = AgendaStatusFilter.all,
  });

  final String? memberId;
  final String? clientId;
  final String? serviceId;
  final AgendaStatusFilter status;

  bool get isActive =>
      memberId != null ||
      clientId != null ||
      serviceId != null ||
      status != AgendaStatusFilter.all;

  AgendaFilters copyWith({
    Object? memberId = _keep,
    Object? clientId = _keep,
    Object? serviceId = _keep,
    AgendaStatusFilter? status,
  }) =>
      AgendaFilters(
        memberId: memberId == _keep ? this.memberId : memberId as String?,
        clientId: clientId == _keep ? this.clientId : clientId as String?,
        serviceId: serviceId == _keep ? this.serviceId : serviceId as String?,
        status: status ?? this.status,
      );

  bool matches(Event e) {
    if (memberId != null && !agendaAssigneeIds(e).contains(memberId)) {
      return false;
    }
    if (clientId != null && e.clientId != clientId) return false;
    if (serviceId != null && e.primaryServiceId != serviceId) return false;
    switch (status) {
      case AgendaStatusFilter.all:
        return true;
      case AgendaStatusFilter.pending:
        return !e.isCompleted;
      case AgendaStatusFilter.completed:
        return e.isCompleted;
    }
  }

  @override
  bool operator ==(Object other) =>
      other is AgendaFilters &&
      other.memberId == memberId &&
      other.clientId == clientId &&
      other.serviceId == serviceId &&
      other.status == status;

  @override
  int get hashCode => Object.hash(memberId, clientId, serviceId, status);
}

const Object _keep = Object();

/// Who carries out the event: the assigned workers, or the owner when the
/// visit was not delegated.
List<String> agendaAssigneeIds(Event e) {
  final assigned = e.recipients.where((id) => id.isNotEmpty).toList();
  if (assigned.isNotEmpty) return assigned;
  return e.ownerId.isEmpty ? const [] : [e.ownerId];
}

@immutable
class AgendaStats {
  const AgendaStats({required this.total, required this.completed});

  final int total;
  final int completed;

  int get pending => total - completed;

  /// Null when there is nothing to measure, so the UI never shows "0 of 0".
  double? get progress => total == 0 ? null : completed / total;

  static AgendaStats of(Iterable<AgendaItem> items) {
    var total = 0;
    var completed = 0;
    for (final item in items) {
      total++;
      if (item.event.isCompleted) completed++;
    }
    return AgendaStats(total: total, completed: completed);
  }
}

/// Values that actually appear in the loaded period, so filters never offer
/// options that would produce an empty list.
class AgendaFilterOptions {
  const AgendaFilterOptions({
    required this.members,
    required this.clients,
    required this.services,
  });

  final List<MapEntry<String, String>> members;
  final List<MapEntry<String, String>> clients;
  final List<MapEntry<String, String>> services;

  static AgendaFilterOptions from(
    Iterable<AgendaItem> items,
    AgendaDirectory directory,
  ) {
    List<MapEntry<String, String>> collect(
      Iterable<String?> ids,
      String? Function(String?) nameOf,
    ) {
      final seen = <String, String>{};
      for (final id in ids) {
        final name = nameOf(id);
        if (id != null && name != null && name.trim().isNotEmpty) {
          seen[id] = name;
        }
      }
      return seen.entries.toList()
        ..sort(
            (a, b) => a.value.toLowerCase().compareTo(b.value.toLowerCase()));
    }

    final events = items.map((i) => i.event).toList();
    return AgendaFilterOptions(
      members: collect(events.expand(agendaAssigneeIds), directory.member),
      clients: collect(events.map((e) => e.clientId), directory.client),
      services:
          collect(events.map((e) => e.primaryServiceId), directory.service),
    );
  }
}
