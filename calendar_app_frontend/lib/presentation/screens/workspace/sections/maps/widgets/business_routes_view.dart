import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/services/maps/business_map_api.dart';
import 'package:url_launcher/url_launcher.dart';

class BusinessRoutesView extends StatefulWidget {
  const BusinessRoutesView({super.key, required this.group, required this.clients, required this.canEdit});
  final Group group;
  final List<GroupClient> clients;
  final bool canEdit;

  @override
  State<BusinessRoutesView> createState() => _BusinessRoutesViewState();
}

class _BusinessRoutesViewState extends State<BusinessRoutesView> {
  final _api = BusinessMapApi();
  List<ManualBusinessRoute> _routes = const [];
  bool _loading = true;
  String? _error;
  bool get _es => Localizations.localeOf(context).languageCode == 'es';

  String _friendlyError(Object error, {required String action}) {
    final lower = error.toString().toLowerCase();
    if (lower.contains('network') || lower.contains('connection') || lower.contains('failed to fetch')) {
      return _es
          ? 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
          : 'Could not connect to the server. Check your connection and try again.';
    }
    if (lower.contains('unauthorized') || lower.contains('not authenticated')) {
      return _es ? 'Tu sesión ha caducado. Inicia sesión de nuevo.' : 'Your session has expired. Sign in again.';
    }
    if (lower.contains('forbidden') || lower.contains('only business managers')) {
      return _es ? 'No tienes permiso para gestionar rutas.' : 'You do not have permission to manage routes.';
    }
    return switch (action) {
      'create' => _es ? 'No se pudo guardar la ruta. Revisa las ubicaciones e inténtalo de nuevo.' : 'The route could not be saved. Review the locations and try again.',
      'delete' => _es ? 'No se pudo eliminar la ruta. Inténtalo de nuevo.' : 'The route could not be deleted. Please try again.',
      _ => _es ? 'No se pudieron cargar las rutas. Inténtalo de nuevo.' : 'The routes could not be loaded. Please try again.',
    };
  }

  void _show(String message) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  void initState() { super.initState(); _load(); }

