import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:url_launcher/url_launcher.dart';

class ScheduledMapVisitsView extends StatefulWidget {
  const ScheduledMapVisitsView({super.key, required this.group, required this.clients, required this.managerView});
  final Group group;
  final List<GroupClient> clients;
  final bool managerView;

  @override
  State<ScheduledMapVisitsView> createState() => _ScheduledMapVisitsViewState();
}

class _ScheduledMapVisitsViewState extends State<ScheduledMapVisitsView> {
  List<Map<String, dynamic>> _visits = const [];
  bool _loading = true;
  String? _error;
  bool get _es => Localizations.localeOf(context).languageCode == 'es';

  @override
  void initState() { super.initState(); _load(); }

  @override
  void didUpdateWidget(covariant ScheduledMapVisitsView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id != widget.group.id) _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    final now = DateTime.now();
    final from = DateTime(now.year, now.month, now.day);
    final to = from.add(const Duration(days: 1));
    final path = widget.managerView
        ? '${ApiConstants.baseUrl}/events/group/${widget.group.id}?from=${Uri.encodeQueryComponent(from.toUtc().toIso8601String())}&to=${Uri.encodeQueryComponent(to.toUtc().toIso8601String())}'
        : '${ApiConstants.baseUrl}/groups/${widget.group.id}/worker-schedule?from=${Uri.encodeQueryComponent(from.toUtc().toIso8601String())}&to=${Uri.encodeQueryComponent(to.toUtc().toIso8601String())}';
    try {
      final response = await AuthenticatedHttpClient.get(Uri.parse(path));
      if (response.statusCode != 200) throw Exception(_es ? 'No se pudieron cargar las visitas.' : 'Could not load visits.');
      final decoded = jsonDecode(response.body);
      final rows = decoded is List ? decoded : (decoded as Map<String, dynamic>)['events'] as List? ?? const [];
      if (mounted) setState(() => _visits = rows.whereType<Map<String, dynamic>>().where((row) => '${row['type'] ?? 'work_visit'}' == 'work_visit' && row['clientId'] != null).toList());
    } catch (error) {
      if (mounted) setState(() => _error = '$error'.replaceFirst('Exception: ', ''));
    } finally { if (mounted) setState(() => _loading = false); }
  }

  GroupClient? _client(dynamic rawId) {
    final id = rawId is Map ? '${rawId['_id'] ?? rawId['id'] ?? ''}' : '$rawId';
    for (final client in widget.clients) { if (client.id == id) return client; }
    return null;
  }

  Future<void> _directions(GroupClient client) async {
    final location = client.serviceLocation;
    if (location == null) return;
    await launchUrl(Uri.https('www.google.com', '/maps/dir/', {
      'api': '1', 'destination': '${location.latitude},${location.longitude}', 'travelmode': 'driving',
    }), mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: FilledButton.icon(onPressed: _load, icon: const Icon(Icons.refresh), label: Text(_error!)));
    if (_visits.isEmpty) return Center(child: Text(_es ? 'No hay visitas programadas para hoy.' : 'No visits scheduled for today.'));
    return ListView.separated(padding: const EdgeInsets.all(16), itemCount: _visits.length, separatorBuilder: (_, __) => const SizedBox(height: 8), itemBuilder: (context, index) {
      final visit = _visits[index];
      final client = _client(visit['clientId']);
      final start = DateTime.tryParse('${visit['startDate'] ?? ''}')?.toLocal();
      final time = start == null ? '' : MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(start));
      return Card(child: ListTile(
        leading: const Icon(Icons.event_available_outlined),
        title: Text('${visit['title'] ?? client?.name ?? ''}'),
        subtitle: Text([time, client?.name].where((value) => value != null && value!.isNotEmpty).join(' · ')),
        trailing: client?.serviceLocation?.isEnabled == true ? IconButton(onPressed: () => _directions(client!), icon: const Icon(Icons.directions), tooltip: _es ? 'Cómo llegar' : 'Directions') : null,
      ));
    });
  }
}
