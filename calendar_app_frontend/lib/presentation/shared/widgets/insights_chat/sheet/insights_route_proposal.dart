import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/workspace/sections/maps/widgets/azure_maps_view.dart';
import 'package:hexora/services/maps/maps_api.dart';

import '../insights_json_utils.dart';

class InsightsRouteProposal extends StatefulWidget {
  const InsightsRouteProposal({
    super.key,
    required this.assistant,
    required this.busy,
    required this.isEs,
    required this.onReorder,
    required this.onConfirm,
    required this.onCancel,
    required this.onResolveLocation,
  });

  final Map<String, dynamic> assistant;
  final bool busy;
  final bool isEs;
  final Future<void> Function(List<Map<String, dynamic>> items) onReorder;
  final VoidCallback onConfirm;
  final VoidCallback onCancel;
  final Future<void> Function(String clientId) onResolveLocation;

  @override
  State<InsightsRouteProposal> createState() => _InsightsRouteProposalState();
}

class _InsightsRouteProposalState extends State<InsightsRouteProposal> {
  late Future<AzureMapsToken> _token;
  String? _selectedRouteItemId;

  bool get _locked => widget.busy ||
      widget.assistant['cancelled'] == true ||
      widget.assistant['confirmationRequired'] == false;

  @override
  void initState() {
    super.initState();
    _token = MapsApi().getToken();
  }

  List<Map<String, dynamic>> get _items => ((widget.assistant['items'] as List?) ?? const [])
      .whereType<Map>()
      .map((item) => Map<String, dynamic>.from(item))
      .toList(growable: false);

  Map<String, dynamic> get _route => safeMap(widget.assistant['routeProposal']) ?? const {};

  String _time(dynamic value) {
    final date = DateTime.tryParse(value?.toString() ?? '')?.toLocal();
    if (date == null) return '—';
    return MaterialLocalizations.of(context).formatTimeOfDay(TimeOfDay.fromDateTime(date));
  }

  String _duration(int seconds) {
    final minutes = (seconds / 60).ceil();
    if (minutes < 60) return '$minutes min';
    return '${minutes ~/ 60} h ${minutes % 60} min';
  }

  String _distance(int meters) => meters < 1000
      ? '$meters m'
      : '${(meters / 1000).toStringAsFixed(1)} km';

  List<AzureMapPin> _pins() => ((_route['stops'] as List?) ?? const [])
      .whereType<Map>()
      .map((raw) {
        final stop = Map<String, dynamic>.from(raw);
        final coordinate = stop['coordinates'];
        if (coordinate is! List || coordinate.length != 2) return null;
        final longitude = double.tryParse(coordinate[0].toString());
        final latitude = double.tryParse(coordinate[1].toString());
        if (longitude == null || latitude == null) return null;
        final index = int.tryParse(stop['index']?.toString() ?? '') ?? 0;
        return AzureMapPin(
          id: stop['routeItemId']?.toString() ?? 'route-stop-$index',
          title: stop['clientName']?.toString() ?? '',
          latitude: latitude,
          longitude: longitude,
          radiusMeters: 0,
          order: index + 1,
        );
      })
      .whereType<AzureMapPin>()
      .toList(growable: false);

  AzureMapRoute? _mapRoute() {
    final coordinates = ((_route['geometry'] as List?) ?? const [])
        .whereType<List>()
        .where((point) => point.length == 2)
        .map((point) => [
              double.tryParse(point[0].toString()),
              double.tryParse(point[1].toString()),
            ])
        .where((point) => point.every((value) => value != null))
        .map((point) => point.cast<double>())
        .toList(growable: false);
    return coordinates.length > 1 ? AzureMapRoute(coordinates: coordinates) : null;
  }

