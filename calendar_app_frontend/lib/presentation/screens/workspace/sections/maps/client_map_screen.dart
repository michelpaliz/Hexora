import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'dart:async';
import 'package:pointer_interceptor/pointer_interceptor.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';
import 'package:hexora/theme/themes/navigation_theme.dart';

import 'package:flutter/material.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:flutter/services.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/time_tracking/geofenced_visit.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/time_tracking/api/i_time_tracking_api_client.dart';
import 'package:hexora/services/maps/maps_api.dart';
import 'package:hexora/app/premium/premium_required_handler.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/geofenced_visits_view.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/presentation/shared/widgets/collapsible_sidebar.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import 'widgets/azure_maps_view.dart';
import 'widgets/business_routes_view.dart';
import 'widgets/scheduled_map_visits_view.dart';

enum _MapSection {
  live,
  clientLocations,
  todayVisits,
  routes,
  visitHistory,
  myRoute,
  myMap,
  myVisits,
  workday,
  gpsStatus,
}

class _MapNavItem {
  const _MapNavItem({
    required this.section,
    required this.icon,
    required this.label,
    required this.mobileLabel,
  });

  final _MapSection section;
  final IconData icon;
  final String label;
  final String mobileLabel;
}

class ClientMapScreen extends StatefulWidget {
  const ClientMapScreen({
    super.key,
    required this.group,
    this.embedded = false,
    this.canEdit = true,
    this.mapsApi,
    this.clientsApi,
    this.initialClientId,
  });

  final Group group;
  final bool embedded;
  final bool canEdit;
  final MapsApi? mapsApi;
  final ClientsApi? clientsApi;

  /// When set, the map focuses this client's configured location as soon
  /// as it finishes loading (e.g. opened from an event's "Ubicación" row).
  final String? initialClientId;

  @override
  State<ClientMapScreen> createState() => _ClientMapScreenState();
}

class _ClientMapScreenState extends State<ClientMapScreen> {
  late final MapsApi _mapsApi;
  late final ClientsApi _clientsApi;
  final _clientFilter = TextEditingController();
  final _clientListScroll = ScrollController();
  final _addressSearch = TextEditingController();
  final _labelController = TextEditingController();

  AzureMapsToken? _mapToken;
  List<GroupClient> _clients = const <GroupClient>[];
  List<ClientServiceLocation> _locations = const <ClientServiceLocation>[];
  GroupClient? _selectedClient;
  AzureMapSelection? _selection;
  AzureMapUserLocation? _userLocation;
  AzureMapCameraTarget? _cameraTarget;
  String? _resolvedAddress;
  String? _error;
  String? _mapError;
  bool _loading = true;
  bool _mapReady = false;
  bool _editing = false;
  bool _saving = false;
  bool _removingLocation = false;
  bool _searching = false;
  bool _locating = false;
  bool _autoLocationRequested = false;
  bool _initialClientFocused = false;
  bool _enabled = true;
  double _radius = 75;
  int _cameraRequestId = 0;
  int _mapGeneration = 0;
  int _loadRevision = 0;
  Timer? _tokenTimer;
  Timer? _reverseGeocodeTimer;
  Timer? _mapReadyTimer;
  Timer? _workerLocationTimer;
  List<WorkerLiveLocation> _workerLocations = const <WorkerLiveLocation>[];
  List<ManualRoute> _manualRoutes = const <ManualRoute>[];
  bool _routesLoading = false;
  bool _routesLoaded = false;
  late _MapSection _section;
  bool _sideMenuCollapsed = false;
  // The client browser is an on-demand overlay so the map always retains the
  // complete workspace until the user asks for the list.
  bool _clientPanelCollapsed = true;
  String _locationFilter = 'all';

  bool get _isSpanish =>
      Localizations.localeOf(context).languageCode.toLowerCase() == 'es';

  @override
  void initState() {
    super.initState();
    _mapsApi = widget.mapsApi ?? MapsApi();
    _clientsApi = widget.clientsApi ?? ClientsApi();
    _section = widget.canEdit ? _MapSection.live : _MapSection.myMap;
    _load();
  }

