import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/receipts/recurring_receipts_api.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/utils/recurrence_time_utils.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/utils/recurring_invoices_helpers.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_create_wizard.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_detail_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_series_list_view.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:provider/provider.dart';

enum _RecurringReceiptsView { list, create, detail }

class RecurringReceiptsActions {
  final VoidCallback onRefresh;
  final VoidCallback onCreate;
  final bool canManage;

  const RecurringReceiptsActions({
    required this.onRefresh,
    required this.onCreate,
    required this.canManage,
  });
}

class RecurringReceiptsScreen extends StatefulWidget {
  final Group group;
  final bool embedded;
  final String? initialSeriesId;
  final VoidCallback? onSeriesOpened;
  final ValueChanged<RecurringReceiptsActions?>? onActionsReady;

  const RecurringReceiptsScreen({
    super.key,
    required this.group,
    this.embedded = false,
    this.initialSeriesId,
    this.onSeriesOpened,
    this.onActionsReady,
  });

  @override
  State<RecurringReceiptsScreen> createState() =>
      _RecurringReceiptsScreenState();
}

class _RecurringReceiptsScreenState extends State<RecurringReceiptsScreen> {
  final _api = RecurringReceiptsApi();
  final _clientsApi = ClientsApi();

  List<GroupClient> _clients = [];
  List<Map<String, dynamic>> _series = [];
  Map<String, dynamic>? _selectedSeries;

  _RecurringReceiptsView _view = _RecurringReceiptsView.list;
  bool _loading = true;
  String? _error;

  String _statusFilter = 'active';
  String? _clientFilter;
  bool _dueSoonOnly = false;
  String? _lastActionsKey;
  bool _openingCreate = false;

  @override
  void dispose() {
    widget.onActionsReady?.call(null);
    super.dispose();
  }