  Widget _map(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final pins = _pins();
    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: SizedBox(
        height: 330,
        child: pins.isEmpty
            ? ColoredBox(
                color: cs.surfaceContainerLow,
                child: Center(child: Text(widget.isEs ? 'Ubicaciones pendientes' : 'Locations pending')),
              )
            : FutureBuilder<AzureMapsToken>(
                future: _token,
                builder: (context, snapshot) {
                  if (!snapshot.hasData) {
                    if (snapshot.hasError) {
                      return ColoredBox(
                        color: cs.surfaceContainerLow,
                        child: Center(child: Text(widget.isEs ? 'Mapa no disponible' : 'Map unavailable')),
                      );
                    }
                    return const Center(child: CircularProgressIndicator());
                  }
                  final token = snapshot.data!;
                  return AzureMapsView(
                    clientId: token.clientId,
                    accessToken: token.accessToken,
                    pins: pins,
                    selectedPinId: _selectedRouteItemId,
                    selection: null,
                    userLocation: null,
                    cameraTarget: null,
                    route: _mapRoute(),
                    language: widget.isEs ? 'es-ES' : 'en-GB',
                    onSelectionChanged: (_) {},
                    onPinTapped: (id) => setState(() => _selectedRouteItemId = id),
                  );
                },
              ),
      ),
    );
  }

  Widget _list(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final items = _items;
    final legs = ((_route['legs'] as List?) ?? const []).whereType<Map>().toList();
    return ReorderableListView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      buildDefaultDragHandles: false,
      itemCount: items.length,
      onReorder: _locked
          ? (_, __) {}
          : (oldIndex, newIndex) {
              if (newIndex > oldIndex) newIndex -= 1;
              final reordered = [...items];
              reordered.insert(newIndex, reordered.removeAt(oldIndex));
              widget.onReorder(reordered);
            },
      itemBuilder: (context, index) {
        final preview = safeMap(items[index]['preview']) ?? const {};
        final payload = safeMap(preview['eventPayload']) ?? const {};
        final routeItemId = items[index]['routeItemId']?.toString() ??
            'route-$index-${payload['clientId'] ?? 'visit'}';
        final leg = index == 0 || index - 1 >= legs.length
            ? null
            : Map<String, dynamic>.from(legs[index - 1]);
        final selected = _selectedRouteItemId == routeItemId;
        return Container(
          key: ValueKey(routeItemId),
          margin: const EdgeInsets.only(bottom: 8),
          decoration: BoxDecoration(
            color: selected ? cs.primaryContainer.withValues(alpha: .45) : cs.surfaceContainerLowest,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: selected ? cs.primary : cs.outlineVariant),
          ),
          child: ListTile(
            onTap: () => setState(() => _selectedRouteItemId = routeItemId),
            dense: true,
            leading: CircleAvatar(
              radius: 15,
              backgroundColor: cs.primary,
              foregroundColor: cs.onPrimary,
              child: Text('${index + 1}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12)),
            ),
            title: Text(preview['clientName']?.toString() ?? preview['title']?.toString() ?? '',
                maxLines: 1, overflow: TextOverflow.ellipsis),
            subtitle: Text([
              preview['serviceName']?.toString() ?? '',
              '${widget.isEs ? 'Trabajo' : 'Work'}: ${_time(payload['startDate'])}–${_time(payload['endDate'])}',
              if (leg != null)
                '${widget.isEs ? 'Conducción estimada' : 'Estimated driving'}: ${_duration(int.tryParse(leg['durationSeconds']?.toString() ?? '') ?? 0)} · ${_distance(int.tryParse(leg['distanceMeters']?.toString() ?? '') ?? 0)}',
            ].where((value) => value.isNotEmpty).join('\n')),
            trailing: _locked
                ? null
                : ReorderableDragStartListener(
                    index: index,
                    child: const Icon(Icons.drag_handle_rounded),
                  ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = _route['status']?.toString() ?? '';
    final missing = ((_route['missingLocations'] as List?) ?? const []).whereType<Map>().toList();
    final conflicts = ((_route['conflicts'] as List?) ?? const []).whereType<Map>().toList();
    final canConfirm = widget.assistant['canCreate'] == true && status == 'ready' && !_locked;
    final created = widget.assistant['status'] == 'created';
    final cancelled = widget.assistant['cancelled'] == true;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(widget.isEs ? 'Propuesta de ruta' : 'Route proposal',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Text(created
            ? (widget.isEs ? 'Ruta confirmada y visitas creadas.' : 'Route confirmed and visits created.')
            : cancelled
                ? (widget.isEs ? 'Propuesta cancelada.' : 'Proposal cancelled.')
                : widget.isEs
                    ? 'Aún no está guardada. Arrastra las visitas para cambiar el orden.'
                    : 'This is not saved yet. Drag visits to change their order.'),
        if (status == 'provider_unavailable' || status == 'conflict') ...[
          const SizedBox(height: 10),
          Text(
            status == 'provider_unavailable'
                ? (widget.isEs ? 'No hay estimaciones de conducción disponibles.' : 'Driving estimates are unavailable.')
                : (widget.isEs ? 'Hay conflictos con el horario propuesto.' : 'The proposed schedule has conflicts.'),
            style: TextStyle(color: cs.error, fontWeight: FontWeight.w700),
          ),
        ],
        if (conflicts.isNotEmpty) ...[
          const SizedBox(height: 8),
          for (final raw in conflicts)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                () {
                  final conflict = Map<String, dynamic>.from(raw);
                  final visit = (int.tryParse(conflict['visitIndex']?.toString() ?? '') ?? 0) + 1;
                  final title = conflict['title']?.toString() ?? '';
                  if (conflict['type'] == 'travel') {
                    final needed = _duration(int.tryParse(conflict['durationSeconds']?.toString() ?? '') ?? 0);
                    final available = _duration(int.tryParse(conflict['availableSeconds']?.toString() ?? '') ?? 0);
                    return widget.isEs
                        ? '• Visita $visit: necesita $needed de conducción antes de $title; hay $available disponibles.'
                        : '• Visit $visit: needs $needed driving time before $title; $available is available.';
                  }
                  if (conflict['type'] == 'travel_unavailable') {
                    return widget.isEs
                        ? '• Visita $visit: falta una ubicación para comprobar el traslado con $title.'
                        : '• Visit $visit: a location is missing to check travel with $title.';
                  }
                  if (conflict['type'] == 'business_hours') {
                    return widget.isEs
                        ? '• Visita $visit: el horario recalculado queda fuera del horario del negocio.'
                        : '• Visit $visit: the recalculated time is outside business hours.';
                  }
                  return widget.isEs
                      ? '• Visita $visit: coincide con $title.'
                      : '• Visit $visit: overlaps $title.';
                }(),
                style: TextStyle(color: cs.error, fontSize: 12.5),
              ),
            ),
        ],
        if (missing.isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(
            widget.isEs
                ? 'Falta la ubicación de ${missing.length == 1 ? 'una visita' : '${missing.length} visitas'}. Añádela para calcular la ruta y los tiempos de conducción.'
                : '${missing.length == 1 ? 'One visit is' : '${missing.length} visits are'} missing a location. Add it to calculate the route and driving times.',
            style: TextStyle(color: cs.error, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          for (final location in missing)
            TextButton.icon(
              onPressed: widget.busy ? null : () => widget.onResolveLocation(location['clientId']?.toString() ?? ''),
              icon: const Icon(Icons.location_off_rounded),
              label: Text(widget.isEs
                  ? 'Añadir ubicación: ${location['clientName']}'
                  : 'Add location: ${location['clientName']}'),
            ),
        ],
        const SizedBox(height: 14),
        LayoutBuilder(builder: (context, constraints) {
          if (constraints.maxWidth >= 760) {
            return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: _map(context)),
              const SizedBox(width: 14),
              Expanded(child: _list(context)),
            ]);
          }
          return Column(children: [_map(context), const SizedBox(height: 14), _list(context)]);
        }),
        const SizedBox(height: 12),
        if (widget.assistant['confirmationRequired'] != false &&
            widget.assistant['cancelled'] != true)
          Wrap(spacing: 8, runSpacing: 8, children: [
            FilledButton.icon(
              onPressed: canConfirm ? widget.onConfirm : null,
              icon: widget.busy
                  ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.check_circle_rounded, size: 17),
              label: Text(widget.isEs ? 'Confirmar y crear visitas' : 'Confirm and create visits'),
            ),
            TextButton(onPressed: widget.busy ? null : widget.onCancel, child: Text(widget.isEs ? 'Cancelar' : 'Cancel')),
          ]),
      ]),
    );
  }
}