  @override
  void didUpdateWidget(covariant ClientMapScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id &&
        oldWidget.canEdit == widget.canEdit) {
      return;
    }
    _loadRevision++;
    _tokenTimer?.cancel();
    _reverseGeocodeTimer?.cancel();
    _mapReadyTimer?.cancel();
    _workerLocationTimer?.cancel();
    _clientFilter.clear();
    _addressSearch.clear();
    _labelController.clear();
    _clients = const <GroupClient>[];
    _locations = const <ClientServiceLocation>[];
    _workerLocations = const <WorkerLiveLocation>[];
    _manualRoutes = const <ManualRoute>[];
    _routesLoaded = false;
    _selectedClient = null;
    _selection = null;
    _cameraTarget = null;
    _resolvedAddress = null;
    _error = null;
    _mapError = null;
    _loading = true;
    _mapReady = false;
    _editing = false;
    _saving = false;
    _removingLocation = false;
    _searching = false;
    _autoLocationRequested = false;
    _initialClientFocused = false;
    _section = widget.canEdit ? _MapSection.live : _MapSection.myMap;
    _mapGeneration++;
    _load();
  }

  @override
  void dispose() {
    _tokenTimer?.cancel();
    _reverseGeocodeTimer?.cancel();
    _mapReadyTimer?.cancel();
    _workerLocationTimer?.cancel();
    _clientFilter.dispose();
    _clientListScroll.dispose();
    _addressSearch.dispose();
    _labelController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final groupId = widget.group.id;
    final revision = ++_loadRevision;
    // A fresh WebView (and its native renderer process) is only needed to
    // recover a map that's broken or never loaded. A routine refresh (e.g.
    // tapping "Refresh" on an already-working map) should reuse the
    // existing WebView and just push updated tokens/pins through the
    // AzureMapsView's live JS-bridge update path — bumping _mapGeneration
    // unconditionally here used to tear down and recreate the whole
    // Chromium renderer on every refresh tap, which is main-thread-heavy
    // and can pile up orphaned renderer processes under repeated taps.
    final needsFreshMap = !_mapReady || _mapError != null;
    setState(() {
      // Keep an already-mounted map visible during refreshes. On first entry,
      // only the Azure credential request gates the map surface.
      _loading = _mapToken == null;
      _error = null;
      _mapError = null;
      if (needsFreshMap) _mapReady = false;
    });
    try {
      final mapToken = await _mapsApi.getToken(forceRefresh: true);
      if (!mounted || revision != _loadRevision || widget.group.id != groupId) {
        return;
      }
      setState(() {
        _mapToken = mapToken;
        _loading = false;
        if (needsFreshMap) _mapGeneration++;
      });
      _scheduleTokenRefresh(mapToken);
      if (needsFreshMap) _startMapReadyTimeout();
      if (!_autoLocationRequested) {
        _autoLocationRequested = true;
        unawaited(_loadUserLocation(showErrors: false));
      }
      // Give the iframe/WebView a frame to start loading tiles before client,
      // pin and live-worker requests consume network and parsing capacity.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted ||
            revision != _loadRevision ||
            widget.group.id != groupId) {
          return;
        }
        unawaited(_loadMapSupportingData(groupId, revision));
      });
    } catch (error) {
      if (!mounted || revision != _loadRevision || widget.group.id != groupId) {
        return;
      }
      setState(() {
        _error = _messageFromError(
          error,
          esFallback:
              'No se pudo cargar el mapa del negocio. Inténtalo de nuevo.',
          enFallback: 'The business map could not be loaded. Please try again.',
        );
      });
    } finally {
      if (mounted && revision == _loadRevision && widget.group.id == groupId) {
        setState(() => _loading = false);
      }
    }
  }

  Future<T?> _captureMapSupport<T>(Future<T> request) async {
    try {
      return await request;
    } catch (_) {
      return null;
    }
  }

  Future<void> _loadMapSupportingData(String groupId, int revision) async {
    final userDomain = context.read<UserDomain>();
    final timeTrackingApi = context.read<ITimeTrackingApiClient>();
    final clientsFuture = widget.canEdit
        ? _captureMapSupport(
            _clientsApi.list(groupId: groupId, active: true),
          )
        : Future<List<GroupClient>?>.value(const <GroupClient>[]);
    final authToken = await _captureMapSupport(userDomain.getAuthToken());
    if (!mounted || revision != _loadRevision || widget.group.id != groupId) {
      return;
    }
    final locationsFuture = authToken == null
        ? Future<List<ClientServiceLocation>?>.value(null)
        : _captureMapSupport(
            timeTrackingApi.getClientLocations(groupId, authToken),
          );
    final workerLocationsFuture = authToken != null &&
            widget.canEdit &&
            (widget.group.features?.premiumRoutes ?? false)
        ? _captureMapSupport(
            timeTrackingApi.getActiveWorkerLocations(groupId, authToken),
          )
        : Future<List<WorkerLiveLocation>?>.value(
            const <WorkerLiveLocation>[],
          );
    final results = await Future.wait<dynamic>([
      clientsFuture,
      locationsFuture,
    ]);
    if (!mounted || revision != _loadRevision || widget.group.id != groupId) {
      return;
    }
    final clients = results[0] as List<GroupClient>?;
    final locations = results[1] as List<ClientServiceLocation>?;
    setState(() {
      if (clients != null) _clients = clients;
      if (locations != null) {
        _locations = _mergeLocations(clients ?? _clients, locations);
      } else if (clients != null) {
        _locations = _mergeLocations(clients, _locations);
      }
    });
    _startWorkerLocationPolling();
    unawaited(workerLocationsFuture.then((workerLocations) {
      if (workerLocations == null ||
          !mounted ||
          revision != _loadRevision ||
          widget.group.id != groupId) {
        return;
      }
      setState(() => _workerLocations = workerLocations);
    }));
    final initialClientId = widget.initialClientId;
    if (!_initialClientFocused && initialClientId != null) {
      _initialClientFocused = true;
      _selectClient(initialClientId);
    }
  }

  void _startMapReadyTimeout() {
    _mapReadyTimer?.cancel();
    _mapReadyTimer = Timer(const Duration(seconds: 15), () {
      if (!mounted || _mapReady) return;
      setState(() {
        _mapError = _isSpanish
            ? 'Azure Maps está tardando demasiado en responder. Comprueba la conexión e inténtalo de nuevo.'
            : 'Azure Maps is taking too long to respond. Check the connection and try again.';
      });
    });
  }

  void _handleMapReady() {
    _mapReadyTimer?.cancel();
    if (!mounted) return;
    setState(() {
      _mapReady = true;
      _mapError = null;
    });
  }

  void _handleMapError(String message) {
    final friendlyMessage = _mapLoadError(message);
    if (_mapReady) {
      _showMessage(friendlyMessage);
      return;
    }
    _mapReadyTimer?.cancel();
    if (!mounted) return;
    setState(() {
      _mapReady = false;
      _mapError = friendlyMessage;
    });
  }

  void _scheduleTokenRefresh(AzureMapsToken token) {
    _tokenTimer?.cancel();
    var delay = token.expiresAt.difference(DateTime.now().toUtc()) -
        const Duration(minutes: 2);
    if (delay < const Duration(seconds: 30)) {
      delay = const Duration(seconds: 30);
    }
    _tokenTimer = Timer(delay, _refreshMapToken);
  }

  Future<void> _refreshMapToken() async {
    try {
      final token = await _mapsApi.getToken(forceRefresh: true);
      if (!mounted) return;
      setState(() => _mapToken = token);
      _scheduleTokenRefresh(token);
    } catch (_) {
      if (!mounted) return;
      _tokenTimer = Timer(const Duration(seconds: 30), _refreshMapToken);
    }
  }

  void _startWorkerLocationPolling() {
    _workerLocationTimer?.cancel();
    if (!widget.canEdit || !(widget.group.features?.premiumRoutes ?? false)) {
      return;
    }
    _workerLocationTimer = Timer.periodic(
      const Duration(seconds: 30),
      (_) => _refreshWorkerLocations(),
    );
  }

  Future<void> _refreshWorkerLocations() async {
    if (!mounted) return;
    final groupId = widget.group.id;
    try {
      final userDomain = context.read<UserDomain>();
      final api = context.read<ITimeTrackingApiClient>();
      final token = await userDomain.getAuthToken();
      final locs = await api.getActiveWorkerLocations(groupId, token);
      if (!mounted || widget.group.id != groupId) return;
      setState(() => _workerLocations = locs);
    } catch (_) {
      // Silently ignore — stale data is better than crashing the map.
    }
  }

  List<AzureMapPin> get _pins {
    final clientPins = _locations.map(
      (location) => AzureMapPin(
        id: location.clientId,
        title: _clientName(location.clientId, location.clientName),
        latitude: location.latitude,
        longitude: location.longitude,
        radiusMeters: location.radiusMeters,
      ),
    );
    final workerPins = _workerLocations.map(
      (w) => AzureMapPin(
        id: 'worker-${w.workerId}',
        title: w.workerName,
        latitude: w.latitude,
        longitude: w.longitude,
        radiusMeters: 0,
        type: AzureMapPinType.worker,
      ),
    );
    return [...clientPins, ...workerPins];
  }

  List<ClientServiceLocation> _mergeLocations(
    List<GroupClient> clients,
    List<ClientServiceLocation> endpointLocations,
  ) {
    final merged = <String, ClientServiceLocation>{};
    for (final client in clients) {
      final location = client.serviceLocation;
      if (location == null || !location.isEnabled) continue;
      merged[client.id] = ClientServiceLocation(
        clientId: client.id,
        clientName: client.name,
        latitude: location.latitude,
        longitude: location.longitude,
        radiusMeters: location.radiusMeters,
        label: location.label,
        isEnabled: location.isEnabled,
      );
    }
    for (final location in endpointLocations) {
      if (location.clientId.isEmpty) continue;
      if (location.isEnabled) {
        merged[location.clientId] = location;
      } else {
        merged.remove(location.clientId);
      }
    }
    return merged.values.toList(growable: false);
  }

  List<GroupClient> get _filteredClients {
    final query = _clientFilter.text.trim().toLowerCase();
    return _clients
        .where((client) =>
            client.name.toLowerCase().contains(query) &&
            (_locationFilter == 'all' ||
                (_locationFilter == 'located' &&
                    _locationFor(client.id) != null) ||
                (_locationFilter == 'missing' &&
                    _locationFor(client.id) == null)))
        .toList(growable: false);
  }

  ClientServiceLocation? _locationFor(String clientId) {
    for (final location in _locations) {
      if (location.clientId == clientId) return location;
    }
    for (final client in _clients) {
      if (client.id == clientId && client.serviceLocation?.isEnabled == true) {
        return client.serviceLocation;
      }
    }
    return null;
  }

  String _clientName(String clientId, String? fallback) {
    for (final client in _clients) {
      if (client.id == clientId) return client.name;
    }
    return fallback?.trim().isNotEmpty == true ? fallback!.trim() : 'Cliente';
  }

  void _selectClient(String clientId) {
    GroupClient? client;
    for (final item in _clients) {
      if (item.id == clientId) {
        client = item;
        break;
      }
    }
    final location = _locationFor(clientId);
    if (client == null || location == null) return;
    setState(() {
      _selectedClient = client;
      _editing = false;
      _selection = null;
      _resolvedAddress = location.label;
      _cameraTarget = AzureMapCameraTarget(
        latitude: location.latitude,
        longitude: location.longitude,
        zoom: 17,
        requestId: ++_cameraRequestId,
      );
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _clientListScroll.hasClients) {
        _clientListScroll.animateTo(0,
            duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _chooseClient() async {
    if (!widget.canEdit || _clients.isEmpty) return;
    final selected = await showHexoraDialog<GroupClient>(
      context: context,
      builder: (dialogContext) => _ClientPickerDialog(
        clients: _clients,
        configuredClientIds:
            _locations.map((location) => location.clientId).toSet(),
        isSpanish: _isSpanish,
      ),
    );
    if (selected != null && mounted) await _beginEditing(selected);
  }

  Future<void> _beginEditing(GroupClient client) async {
    final location = _locationFor(client.id) ?? client.serviceLocation;
    setState(() {
      _selectedClient = client;
      _editing = true;
      _enabled = location?.isEnabled ?? true;
      _radius = (location?.radiusMeters ?? 75).clamp(25, 500).toDouble();
      _labelController.text = location?.label ?? '';
      _resolvedAddress = location?.label;
      _selection = location == null
          ? null
          : AzureMapSelection(
              latitude: location.latitude,
              longitude: location.longitude,
              radiusMeters: _radius,
            );
      if (location != null) {
        _cameraTarget = AzureMapCameraTarget(
          latitude: location.latitude,
          longitude: location.longitude,
          zoom: 17,
          requestId: ++_cameraRequestId,
        );
      }
    });
    if (location == null) {
      final address = _billingAddress(client);
      if (address.isNotEmpty) {
        _addressSearch.text = address;
        await _searchAddress(autoSelectFirst: true);
      }
    }
  }

  String _billingAddress(GroupClient client) {
    final billing = client.billing;
    if (billing == null) return '';
    return <String?>[
      billing.addressStreet,
      billing.addressExtra,
      billing.addressPostalCode,
      billing.addressCity,
      billing.addressProvince,
      billing.addressCountry,
    ]
        .where((part) => part?.trim().isNotEmpty == true)
        .map((part) => part!.trim())
        .join(', ');
  }

  void _onSelectionChanged(AzureMapSelection selection) {
    if (!_editing) return;
    setState(() {
      _selection = AzureMapSelection(
        latitude: selection.latitude,
        longitude: selection.longitude,
        radiusMeters: _radius,
      );
    });
    _scheduleReverseGeocode(selection.latitude, selection.longitude);
  }

  void _scheduleReverseGeocode(double latitude, double longitude) {
    _reverseGeocodeTimer?.cancel();
    _reverseGeocodeTimer = Timer(const Duration(milliseconds: 550), () async {
      try {
        final address = await _mapsApi.reverseGeocode(latitude, longitude);
        if (!mounted ||
            _selection?.latitude != latitude ||
            _selection?.longitude != longitude) {
          return;
        }
        setState(() => _resolvedAddress = address);
      } catch (_) {
        if (!mounted ||
            _selection?.latitude != latitude ||
            _selection?.longitude != longitude) {
          return;
        }
        _showMessage(_isSpanish
            ? 'No se pudo obtener la dirección de este punto. Puedes guardar el pin con una etiqueta manual.'
            : 'The address for this point could not be retrieved. You can save the pin with a manual label.');
      }
    });
  }

  Future<void> _searchAddress({bool autoSelectFirst = false}) async {
    final query = _addressSearch.text.trim();
    if (!_editing || query.length < 3 || _searching) return;
    setState(() => _searching = true);
    try {
      final results = await _mapsApi.searchAddress(query);
      if (!mounted) return;
      if (results.isEmpty) {
        _showMessage(_isSpanish
            ? 'No encontramos esa dirección.'
            : 'No matching address was found.');
        return;
      }
      AzureMapSearchResult? selected;
      if (autoSelectFirst || results.length == 1) {
        selected = results.first;
      } else {
        selected = await showHexoraDialog<AzureMapSearchResult>(
          context: context,
          builder: (context) => AlertDialog(
            title: Text(_isSpanish ? 'Elegir dirección' : 'Choose address'),
            content: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520, maxHeight: 420),
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: results.length,
                separatorBuilder: (_, __) => const Divider(height: 1),
                itemBuilder: (_, index) => ListTile(
                  leading: const Icon(Icons.location_on_outlined),
                  title: Text(results[index].address),
                  onTap: () => Navigator.pop(context, results[index]),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
              ),
            ],
          ),
        );
      }
      if (selected == null || !mounted) return;
      setState(() {
        _resolvedAddress = selected!.address;
        _selection = AzureMapSelection(
          latitude: selected.latitude,
          longitude: selected.longitude,
          radiusMeters: _radius,
        );
        _cameraTarget = AzureMapCameraTarget(
          latitude: selected.latitude,
          longitude: selected.longitude,
          zoom: 17,
          requestId: ++_cameraRequestId,
        );
      });
    } catch (error) {
      if (mounted) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo buscar la dirección. Inténtalo de nuevo.',
          enFallback: 'The address could not be searched. Please try again.',
        ));
      }
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  Future<void> _loadUserLocation({
    required bool showErrors,
    bool selectForClient = false,
  }) async {
    if (_locating) return;
    setState(() => _locating = true);
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        throw Exception(_isSpanish
            ? 'Activa la ubicación del dispositivo.'
            : 'Enable device location services.');
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        throw Exception(_isSpanish
            ? 'No se ha concedido permiso de ubicación.'
            : 'Location permission was not granted.');
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 20),
        ),
      );
      if (!mounted) return;
      final userLocation = AzureMapUserLocation(
        latitude: position.latitude,
        longitude: position.longitude,
        accuracyMeters: position.accuracy,
      );
      setState(() {
        _userLocation = userLocation;
        if (selectForClient && _editing) {
          _selection = AzureMapSelection(
            latitude: position.latitude,
            longitude: position.longitude,
            radiusMeters: _radius,
          );
        }
        _cameraTarget = AzureMapCameraTarget(
          latitude: position.latitude,
          longitude: position.longitude,
          zoom: 17,
          requestId: ++_cameraRequestId,
        );
      });
      if (selectForClient && _editing) {
        _scheduleReverseGeocode(position.latitude, position.longitude);
      }
    } catch (error) {
      if (mounted && showErrors) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo obtener la ubicación del dispositivo.',
          enFallback: 'The device location could not be obtained.',
        ));
      }
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  Future<void> _useCurrentLocation() => _loadUserLocation(
        showErrors: true,
        selectForClient: true,
      );

  Future<void> _saveLocation() async {
    final client = _selectedClient;
    final selection = _selection;
    if (client == null || selection == null || _saving) {
      if (selection == null) {
        _showMessage(_isSpanish
            ? 'Busca una dirección o coloca el pin en el mapa.'
            : 'Search an address or place the pin on the map.');
      }
      return;
    }
    setState(() => _saving = true);
    try {
      final saved = await _clientsApi.updateServiceLocation(
        client.id,
        ClientServiceLocation(
          clientId: client.id,
          clientName: client.name,
          latitude: selection.latitude,
          longitude: selection.longitude,
          radiusMeters: _radius,
          label: _labelController.text.trim().isEmpty
              ? _resolvedAddress
              : _labelController.text.trim(),
          isEnabled: _enabled,
        ),
      );
      if (!mounted) return;
      setState(() {
        _locations = <ClientServiceLocation>[
          ..._locations.where((item) => item.clientId != client.id),
          if (saved.isEnabled) saved,
        ];
        _clients = _clients
            .map((item) => item.id == client.id
                ? item.copyWith(serviceLocation: saved)
                : item)
            .toList(growable: false);
        _selectedClient = client.copyWith(serviceLocation: saved);
        _editing = false;
        _selection = null;
        _resolvedAddress = saved.label;
        _cameraTarget = AzureMapCameraTarget(
          latitude: saved.latitude,
          longitude: saved.longitude,
          zoom: 17,
          requestId: ++_cameraRequestId,
        );
      });
      _showMessage(
        _isSpanish ? 'Ubicación guardada correctamente.' : 'Location saved.',
      );
    } catch (error) {
      if (mounted) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo guardar la ubicación. Inténtalo de nuevo.',
          enFallback: 'The location could not be saved. Please try again.',
        ));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _removeLocation(GroupClient client) async {
    if (_removingLocation) return;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(
          _isSpanish ? 'Eliminar ubicación' : 'Remove location',
        ),
        content: Text(
          _isSpanish
              ? 'Se eliminarán el pin y el radio de llegada de ${client.name}. ¿Quieres continuar?'
              : 'The map pin and arrival radius for ${client.name} will be removed. Continue?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
          ),
          HexoraButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            label: _isSpanish ? 'Eliminar' : 'Remove',
            variant: HexoraButtonVariant.danger,
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _removingLocation = true);
    try {
      await _clientsApi.clearServiceLocation(client.id);
      if (!mounted) return;
      setState(() {
        _locations = _locations
            .where((location) => location.clientId != client.id)
            .toList(growable: false);
        for (final item in _clients) {
          if (item.id == client.id) item.serviceLocation = null;
        }
        _selectedClient = null;
        _editing = false;
        _selection = null;
        _resolvedAddress = null;
      });
      _showMessage(
        _isSpanish ? 'Ubicación eliminada.' : 'Location removed.',
      );
    } catch (error) {
      if (mounted) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo eliminar la ubicación. Inténtalo de nuevo.',
          enFallback: 'The location could not be removed. Please try again.',
        ));
      }
    } finally {
      if (mounted) setState(() => _removingLocation = false);
    }
  }

  void _cancelEditing() {
    setState(() {
      _editing = false;
      _selection = null;
      _resolvedAddress = _selectedClient == null
          ? null
          : _locationFor(_selectedClient!.id)?.label;
    });
  }

  void _showMessage(String message) {
    final messenger = ScaffoldMessenger.of(context);
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(SnackBar(content: Text(message)));
  }

  String _mapLoadError(String message) {
    final lower = message.trim().toLowerCase();
    if (lower.contains('network') ||
        lower.contains('connection') ||
        lower.contains('failed to fetch') ||
        lower.contains('internet')) {
      return _isSpanish
          ? 'No se pudo conectar con el servicio de mapas. Comprueba tu conexión e inténtalo de nuevo.'
          : 'Could not connect to the map service. Check your connection and try again.';
    }
    return _isSpanish
        ? 'No se pudo cargar Azure Maps. Inténtalo de nuevo.'
        : 'Azure Maps could not be loaded. Please try again.';
  }

  String _messageFromError(
    Object error, {
    required String esFallback,
    required String enFallback,
  }) {
    final raw = error
        .toString()
        .replaceFirst(
            RegExp(r'^(Exception|MapsApiException|BackendApiException):\s*'),
            '')
        .trim();
    final lower = raw.toLowerCase();
    if (lower.contains('network') ||
        lower.contains('connection') ||
        lower.contains('failed to fetch') ||
        lower.contains('socketexception') ||
        lower.contains('clientexception')) {
      return _isSpanish
          ? 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
          : 'Could not connect to the server. Check your connection and try again.';
    }
    if (lower.contains('401') ||
        lower.contains('unauthorized') ||
        lower.contains('not authenticated')) {
      return _isSpanish
          ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
          : 'Your session has expired. Sign in again.';
    }
    if (lower.contains('403') ||
        lower.contains('forbidden') ||
        lower.contains('permission')) {
      return _isSpanish
          ? 'No tienes permiso para realizar esta acción en el mapa.'
          : 'You do not have permission to perform this map action.';
    }
    if (lower.contains('429') || lower.contains('too many requests')) {
      return _isSpanish
          ? 'El servicio de mapas está ocupado. Espera un momento e inténtalo de nuevo.'
          : 'The map service is busy. Wait a moment and try again.';
    }
    if (lower.contains('enable device location') ||
        lower.contains('location permission was not granted') ||
        lower.contains('activa la ubicación') ||
        lower.contains('permiso de ubicación')) {
      return raw;
    }
    return _isSpanish ? esFallback : enFallback;
  }

  @override
  Widget build(BuildContext context) {
    final token = _mapToken;
    final content = _loading
        ? const Center(child: CircularProgressIndicator())
        : _error != null
            ? _ErrorState(message: _error!, onRetry: _load)
            : token == null
                ? _ErrorState(
                    message: _isSpanish
                        ? 'No hay credenciales disponibles para el mapa.'
                        : 'Map credentials are unavailable.',
                    onRetry: _load,
                  )
                : _buildMapHub(token);

    if (widget.embedded) {
      return content;
    }
    return Scaffold(
      appBar: SectionAppBar(
        title: _isSpanish ? 'Mapa y visitas' : 'Maps & visits',
      ),
      body: SafeArea(
        child: Padding(
          padding: MediaQuery.sizeOf(context).width <
                  CollapsibleSidebar.responsiveBreakpoint
              ? EdgeInsets.zero
              : const EdgeInsets.all(16),
          child: content,
        ),
      ),
    );
  }

  List<_MapNavItem> get _navItems => widget.canEdit
      ? <_MapNavItem>[
          _MapNavItem(
            section: _MapSection.live,
            icon: Icons.location_searching_rounded,
            label: _isSpanish ? 'Mapa de negocio' : 'Business map',
            mobileLabel: _isSpanish ? 'Mapa' : 'Map',
          ),
          _MapNavItem(
            section: _MapSection.clientLocations,
            icon: Icons.add_location_alt_outlined,
            label: _isSpanish ? 'Ubicaciones de clientes' : 'Client locations',
            mobileLabel: _isSpanish ? 'Ubicaciones' : 'Locations',
          ),
          _MapNavItem(
            section: _MapSection.todayVisits,
            icon: Icons.today_outlined,
            label: _isSpanish ? 'Visitas de hoy' : "Today's visits",
            mobileLabel: _isSpanish ? 'Hoy' : 'Today',
          ),
          _MapNavItem(
            section: _MapSection.routes,
            icon: Icons.route_outlined,
            label: _isSpanish ? 'Rutas manuales' : 'Manual routes',
            mobileLabel: _isSpanish ? 'Rutas' : 'Routes',
          ),
          _MapNavItem(
            section: _MapSection.visitHistory,
            icon: Icons.history_rounded,
            label: _isSpanish ? 'Historial · Premium' : 'History · Premium',
            mobileLabel: 'Premium',
          ),
          _MapNavItem(
            section: _MapSection.myRoute,
            icon: Icons.route_outlined,
            label: _isSpanish ? 'Rutas guardadas' : 'Saved routes',
            mobileLabel: _isSpanish ? 'Rutas' : 'Routes',
          ),
        ]
      : <_MapNavItem>[
          _MapNavItem(
            section: _MapSection.myRoute,
            icon: Icons.route_outlined,
            label: _isSpanish ? 'Rutas de la empresa' : 'Business routes',
            mobileLabel: _isSpanish ? 'Rutas' : 'Routes',
          ),
          _MapNavItem(
            section: _MapSection.myMap,
            icon: Icons.map_outlined,
            label: _isSpanish ? 'Mapa' : 'Map',
            mobileLabel: _isSpanish ? 'Mapa' : 'Map',
          ),
          _MapNavItem(
            section: _MapSection.myVisits,
            icon: Icons.place_outlined,
            label: _isSpanish ? 'Mis visitas' : 'My visits',
            mobileLabel: _isSpanish ? 'Visitas' : 'Visits',
          ),
          _MapNavItem(
            section: _MapSection.workday,
            icon: Icons.play_circle_outline_rounded,
            label:
                _isSpanish ? 'Iniciar/detener jornada' : 'Start/stop workday',
            mobileLabel: _isSpanish ? 'Jornada' : 'Workday',
          ),
          _MapNavItem(
            section: _MapSection.gpsStatus,
            icon: Icons.gps_fixed_rounded,
            label: _isSpanish ? 'Estado del GPS' : 'GPS status',
            mobileLabel: 'GPS',
          ),
        ];

  void _selectSection(_MapSection section) {
    if (_section == section) return;
    setState(() {
      _section = section;
      if (section != _MapSection.clientLocations) {
        _editing = false;
        _selection = null;
      }
    });
    if (section == _MapSection.myRoute && !_routesLoaded) {
      unawaited(_reloadManualRoutes());
    }
  }

  Widget _buildMapHub(AzureMapsToken token) {
    final cs = Theme.of(context).colorScheme;
    final navItems = _navItems;
    return LayoutBuilder(
      builder: (context, constraints) {
        final sectionContent = _buildSectionContent(token);
        if (constraints.maxWidth < CollapsibleSidebar.responsiveBreakpoint) {
          return Column(
            children: [
              SizedBox(
                height: 42,
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.fromLTRB(4, 2, 4, 2),
                  child: Row(
                    children: [
                      for (final item in navItems)
                        Padding(
                          padding: const EdgeInsets.only(right: 4),
                          child: _buildMobileNavButton(context, item, cs),
                        ),
                    ],
                  ),
                ),
              ),
              Expanded(child: sectionContent),
            ],
          );
        }
        return Row(
          children: [
            CollapsibleSidebar(
              title: _isSpanish ? 'Mapas y visitas' : 'Maps & visits',
              headerIcon: Icons.map_outlined,
              collapsed: _sideMenuCollapsed,
              expandTooltip: _isSpanish ? 'Expandir menú' : 'Expand menu',
              collapseTooltip: _isSpanish ? 'Contraer menú' : 'Collapse menu',
              onToggleCollapsed: () => setState(
                () => _sideMenuCollapsed = !_sideMenuCollapsed,
              ),
              items: [
                for (final item in navItems)
                  CollapsibleSidebarItem(
                    icon: item.icon,
                    label: item.label,
                    selected: _section == item.section,
                    onTap: () => _selectSection(item.section),
                  ),
              ],
            ),
            Expanded(
              child: WorkspaceMainContent(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(0, 4, 4, 4),
                  child: sectionContent,
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildMobileNavButton(
    BuildContext context,
    _MapNavItem item,
    ColorScheme cs,
  ) {
    final selected = _section == item.section;
    return Semantics(
      selected: selected,
      child: TextButton(
        onPressed: () => _selectSection(item.section),
        style: TextButton.styleFrom(
          minimumSize: const Size(0, 38),
          padding: const EdgeInsets.symmetric(horizontal: 13),
          foregroundColor: selected ? cs.primary : cs.onSurfaceVariant,
          backgroundColor: selected
              ? cs.primary.withValues(alpha: .10)
              : cs.surfaceContainerLow.withValues(alpha: .65),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(9)),
        ),
        child: Text(
          item.mobileLabel,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.labelMedium?.copyWith(
                fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                color: selected ? cs.primary : cs.onSurfaceVariant,
              ),
        ),
      ),
    );
  }

  Widget _buildSectionContent(AzureMapsToken token) {
    return switch (_section) {
      _MapSection.live => _buildResponsiveBody(
          token,
          canManageLocations: widget.canEdit,
          showSidePanel: true,
        ),
      _MapSection.clientLocations => _buildResponsiveBody(
          token,
          canManageLocations: true,
          showSidePanel: true,
        ),
      _MapSection.todayVisits => ScheduledMapVisitsView(
          key: ValueKey('map-today-visits-${widget.group.id}'),
          group: widget.group,
          clients: _clients,
          managerView: true,
        ),
      _MapSection.routes => BusinessRoutesView(
          key: ValueKey('map-routes-${widget.group.id}'),
          group: widget.group,
          clients: _clients,
          canEdit: widget.canEdit,
        ),
      _MapSection.visitHistory => PremiumFeatureRequestScreen(
          feature: PremiumFeatureRequest.routeOptimization,
          group: widget.group,
          embedded: true,
        ),
      _MapSection.myRoute => BusinessRoutesView(
          key: ValueKey('map-worker-routes-${widget.group.id}'),
          group: widget.group,
          clients: _clients,
          canEdit: false,
        ),
      _MapSection.myMap => _buildResponsiveBody(
          token,
          canManageLocations: false,
          showSidePanel: false,
        ),
      _MapSection.myVisits => ScheduledMapVisitsView(
          key: ValueKey('map-my-visits-${widget.group.id}'),
          group: widget.group,
          clients: _clients,
          managerView: false,
        ),
      _MapSection.workday || _MapSection.gpsStatus => GeofencedVisitsView(
          key: ValueKey('map-tracking-${widget.group.id}-${_section.name}'),
          group: widget.group,
          todayOnly: true,
          showVisits: false,
        ),
    };
  }

  Future<void> _reloadManualRoutes() async {
    if (_routesLoading) return;
    final groupId = widget.group.id;
    setState(() => _routesLoading = true);
    try {
      final routes = await _mapsApi.listManualRoutes(groupId);
      if (!mounted || widget.group.id != groupId) return;
      setState(() {
        _manualRoutes = routes;
        _routesLoaded = true;
      });
    } catch (error) {
      if (mounted && widget.group.id == groupId) {
        setState(() => _routesLoaded = true);
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudieron cargar las rutas. Inténtalo de nuevo.',
          enFallback: 'The routes could not be loaded. Please try again.',
        ));
      }
    } finally {
      if (mounted && widget.group.id == groupId) {
        setState(() => _routesLoading = false);
      }
    }
  }

  Future<void> _editManualRoute([ManualRoute? route]) async {
    final groupId = widget.group.id;
    final locatedClients = _clients
        .where((client) => _locationFor(client.id) != null)
        .toList(growable: false);
    if (locatedClients.length < 2) {
      _showMessage(_isSpanish
          ? 'Configura la ubicación de al menos dos clientes.'
          : 'Set locations for at least two clients first.');
      return;
    }
    final name = TextEditingController(text: route?.name ?? '');
    final selected = <String>{
      ...?route?.stops.map((stop) => stop.clientId),
    };
    final saved = await showHexoraDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(route == null
              ? (_isSpanish ? 'Crear ruta' : 'Create route')
              : (_isSpanish ? 'Editar ruta' : 'Edit route')),
          content: SizedBox(
            width: 520,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: name,
                  maxLength: 100,
                  onChanged: (_) => setDialogState(() {}),
                  decoration: InputDecoration(
                    labelText: _isSpanish ? 'Nombre de la ruta' : 'Route name',
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  height: 320,
                  child: ListView(
                    shrinkWrap: true,
                    children: [
                      for (final client in locatedClients)
                        CheckboxListTile(
                          value: selected.contains(client.id),
                          title: Text(client.name),
                          dense: true,
                          controlAffinity: ListTileControlAffinity.leading,
                          onChanged: (checked) => setDialogState(() {
                            if (checked == true && selected.length < 25) {
                              selected.add(client.id);
                            } else if (checked != true) {
                              selected.remove(client.id);
                            }
                          }),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
            ),
            FilledButton(
              onPressed: name.text.trim().isEmpty || selected.length < 2
                  ? null
                  : () => Navigator.pop(dialogContext, true),
              child: Text(_isSpanish ? 'Guardar' : 'Save'),
            ),
          ],
        ),
      ),
    );
    if (saved != true || !mounted || widget.group.id != groupId) {
      name.dispose();
      return;
    }
    try {
      await _mapsApi.saveManualRoute(
        groupId: groupId,
        routeId: route?.id,
        name: name.text,
        clientIds: selected.toList(growable: false),
      );
      if (mounted && widget.group.id == groupId) {
        await _reloadManualRoutes();
      }
    } catch (error) {
      if (mounted) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo guardar la ruta. Inténtalo de nuevo.',
          enFallback: 'The route could not be saved. Please try again.',
        ));
      }
    } finally {
      name.dispose();
    }
  }

  Future<void> _deleteManualRoute(ManualRoute route) async {
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isSpanish ? 'Eliminar ruta' : 'Delete route'),
        content: Text(_isSpanish
            ? '¿Quieres eliminar "${route.name}"?'
            : 'Delete "${route.name}"?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(_isSpanish ? 'Eliminar' : 'Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    final groupId = widget.group.id;
    try {
      await _mapsApi.deleteManualRoute(groupId, route.id);
      if (!mounted || widget.group.id != groupId) return;
      setState(() => _manualRoutes = _manualRoutes
          .where((candidate) => candidate.id != route.id)
          .toList(growable: false));
    } catch (error) {
      if (mounted) {
        _showMessage(_messageFromError(
          error,
          esFallback: 'No se pudo eliminar la ruta. Inténtalo de nuevo.',
          enFallback: 'The route could not be deleted. Please try again.',
        ));
      }
    }
  }

  Future<void> _openRouteDirections(ManualRoute route) async {
    if (route.stops.length < 2) return;
    String point(ManualRouteStop stop) => '${stop.latitude},${stop.longitude}';
    final waypoints = route.stops.length <= 2
        ? null
        : route.stops.sublist(1, route.stops.length - 1).map(point).join('|');
    final uri = Uri.https('www.google.com', '/maps/dir/', {
      'api': '1',
      'origin': point(route.stops.first),
      'destination': point(route.stops.last),
      if (waypoints != null) 'waypoints': waypoints,
      'travelmode': 'driving',
    });
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) &&
        mounted) {
      _showMessage(_isSpanish
          ? 'No se pudo abrir la ruta.'
          : 'The route could not be opened.');
    }
  }

  Widget _buildManualRoutesSection() {
    final cs = Theme.of(context).colorScheme;
    final premiumOptimization = widget.group.features?.premiumRoutes == true;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _isSpanish ? 'Rutas guardadas' : 'Saved routes',
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  Text(
                    _isSpanish
                        ? 'Organiza clientes y abre el recorrido en Google Maps.'
                        : 'Organize clients and open the journey in Google Maps.',
                    style: TextStyle(color: cs.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            if (widget.canEdit)
              FilledButton.icon(
                onPressed: () => _editManualRoute(),
                icon: const Icon(Icons.add_rounded),
                label: Text(_isSpanish ? 'Crear ruta' : 'Create route'),
              ),
          ],
        ),
        const SizedBox(height: 12),
        Card(
          elevation: 0,
          color: cs.primaryContainer.withValues(alpha: .32),
          child: ListTile(
            leading: const Icon(Icons.auto_awesome_outlined),
            title: Text(_isSpanish
                ? 'Optimización inteligente de rutas'
                : 'Smart route optimization'),
            subtitle: Text(premiumOptimization
                ? (_isSpanish
                    ? 'Premium activo para este negocio.'
                    : 'Premium is active for this business.')
                : (_isSpanish
                    ? 'Función Premium para ordenar las paradas automáticamente.'
                    : 'A Premium feature that automatically orders stops.')),
            trailing: premiumOptimization
                ? Icon(Icons.verified_rounded, color: cs.primary)
                : TextButton(
                    onPressed: () => PremiumRequiredHandler.handleUserAction(
                      context,
                      'routeOptimization',
                      widget.group.id,
                      event: 'maps-route-optimization-click',
                    ),
                    child: Text(_isSpanish ? 'Solicitar' : 'Request'),
                  ),
          ),
        ),
        const SizedBox(height: 12),
        if (_routesLoading || !_routesLoaded)
          const Center(child: CircularProgressIndicator())
        else if (_manualRoutes.isEmpty)
          _buildUnavailableSection(
            icon: Icons.route_outlined,
            title: _isSpanish ? 'Sin rutas guardadas' : 'No saved routes',
            message: _isSpanish
                ? 'Crea una ruta con entre 2 y 25 ubicaciones de clientes.'
                : 'Create a route with between 2 and 25 client locations.',
          )
        else
          for (final route in _manualRoutes)
            Card(
              elevation: 0,
              margin: const EdgeInsets.only(bottom: 10),
              child: ExpansionTile(
                leading: const Icon(Icons.alt_route_rounded),
                title: Text(route.name,
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(_isSpanish
                    ? '${route.stops.length} paradas'
                    : '${route.stops.length} stops'),
                trailing: PopupMenuButton<String>(
                  onSelected: (action) {
                    if (action == 'directions') _openRouteDirections(route);
                    if (action == 'edit') _editManualRoute(route);
                    if (action == 'delete') _deleteManualRoute(route);
                  },
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      value: 'directions',
                      child: Text(_isSpanish ? 'Cómo llegar' : 'Directions'),
                    ),
                    if (widget.canEdit) ...[
                      PopupMenuItem(
                        value: 'edit',
                        child: Text(_isSpanish ? 'Editar' : 'Edit'),
                      ),
                      PopupMenuItem(
                        value: 'delete',
                        child: Text(_isSpanish ? 'Eliminar' : 'Delete'),
                      ),
                    ],
                  ],
                ),
                children: [
                  for (final (index, stop) in route.stops.indexed)
                    ListTile(
                      dense: true,
                      leading: CircleAvatar(
                        radius: 13,
                        child: Text('${index + 1}'),
                      ),
                      title: Text(stop.clientName),
                      subtitle: stop.label == null ? null : Text(stop.label!),
                    ),
                  Align(
                    alignment: Alignment.centerRight,
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: OutlinedButton.icon(
                        onPressed: () => _openRouteDirections(route),
                        icon: const Icon(Icons.directions_outlined),
                        label: Text(
                            _isSpanish ? 'Abrir recorrido' : 'Open directions'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
      ],
    );
  }

  Widget _buildUnavailableSection({
    required IconData icon,
    required String title,
    required String message,
  }) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 520),
        child: Container(
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: cs.surface,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 42, color: cs.primary),
              const SizedBox(height: 12),
              Text(
                title,
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                message,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildActions({required bool canManageLocations}) {
    final cs = Theme.of(context).colorScheme;
    final secondaryStyle = IconButton.styleFrom(
      minimumSize: const Size(40, 40),
      maximumSize: const Size(40, 40),
      backgroundColor: cs.primary.withValues(alpha: 0.06),
      foregroundColor: cs.onSurfaceVariant,
      disabledBackgroundColor: cs.surfaceContainerLow,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    );
    return SizedBox(
      height: 44,
      child: Row(
        children: [
          if (canManageLocations) ...[
            Expanded(
              child: HexoraButton(
                onPressed: _chooseClient,
                icon: Icons.add_location_alt_outlined,
                label: _isSpanish ? 'Ubicar cliente' : 'Set client location',
                size: HexoraButtonSize.large,
              ),
            ),
            const SizedBox(width: 8),
          ],
          IconButton.filledTonal(
            style: secondaryStyle,
            tooltip: _isSpanish ? 'Actualizar mapa' : 'Refresh map',
            onPressed: _load,
            icon: const Icon(Icons.refresh_rounded),
          ),
          const SizedBox(width: 8),
          IconButton.filledTonal(
            style: secondaryStyle,
            tooltip: _isSpanish
                ? 'Centrar en mi ubicación'
                : 'Center on my location',
            onPressed:
                _locating ? null : () => _loadUserLocation(showErrors: true),
            icon: _locating
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Icon(
                    Icons.my_location_rounded,
                    color: _userLocation == null ? null : cs.primary,
                  ),
          ),
        ],
      ),
    );
  }

  Widget _buildResponsiveBody(
    AzureMapsToken token, {
    required bool canManageLocations,
    required bool showSidePanel,
  }) {
    return LayoutBuilder(builder: (context, constraints) {
      final desktop = constraints.maxWidth >= 900;
      final map = Stack(children: [
        Positioned.fill(child: _buildMap(token)),
        if (desktop)
          Positioned(
            top: _editing ? 66 : 12,
            left: 12,
            child: _mapSurface(
              color: Theme.of(context).colorScheme.surface,
              borderRadius: BorderRadius.circular(HexoraDimensions.radius),
              child: Padding(
                padding: const EdgeInsets.all(6),
                child: SizedBox(
                  width: (canManageLocations ? 350.0 : 150.0)
                      .clamp(0.0, constraints.maxWidth - 24),
                  child: Row(children: [
                    Expanded(
                        child: _buildActions(
                            canManageLocations: canManageLocations)),
                    if (showSidePanel)
                      IconButton(
                        style: IconButton.styleFrom(
                          minimumSize: const Size(40, 40),
                          foregroundColor:
                              Theme.of(context).colorScheme.primary,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                        tooltip: _clientPanelCollapsed
                            ? (_isSpanish ? 'Mostrar clientes' : 'Show clients')
                            : (_isSpanish
                                ? 'Ocultar clientes'
                                : 'Hide clients'),
                        icon: Icon(_clientPanelCollapsed
                            ? Icons.people_outline
                            : Icons.close_rounded),
                        onPressed: () => setState(() =>
                            _clientPanelCollapsed = !_clientPanelCollapsed),
                      ),
                  ]),
                ),
              ),
            ),
          )
        else
          Positioned(
            top: 12,
            right: 12,
            child: _buildMobileMapActions(
              canManageLocations: canManageLocations,
              showSidePanel: showSidePanel,
            ),
          ),
      ]);
      if (!showSidePanel) return map;
      Widget panel([ScrollController? listScrollController]) => Theme(
            data: Theme.of(context).brightness == Brightness.dark
                ? navigationTheme(Theme.of(context))
                : Theme.of(context),
            child: Builder(
              builder: (context) => _buildSidePanel(
                canManageLocations: canManageLocations,
                panelContext: context,
                listScrollController: listScrollController,
              ),
            ),
          );
      if (desktop) {
        final drawerWidth = constraints.maxWidth.clamp(340.0, 400.0).toDouble();
        return CallbackShortcuts(
          bindings: {
            const SingleActivator(LogicalKeyboardKey.escape): () {
              if (!_clientPanelCollapsed) {
                setState(() => _clientPanelCollapsed = true);
              }
            },
          },
          child: Focus(
            autofocus: true,
            child: Stack(
              children: [
                Positioned.fill(child: map),
                Positioned(
                  top: 12,
                  right: 12,
                  bottom: 12,
                  width: drawerWidth,
                  child: IgnorePointer(
                    ignoring: _clientPanelCollapsed,
                    child: AnimatedSlide(
                      duration: const Duration(milliseconds: 200),
                      curve: Curves.easeOutCubic,
                      offset: _clientPanelCollapsed
                          ? const Offset(1.08, 0)
                          : Offset.zero,
                      child: AnimatedOpacity(
                        duration: const Duration(milliseconds: 180),
                        curve: Curves.easeOutCubic,
                        opacity: _clientPanelCollapsed ? 0 : 1,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(14),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x2A0B1B35),
                                blurRadius: 20,
                                offset: Offset(0, 8),
                              ),
                            ],
                          ),
                          child: PointerInterceptor(
                            // The map is an iframe on web; Flutter hit testing
                            // alone cannot protect this floating client panel.
                            intercepting: !_clientPanelCollapsed,
                            child: panel(),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      }
      return Stack(children: [
        Positioned.fill(child: map),
        if (!_clientPanelCollapsed)
          DraggableScrollableSheet(
            initialChildSize: .38,
            minChildSize: .18,
            maxChildSize: .85,
            builder: (context, scrollController) => _mapSurface(
              color: Theme.of(context).colorScheme.surface,
              borderRadius:
                  const BorderRadius.vertical(top: Radius.circular(12)),
              child: Column(
                children: [
                  Center(
                    child: Container(
                      margin: const EdgeInsets.only(top: 8, bottom: 4),
                      width: 34,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.outlineVariant,
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                  Expanded(child: panel(scrollController)),
                ],
              ),
            ),
          ),
      ]);
    });
  }

  Widget _mapSurface(
          {required Color color,
          BorderRadius? borderRadius,
          required Widget child}) =>
      PointerInterceptor(
          child:
              Material(color: color, borderRadius: borderRadius, child: child));

  Widget _buildMobileMapActions({
    required bool canManageLocations,
    required bool showSidePanel,
  }) {
    final cs = Theme.of(context).colorScheme;
    Widget button({
      required String tooltip,
      required IconData icon,
      required VoidCallback? onPressed,
      bool primary = false,
    }) {
      return SizedBox.square(
        dimension: 42,
        child: IconButton(
          tooltip: tooltip,
          onPressed: onPressed,
          style: IconButton.styleFrom(
            backgroundColor: primary ? cs.primary : cs.surface,
            foregroundColor: primary ? cs.onPrimary : cs.onSurface,
            elevation: 3,
            shadowColor: Colors.black26,
          ),
          icon: Icon(icon, size: 20),
        ),
      );
    }

    return Material(
      color: Colors.transparent,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          button(
            tooltip: _isSpanish ? 'Actualizar mapa' : 'Refresh map',
            icon: Icons.refresh_rounded,
            onPressed: _load,
          ),
          const SizedBox(height: 6),
          button(
            tooltip: _isSpanish ? 'Mi ubicación' : 'My location',
            icon: _locating ? Icons.hourglass_top_rounded : Icons.my_location,
            onPressed:
                _locating ? null : () => _loadUserLocation(showErrors: true),
          ),
          if (canManageLocations) ...[
            const SizedBox(height: 6),
            button(
              tooltip: _isSpanish ? 'Ubicar cliente' : 'Set client location',
              icon: Icons.add_location_alt_outlined,
              onPressed: _chooseClient,
              primary: true,
            ),
          ],
          if (showSidePanel) ...[
            const SizedBox(height: 6),
            button(
              // Keep the stable "Clientes" label used by the desktop panel
              // and existing accessibility shortcuts.
              tooltip: _isSpanish ? 'Clientes' : 'Clients',
              icon: _clientPanelCollapsed
                  ? Icons.people_outline
                  : Icons.keyboard_arrow_down_rounded,
              onPressed: () => setState(
                () => _clientPanelCollapsed = !_clientPanelCollapsed,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMap(AzureMapsToken token) {
    final cs = Theme.of(context).colorScheme;
    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Stack(
          children: [
            Positioned.fill(
              child: AzureMapsView(
                key: ValueKey('azure-map-$_mapGeneration'),
                clientId: token.clientId,
                darkMode: Theme.of(context).brightness == Brightness.dark,
                accessToken: token.accessToken,
                language: _isSpanish ? 'es-ES' : 'en-GB',
                pins: _pins,
                selectedPinId: _editing ? null : _selectedClient?.id,
                selection: _selection,
                userLocation: _userLocation,
                cameraTarget: _cameraTarget,
                onSelectionChanged: _onSelectionChanged,
                onPinTapped: (id) {
                  _clientFilter.clear();
                  _locationFilter = 'all';
                  _selectClient(id);
                },
                onReady: _handleMapReady,
                onError: _handleMapError,
              ),
            ),
            if (!_mapReady && _mapError == null)
              Positioned.fill(
                child: _mapSurface(
                  color: cs.surfaceContainerLow,
                  child: const Center(child: CircularProgressIndicator()),
                ),
              ),
            if (_mapError != null)
              Positioned.fill(
                child: _mapSurface(
                  color: cs.surfaceContainerLow,
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 440),
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.map_outlined,
                              size: 46,
                              color: cs.error,
                            ),
                            const SizedBox(height: 12),
                            Text(
                              _mapError!,
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 14),
                            HexoraButton(
                              onPressed: _load,
                              icon: Icons.refresh_rounded,
                              label: _isSpanish ? 'Reintentar' : 'Retry',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            if (_editing)
              Positioned(
                left: 12,
                top: 12,
                right: 86,
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    decoration: BoxDecoration(
                      color: cs.surface.withValues(alpha: 0.94),
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: const [
                        BoxShadow(color: Color(0x22000000), blurRadius: 10),
                      ],
                    ),
                    child: Text(
                      _isSpanish
                          ? 'Haz clic en el mapa o arrastra el pin.'
                          : 'Click the map or drag the pin.',
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ),
            if (!_editing &&
                (_userLocation != null || _workerLocations.isNotEmpty))
              Positioned(
                left: 12,
                bottom: 12,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (_userLocation != null)
                      _buildLegendBadge(
                        cs: cs,
                        color: const Color(0xFF1677FF),
                        label: _isSpanish ? 'Tu ubicación' : 'Your location',
                      ),
                    if (_workerLocations.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      _buildLegendBadge(
                        cs: cs,
                        color: const Color(0xFF16A34A),
                        label: _isSpanish
                            ? 'Trabajadores (${_workerLocations.length})'
                            : 'Workers (${_workerLocations.length})',
                      ),
                    ],
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildLegendBadge({
    required ColorScheme cs,
    required Color color,
    required String label,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: cs.surface.withValues(alpha: 0.94),
        borderRadius: BorderRadius.circular(999),
        boxShadow: const [
          BoxShadow(color: Color(0x22000000), blurRadius: 8),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 10,
            height: 10,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 7),
          Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }

  Widget _buildSidePanel({
    required bool canManageLocations,
    BuildContext? panelContext,
    ScrollController? listScrollController,
  }) {
    final cs = Theme.of(panelContext ?? context).colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: Theme.of(panelContext ?? context).brightness == Brightness.light
            ? AppColors.workspaceCanvas
            : cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.55)),
      ),
      child: _editing
          ? _buildEditor()
          : _buildClientBrowser(
              canManageLocations: canManageLocations,
              panelContext: panelContext,
              listScrollController: listScrollController),
    );
  }

  Widget _buildClientBrowser({
    required bool canManageLocations,
    BuildContext? panelContext,
    ScrollController? listScrollController,
  }) {
    final context = panelContext ?? this.context;
    final cs = Theme.of(context).colorScheme;
    final selected =
        _filteredClients.any((client) => client.id == _selectedClient?.id)
            ? _selectedClient
            : null;
    final selectedLocation =
        selected == null ? null : _locationFor(selected.id);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 8, 4),
          child: Row(children: [
            Expanded(
                child: Text(
                    '${_isSpanish ? 'Clientes' : 'Clients'} · ${_clients.length}',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                        ))),
            DropdownButton<String>(
              value: _locationFilter,
              underline: const SizedBox.shrink(),
              items: [
                DropdownMenuItem(
                    value: 'all', child: Text(_isSpanish ? 'Todos' : 'All')),
                DropdownMenuItem(
                    value: 'located',
                    child:
                        Text(_isSpanish ? 'Con ubicación' : 'With location')),
                DropdownMenuItem(
                    value: 'missing',
                    child: Text(
                        _isSpanish ? 'Sin ubicación' : 'Without location')),
              ],
              onChanged: (value) =>
                  setState(() => _locationFilter = value ?? 'all'),
            ),
            IconButton(
              tooltip: _isSpanish ? 'Cerrar clientes' : 'Close clients',
              onPressed: () => setState(() => _clientPanelCollapsed = true),
              icon: const Icon(Icons.close_rounded, size: 20),
            ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
          child: TextField(
            controller: _clientFilter,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: _isSpanish ? 'Buscar cliente' : 'Search clients',
              prefixIcon:
                  Icon(Icons.search_rounded, color: cs.onSurfaceVariant),
              suffixIcon: _clientFilter.text.isEmpty
                  ? null
                  : IconButton(
                      onPressed: () {
                        _clientFilter.clear();
                        setState(() {});
                      },
                      icon: const Icon(Icons.close_rounded, size: 18),
                    ),
              isDense: true,
              filled: true,
              fillColor: cs.surfaceContainerHighest.withValues(alpha: 0.45),
              contentPadding: const EdgeInsets.symmetric(vertical: 8),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide.none,
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide.none,
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: BorderSide(color: cs.primary, width: 1.4),
              ),
            ),
          ),
        ),
        Expanded(
          child: _filteredClients.isEmpty &&
                  (selected == null || selectedLocation == null)
              ? Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.person_search_rounded,
                        size: 34,
                        color: cs.onSurfaceVariant.withValues(alpha: 0.6),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        _isSpanish ? 'No hay clientes.' : 'No clients found.',
                        style: TextStyle(color: cs.onSurfaceVariant),
                      ),
                    ],
                  ),
                )
              : ListView.builder(
                  controller: listScrollController ?? _clientListScroll,
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  itemCount: _filteredClients.length +
                      (selected != null && selectedLocation != null ? 1 : 0),
                  itemBuilder: (_, index) {
                    if (selected != null && selectedLocation != null) {
                      if (index == 0) {
                        return _SelectedClientCard(
                          client: selected,
                          location: selectedLocation,
                          isSpanish: _isSpanish,
                          canEdit: canManageLocations,
                          onEdit: () => _beginEditing(selected),
                          onRemove: () => _removeLocation(selected),
                          isRemoving: _removingLocation,
                        );
                      }
                      index -= 1;
                    }
                    final client = _filteredClients[index];
                    final location = _locationFor(client.id);
                    return _ClientLocationTile(
                      client: client,
                      location: location,
                      isSpanish: _isSpanish,
                      selected: _selectedClient?.id == client.id,
                      onTap: location == null
                          ? canManageLocations
                              ? () => _beginEditing(client)
                              : null
                          : () => _selectClient(client.id),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildEditor() {
    final cs = Theme.of(context).colorScheme;
    final client = _selectedClient!;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.location_on_rounded, color: cs.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _isSpanish ? 'Ubicar cliente' : 'Set client location',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    Text(
                      client.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: _isSpanish ? 'Cancelar' : 'Cancel',
                onPressed: _cancelEditing,
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _addressSearch,
            onSubmitted: (_) => _searchAddress(),
            decoration: InputDecoration(
              labelText: _isSpanish ? 'Buscar dirección' : 'Search address',
              hintText: _isSpanish
                  ? 'Calle, numero, ciudad...'
                  : 'Street, number, city...',
              prefixIcon: const Icon(Icons.search_rounded),
              suffixIcon: IconButton(
                tooltip: _isSpanish ? 'Buscar' : 'Search',
                onPressed: _searching ? null : _searchAddress,
                icon: _searching
                    ? const SizedBox.square(
                        dimension: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.arrow_forward_rounded),
              ),
            ),
          ),
          const SizedBox(height: 10),
          HexoraButton(
            onPressed: _locating ? null : _useCurrentLocation,
            icon: Icons.my_location_rounded,
            label: _isSpanish ? 'Usar mi ubicación actual' : 'Use my location',
            variant: HexoraButtonVariant.secondary,
            loading: _locating,
          ),
          if (_resolvedAddress?.isNotEmpty == true) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cs.primaryContainer.withValues(alpha: 0.45),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.place_outlined, size: 18, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(child: Text(_resolvedAddress!)),
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          TextField(
            controller: _labelController,
            decoration: InputDecoration(
              labelText: _isSpanish ? 'Etiqueta opcional' : 'Optional label',
              hintText: _isSpanish ? 'Entrada principal' : 'Main entrance',
              prefixIcon: const Icon(Icons.label_outline_rounded),
            ),
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: Text(
                  _isSpanish ? 'Radio de la geocerca' : 'Geofence radius',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
              Text('${_radius.round()} m'),
            ],
          ),
          Slider(
            value: _radius,
            min: 25,
            max: 500,
            divisions: 95,
            label: '${_radius.round()} m',
            onChanged: (value) {
              setState(() {
                _radius = value;
                final selection = _selection;
                if (selection != null) {
                  _selection = AzureMapSelection(
                    latitude: selection.latitude,
                    longitude: selection.longitude,
                    radiusMeters: value,
                  );
                }
              });
            },
          ),
          SwitchListTile.adaptive(
            contentPadding: EdgeInsets.zero,
            value: _enabled,
            onChanged: (value) => setState(() => _enabled = value),
            title: Text(_isSpanish ? 'Geocerca activa' : 'Geofence enabled'),
          ),
          ExpansionTile(
            expansionAnimationStyle: HexoraMotion.expansionStyle(context),
            tilePadding: EdgeInsets.zero,
            childrenPadding: EdgeInsets.zero,
            title: Text(
              _isSpanish ? 'Detalles avanzados' : 'Advanced details',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: SelectableText(
                  _selection == null
                      ? (_isSpanish ? 'Sin coordenadas' : 'No coordinates')
                      : '${_selection!.latitude.toStringAsFixed(6)}, '
                          '${_selection!.longitude.toStringAsFixed(6)}',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: cs.onSurfaceVariant,
                      ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          HexoraButton(
            onPressed: _saving ? null : _saveLocation,
            icon: Icons.check_rounded,
            label: _isSpanish ? 'Guardar ubicación' : 'Save location',
            loading: _saving,
          ),
        ],
      ),
    );
  }
}

class _SelectedClientCard extends StatelessWidget {
  const _SelectedClientCard({
    required this.client,
    required this.location,
    required this.isSpanish,
    required this.canEdit,
    required this.onEdit,
    required this.onRemove,
    required this.isRemoving,
  });

  final GroupClient client;
  final ClientServiceLocation location;
  final bool isSpanish;
  final bool canEdit;
  final VoidCallback onEdit;
  final VoidCallback onRemove;
  final bool isRemoving;

  Future<void> _openDirections(BuildContext context) async {
    final uri = Uri.https('www.google.com', '/maps/dir/', {
      'api': '1',
      'destination': '${location.latitude},${location.longitude}',
      'travelmode': 'driving',
    });
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(isSpanish
              ? 'No se pudo abrir la app de navegación.'
              : 'Could not open the navigation app.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.primary.withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: cs.primary,
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(
                  Icons.location_on_rounded,
                  color: cs.onPrimary,
                  size: 19,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      client.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      location.label ??
                          '${location.latitude.toStringAsFixed(5)}, '
                              '${location.longitude.toStringAsFixed(5)}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall
                          ?.copyWith(color: cs.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 6,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                decoration: BoxDecoration(
                  color: cs.surface,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: cs.outlineVariant),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.radar_rounded,
                        size: 14, color: cs.onSurfaceVariant),
                    const SizedBox(width: 5),
                    Text(
                      isSpanish
                          ? '${location.radiusMeters.round()} m radio'
                          : '${location.radiusMeters.round()} m radius',
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: cs.onSurfaceVariant,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
              if (canEdit)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      tooltip:
                          isSpanish ? 'Eliminar ubicación' : 'Remove location',
                      onPressed: isRemoving ? null : onRemove,
                      color: cs.error,
                      visualDensity: VisualDensity.compact,
                      icon: isRemoving
                          ? const SizedBox.square(
                              dimension: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.location_off_outlined, size: 19),
                    ),
                    HexoraButton(
                      onPressed: isRemoving ? null : onEdit,
                      icon: Icons.edit_location_alt_outlined,
                      label: isSpanish ? 'Editar' : 'Edit',
                      variant: HexoraButtonVariant.ghost,
                    ),
                  ],
                ),
            ],
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: HexoraButton(
              onPressed: () => _openDirections(context),
              icon: Icons.directions_rounded,
              label: isSpanish ? 'Cómo llegar' : 'Get directions',
              variant: HexoraButtonVariant.secondary,
            ),
          ),
        ],
      ),
    );
  }
}

class _LocationBadge extends StatelessWidget {
  const _LocationBadge({required this.hasLocation});

  final bool hasLocation;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    const locatedColor = Color(0xFF16A34A);
    final color = hasLocation ? locatedColor : cs.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.all(7),
      decoration: BoxDecoration(
        color: hasLocation
            ? locatedColor.withValues(alpha: 0.12)
            : cs.surfaceContainerHighest.withValues(alpha: 0.6),
        shape: BoxShape.circle,
        border: hasLocation ? null : Border.all(color: cs.outlineVariant),
      ),
      child: Icon(
        hasLocation
            ? Icons.location_on_rounded
            : Icons.add_location_alt_outlined,
        size: 16,
        color: color,
      ),
    );
  }
}

class _ClientLocationTile extends StatelessWidget {
  const _ClientLocationTile({
    required this.client,
    required this.location,
    required this.isSpanish,
    required this.selected,
    required this.onTap,
  });

  final GroupClient client;
  final ClientServiceLocation? location;
  final bool isSpanish;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final hasLocation = location != null;
    final name = client.name.trim();
    final initial = name.isEmpty ? '?' : name[0].toUpperCase();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      child: Material(
        color:
            selected ? cs.primary.withValues(alpha: 0.1) : Colors.transparent,
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 9),
            child: Row(
              children: [
                Container(
                  width: 3,
                  height: 34,
                  margin: const EdgeInsets.only(right: 8),
                  decoration: BoxDecoration(
                    color: selected ? cs.primary : Colors.transparent,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
                CircleAvatar(
                  radius: 15,
                  backgroundColor: cs.surfaceContainerHighest,
                  child: Text(
                    initial,
                    style: TextStyle(
                      color: cs.onSurfaceVariant,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        client.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodyMedium
                            ?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        hasLocation
                            ? (location!.label ??
                                '${location!.latitude.toStringAsFixed(5)}, '
                                    '${location!.longitude.toStringAsFixed(5)}')
                            : (isSpanish ? 'Sin ubicación' : 'No location'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall
                            ?.copyWith(color: cs.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                if (hasLocation)
                  const _LocationBadge(hasLocation: true)
                else
                  TextButton(
                    onPressed: onTap,
                    child: Text(isSpanish ? 'Ubicar' : 'Locate'),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ClientPickerDialog extends StatefulWidget {
  const _ClientPickerDialog({
    required this.clients,
    required this.configuredClientIds,
    required this.isSpanish,
  });

  final List<GroupClient> clients;
  final Set<String> configuredClientIds;
  final bool isSpanish;

  @override
  State<_ClientPickerDialog> createState() => _ClientPickerDialogState();
}

class _ClientPickerDialogState extends State<_ClientPickerDialog> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final visible = widget.clients
        .where((client) => client.name.toLowerCase().contains(_query))
        .toList(growable: false);
    return AlertDialog(
      title: Text(widget.isSpanish ? 'Seleccionar cliente' : 'Select client'),
      content: SizedBox(
        width: 480,
        height: 480,
        child: Column(
          children: [
            TextField(
              autofocus: true,
              onChanged: (value) =>
                  setState(() => _query = value.trim().toLowerCase()),
              decoration: InputDecoration(
                hintText:
                    widget.isSpanish ? 'Buscar cliente' : 'Search clients',
                prefixIcon: const Icon(Icons.search_rounded),
              ),
            ),
            const SizedBox(height: 10),
            Expanded(
              child: ListView.builder(
                itemCount: visible.length,
                itemBuilder: (_, index) {
                  final client = visible[index];
                  final configured =
                      widget.configuredClientIds.contains(client.id);
                  return ListTile(
                    leading: Icon(configured
                        ? Icons.location_on_rounded
                        : Icons.add_location_alt_outlined),
                    title: Text(client.name),
                    subtitle: Text(
                      configured
                          ? (widget.isSpanish
                              ? 'Ubicación configurada'
                              : 'Location configured')
                          : (widget.isSpanish
                              ? 'Sin ubicación'
                              : 'No location'),
                    ),
                    onTap: () => Navigator.pop(context, client),
                  );
                },
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(widget.isSpanish ? 'Cancelar' : 'Cancel'),
        ),
      ],
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 440),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.map_outlined,
              size: 48,
              color: Theme.of(context).colorScheme.error,
            ),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('Reintentar'),
            ),
          ],
        ),
      ),
    );
  }
}