  @override
  void didUpdateWidget(covariant BusinessRoutesView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id != widget.group.id) _load();
  }

  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final routes = await _api.listRoutes(widget.group.id, locale: _es ? 'es' : 'en');
      if (mounted) setState(() => _routes = routes);
    } catch (error) {
      if (mounted) setState(() => _error = _friendlyError(error, action: 'load'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _create() async {
    final located = widget.clients.where((client) => client.serviceLocation?.isEnabled == true).toList();
    final name = TextEditingController();
    final selected = <String>[];
    final submitted = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(builder: (context, setDialogState) => AlertDialog(
        title: Text(_es ? 'Crear ruta manual' : 'Create manual route'),
        content: SizedBox(width: 480, height: 460, child: Column(children: [
          TextField(controller: name, onChanged: (_) => setDialogState(() {}), decoration: InputDecoration(labelText: _es ? 'Nombre de la ruta' : 'Route name')),
          const SizedBox(height: 12),
          Flexible(child: ListView(shrinkWrap: true, children: [
            if (located.length < 2)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Text(_es
                    ? 'Añade una ubicación a dos clientes como mínimo para crear una ruta.'
                    : 'Add locations to at least two customers to create a route.'),
              ),
            for (final client in located)
              CheckboxListTile(
                value: selected.contains(client.id),
                title: Text(client.name),
                subtitle: Text(client.serviceLocation?.label ?? ''),
                onChanged: (value) => setDialogState(() => value == true ? selected.add(client.id) : selected.remove(client.id)),
              ),
          ])),
          Text(_es ? 'El orden de selección será el orden de la ruta.' : 'The selection order becomes the route order.'),
        ])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(_es ? 'Cancelar' : 'Cancel')),
          FilledButton(onPressed: name.text.trim().isEmpty || selected.length < 2 ? null : () => Navigator.pop(context, true), child: Text(_es ? 'Guardar ruta' : 'Save route')),
        ],
      )),
    );
    if (submitted == true) {
      try { await _api.createRoute(widget.group.id, name.text.trim(), selected, locale: _es ? 'es' : 'en'); await _load(); }
      catch (error) { if (mounted) _show(_friendlyError(error, action: 'create')); }
    }
    name.dispose();
  }

  Future<void> _directions(ManualBusinessRoute route) async {
    if (route.stops.length < 2) return;
    final first = route.stops.first;
    final last = route.stops.last;
    final middle = route.stops.skip(1).take(route.stops.length - 2).map((stop) => '${stop.latitude},${stop.longitude}').join('|');
    final uri = Uri.https('www.google.com', '/maps/dir/', {
      'api': '1', 'origin': '${first.latitude},${first.longitude}',
      'destination': '${last.latitude},${last.longitude}', 'travelmode': 'driving',
      if (middle.isNotEmpty) 'waypoints': middle,
    });
    try {
      final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!opened && mounted) {
        _show(_es ? 'No se pudo abrir Google Maps.' : 'Google Maps could not be opened.');
      }
    } catch (_) {
      if (mounted) _show(_es ? 'No se pudo abrir Google Maps.' : 'Google Maps could not be opened.');
    }
  }

  Future<void> _delete(ManualBusinessRoute route) async {
    try {
      await _api.deleteRoute(widget.group.id, route.id, locale: _es ? 'es' : 'en');
      await _load();
    } catch (error) {
      if (mounted) _show(_friendlyError(error, action: 'delete'));
    }
  }

  void _premium() => showDialog<void>(
    context: context,
    builder: (_) => Dialog(child: PremiumFeatureRequestScreen(feature: PremiumFeatureRequest.routeOptimization, group: widget.group, embedded: true)),
  );

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: FilledButton.icon(onPressed: _load, icon: const Icon(Icons.refresh), label: Text(_error!)));
    return Column(children: [
      Padding(padding: const EdgeInsets.all(16), child: Row(children: [
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(_es ? 'Rutas manuales' : 'Manual routes', style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
          Text(_es ? 'Organiza ubicaciones y abre el recorrido en Google Maps.' : 'Order customer locations and open the journey in Google Maps.'),
        ])),
        if (widget.canEdit) FilledButton.icon(onPressed: _create, icon: const Icon(Icons.add_road), label: Text(_es ? 'Crear ruta' : 'Create route')),
      ])),
      Expanded(child: _routes.isEmpty
        ? Center(child: Text(_es ? 'Todavía no hay rutas guardadas.' : 'No saved routes yet.'))
        : ListView.separated(padding: const EdgeInsets.fromLTRB(16, 0, 16, 16), itemCount: _routes.length, separatorBuilder: (_, __) => const SizedBox(height: 10), itemBuilder: (context, index) {
          final route = _routes[index];
          return Card(child: ExpansionTile(
            leading: const Icon(Icons.route_outlined), title: Text(route.name), subtitle: Text(_es ? '${route.stops.length} ubicaciones · Orden manual' : '${route.stops.length} locations · Manual order'),
            children: [
              for (var i = 0; i < route.stops.length; i++) ListTile(leading: CircleAvatar(child: Text('${i + 1}')), title: Text(route.stops[i].clientName), subtitle: Text(route.stops[i].label ?? '')),
              Padding(padding: const EdgeInsets.all(12), child: Wrap(spacing: 8, children: [
                OutlinedButton.icon(onPressed: () => _directions(route), icon: const Icon(Icons.directions), label: Text(_es ? 'Abrir indicaciones' : 'Open directions')),
                FilledButton.tonalIcon(onPressed: _premium, icon: const Icon(Icons.auto_awesome), label: Text(_es ? 'Optimizar ruta · Premium' : 'Optimize route · Premium')),
                if (widget.canEdit) IconButton(onPressed: () => _delete(route), icon: const Icon(Icons.delete_outline), tooltip: _es ? 'Eliminar ruta' : 'Delete route'),
              ])),
            ],
          ));
        })),
    ]);
  }
}