  void _emitActions(bool canManage) {
    if (widget.onActionsReady == null) return;
    final showParentActions = _view == _RecurringReceiptsView.list;
    final key = '${showParentActions ? 1 : 0}-${canManage ? 1 : 0}';
    if (_lastActionsKey == key) return;
    _lastActionsKey = key;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (!showParentActions) {
        widget.onActionsReady?.call(null);
        return;
      }
      widget.onActionsReady?.call(
        RecurringReceiptsActions(
          onRefresh: _refreshSeries,
          onCreate: _openCreate,
          canManage: canManage,
        ),
      );
    });
  }

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void didUpdateWidget(covariant RecurringReceiptsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id != widget.group.id) {
      setState(() {
        _clients = [];
        _series = [];
        _selectedSeries = null;
        _view = _RecurringReceiptsView.list;
        _clientFilter = null;
        _error = null;
        _lastActionsKey = null;
      });
      _loadAll();
      return;
    }
    final seriesId = widget.initialSeriesId?.trim() ?? '';
    if (seriesId.isEmpty || seriesId == oldWidget.initialSeriesId?.trim()) {
      return;
    }
    if (!_loading) _openSeriesById(seriesId);
  }

  Future<void> _loadAll() async {
    final requestedGroupId = widget.group.id;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _clientsApi.list(groupId: requestedGroupId, active: null),
        _api.list(groupId: requestedGroupId),
      ]);
      if (!mounted || widget.group.id != requestedGroupId) return;
      setState(() {
        _clients = results[0] as List<GroupClient>;
        _series = results[1] as List<Map<String, dynamic>>;
        _loading = false;
      });
      if (widget.initialSeriesId != null) {
        _openSeriesById(widget.initialSeriesId!.trim());
      }
    } catch (e) {
      if (!mounted || widget.group.id != requestedGroupId) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  void _openSeriesById(String id) {
    if (id.isEmpty) return;
    final match = _series.firstWhere(
      (s) => seriesId(s) == id,
      orElse: () => const <String, dynamic>{},
    );
    if (match.isNotEmpty) {
      setState(() {
        _selectedSeries = match;
        _view = _RecurringReceiptsView.detail;
      });
      widget.onSeriesOpened?.call();
    }
  }

  void _openSeries(Map<String, dynamic> series) {
    setState(() {
      _selectedSeries = series;
      _view = _RecurringReceiptsView.detail;
    });
  }

  /// Avoid replacing a tooltip-bearing desktop list while MouseTracker is
  /// processing the click that opened the wizard.
  void _openCreate() {
    if (_openingCreate || _view != _RecurringReceiptsView.list) return;
    _openingCreate = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() {
        _openingCreate = false;
        _view = _RecurringReceiptsView.create;
      });
    });
  }

  void _backToList() => setState(() {
        _view = _RecurringReceiptsView.list;
        _selectedSeries = null;
      });

  List<Map<String, dynamic>> _filteredSeries() {
    return _series.where((s) {
      if (_statusFilter != 'all') {
        final status = (s['status'] ?? '').toString().toLowerCase();
        if (status != _statusFilter) return false;
      }
      if (_clientFilter != null && _clientFilter!.isNotEmpty) {
        final rawClient =
            s['clientId'] ?? s['client']?['id'] ?? s['client']?['_id'];
        final clientId = rawClient is Map
            ? (rawClient[r'$oid'] ?? '').toString()
            : (rawClient ?? '').toString();
        if (clientId != _clientFilter) return false;
      }
      if (_dueSoonOnly) {
        final next = parseDate(s['nextRunAt']);
        if (next == null) return false;
        final now = DateTime.now();
        if (next.isAfter(now.add(const Duration(days: 7)))) return false;
      }
      return true;
    }).toList();
  }

  Future<void> _refreshSeries() async {
    final requestedGroupId = widget.group.id;
    try {
      final items = await _api.list(groupId: requestedGroupId);
      if (!mounted || widget.group.id != requestedGroupId) return;
      setState(() => _series = items);
      if (_view == _RecurringReceiptsView.detail && _selectedSeries != null) {
        final id = seriesId(_selectedSeries ?? const <String, dynamic>{});
        _openSeriesById(id);
      }
    } catch (_) {
      // keep current list on refresh failure
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final currentUserId = context.read<UserDomain?>()?.user?.id;
    final role =
        currentUserId == null ? null : widget.group.userRoles[currentUserId];
    final canManage = role == null ||
        role == 'owner' ||
        role == 'admin' ||
        role == 'co-admin';
    _emitActions(canManage);

    Widget body;
    if (_loading) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_error != null) {
      body = Center(child: Text(_error!, style: t.bodySmall));
    } else if (_view == _RecurringReceiptsView.create) {
      body = RecurringCreateWizard(
        group: widget.group,
        clients: _clients.where((client) => client.supportsReceipts).toList(),
        api: _api,
        enableTaxes: false,
        draftScope: 'receipt',
        onCancel: _backToList,
        onCreated: (series) {
          setState(() {
            _series = [series, ..._series];
            _selectedSeries = series;
            _view = _RecurringReceiptsView.detail;
          });
          final uiMessage = (series['uiMessage'] ?? series['message'] ?? '')
              .toString()
              .trim();
          final message = uiMessage.isNotEmpty
              ? uiMessage
              : 'Recurrencia de recibo creada correctamente.';
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(message)),
            );
          });
        },
      );
    } else if (_view == _RecurringReceiptsView.detail &&
        _selectedSeries != null) {
      body = RecurringDetailView(
        key:
            ValueKey('recurring-receipts-detail-${seriesId(_selectedSeries!)}'),
        api: _api,
        series: _selectedSeries!,
        group: widget.group,
        clients: _clients,
        canManage: canManage,
        enableTaxes: false,
        onBack: _backToList,
        onUpdated: _refreshSeries,
      );
    } else {
      body = RecurringSeriesListView(
        series: _filteredSeries(),
        totalSeriesCount: _series.length,
        clients: _clients,
        canManage: canManage,
        showHeader: !widget.embedded || !kIsWeb,
        statusFilter: _statusFilter,
        clientFilter: _clientFilter,
        dueSoonOnly: _dueSoonOnly,
        onStatusFilter: (v) => setState(() => _statusFilter = v),
        onClientFilter: (v) => setState(() => _clientFilter = v),
        onDueSoon: (v) => setState(() => _dueSoonOnly = v),
        onRefresh: _refreshSeries,
        onCreate: canManage ? _openCreate : () {},
        onOpenSeries: _openSeries,
        onPreviewSeries: (series) => previewSeries(context, series, _api),
        onPauseSeries: canManage
            ? (series) => _updateSeriesStatus(series, 'paused')
            : null,
        onResumeSeries: canManage
            ? (series) => _updateSeriesStatus(series, 'active')
            : null,
        onCancelSeries: canManage ? (series) => _cancelSeries(series) : null,
        api: _api,
        receiptsMode: true,
      );
    }

    if (widget.embedded) {
      return body;
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Recibos recurrentes'),
      ),
      body: body,
    );
  }

  Future<void> _updateSeriesStatus(
    Map<String, dynamic> series,
    String status,
  ) async {
    final id = (series['id'] ?? series['_id'] ?? '').toString();
    if (id.isEmpty) return;
    try {
      await _api.update(id, {'status': status});
      await _refreshSeries();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _cancelSeries(Map<String, dynamic> series) async {
    final id = (series['id'] ?? series['_id'] ?? '').toString();
    if (id.isEmpty) return;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(isEs ? 'Cancelar recurrencia' : 'Cancel recurrence'),
        content: Text(isEs
            ? 'Los recibos ya emitidos no cambiarán. Solo se detendrán las futuras emisiones.'
            : 'Already issued receipts will not change. Only future scheduled receipts will stop.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(isEs ? 'Volver' : 'Back'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.error,
              foregroundColor: Theme.of(context).colorScheme.onError,
            ),
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(isEs ? 'Cancelar recurrencia' : 'Cancel recurrence'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await _api.cancel(id);
      await _refreshSeries();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }
}
