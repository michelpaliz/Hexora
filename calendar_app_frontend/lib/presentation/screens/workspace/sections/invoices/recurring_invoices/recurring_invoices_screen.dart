import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/invoicing/recurring_invoices_api.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/utils/recurrence_time_utils.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/utils/recurring_invoices_helpers.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_create_wizard.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_detail_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_series_list_view.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:provider/provider.dart';

enum _RecurringView { list, create, detail }

class RecurringInvoicesActions {
  final VoidCallback onRefresh;
  final VoidCallback onCreate;
  final bool canManage;

  const RecurringInvoicesActions({
    required this.onRefresh,
    required this.onCreate,
    required this.canManage,
  });
}

class RecurringInvoicesScreen extends StatefulWidget {
  final Group group;
  final bool embedded;
  final String? initialSeriesId;
  final VoidCallback? onSeriesOpened;
  final ValueChanged<RecurringInvoicesActions?>? onActionsReady;

  const RecurringInvoicesScreen({
    super.key,
    required this.group,
    this.embedded = false,
    this.initialSeriesId,
    this.onSeriesOpened,
    this.onActionsReady,
  });

  @override
  State<RecurringInvoicesScreen> createState() =>
      _RecurringInvoicesScreenState();
}

class _RecurringInvoicesScreenState extends State<RecurringInvoicesScreen> {
  final _api = RecurringInvoicesApi();
  final _clientsApi = ClientsApi();

  List<GroupClient> _clients = [];
  List<Map<String, dynamic>> _series = [];
  Map<String, dynamic>? _selectedSeries;

  _RecurringView _view = _RecurringView.list;
  bool _loading = true;
  bool _refreshingSeries = false;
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
    final showParentActions = _view == _RecurringView.list;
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
        RecurringInvoicesActions(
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
  void didUpdateWidget(covariant RecurringInvoicesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id != widget.group.id) {
      setState(() {
        _clients = [];
        _series = [];
        _selectedSeries = null;
        _view = _RecurringView.list;
        _clientFilter = null;
        _refreshingSeries = false;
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
        _view = _RecurringView.detail;
      });
      widget.onSeriesOpened?.call();
    }
  }

  void _openSeries(Map<String, dynamic> series) {
    setState(() {
      _selectedSeries = series;
      _view = _RecurringView.detail;
    });
  }

  /// Avoid replacing a tooltip-bearing desktop list while MouseTracker is
  /// processing the click that opened the wizard.
  void _openCreate() {
    if (_openingCreate || _view != _RecurringView.list) return;
    _openingCreate = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      setState(() {
        _openingCreate = false;
        _view = _RecurringView.create;
      });
    });
  }

  void _backToList() {
    setState(() {
      _view = _RecurringView.list;
      _selectedSeries = null;
    });
    _refreshSeries();
  }

  List<Map<String, dynamic>> _filteredSeries() {
    return _series.where((s) {
      if (_statusFilter != 'all') {
        final status = (s['status'] ?? '').toString().toLowerCase();
        if (_statusFilter == 'inactive') {
          if (status == 'active') return false;
        } else if (status != _statusFilter) {
          return false;
        }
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
    if (_refreshingSeries) return;
    final requestedGroupId = widget.group.id;
    setState(() => _refreshingSeries = true);
    try {
      final items = await _api.list(groupId: requestedGroupId);
      if (!mounted || widget.group.id != requestedGroupId) return;
      setState(() => _series = items);
      if (_view == _RecurringView.detail && _selectedSeries != null) {
        final id = seriesId(_selectedSeries ?? const <String, dynamic>{});
        _openSeriesById(id);
      }
    } catch (_) {
      // ignore; list stays
    } finally {
      if (mounted && widget.group.id == requestedGroupId) {
        setState(() => _refreshingSeries = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final l = AppLocalizations.of(context)!;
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
    } else if (_view == _RecurringView.create) {
      body = RecurringCreateWizard(
        group: widget.group,
        clients: _clients.where((client) => client.supportsInvoices).toList(),
        api: _api,
        onCancel: _backToList,
        onCreated: (series) {
          setState(() {
            _series = [series, ..._series];
            _selectedSeries = series;
            _view = _RecurringView.detail;
          });
        },
      );
    } else if (_view == _RecurringView.detail && _selectedSeries != null) {
      body = RecurringDetailView(
        key: ValueKey('recurring-detail-${seriesId(_selectedSeries!)}'),
        api: _api,
        series: _selectedSeries!,
        group: widget.group,
        clients: _clients,
        canManage: canManage,
        onBack: _backToList,
        onUpdated: _refreshSeries,
      );
    } else {
      body = RecurringSeriesListView(
        series: _filteredSeries(),
        totalSeriesCount: _series.length,
        clients: _clients,
        canManage: canManage,
        api: _api,
        // Web embeds this view in a FolderPanel and exposes actions through
        // [onActionsReady]. Other platforms need the local toolbar because
        // there is no parent FolderPanel action area.
        showHeader: !widget.embedded || !kIsWeb,
        statusFilter: _statusFilter,
        clientFilter: _clientFilter,
        dueSoonOnly: _dueSoonOnly,
        onStatusFilter: (v) => setState(() => _statusFilter = v),
        onClientFilter: (v) => setState(() => _clientFilter = v),
        onDueSoon: (v) => setState(() => _dueSoonOnly = v),
        onRefresh: _refreshSeries,
        refreshing: _refreshingSeries,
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
      );
    }

    if (widget.embedded) {
      return body;
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(l.recurringInvoicesTitle),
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
    final l = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(l.localeName.startsWith('es')
            ? 'Cancelar recurrencia'
            : 'Cancel recurrence'),
        content: Text(l.localeName.startsWith('es')
            ? 'Las facturas ya emitidas no cambiarán. Solo se detendrán las futuras emisiones.'
            : 'Already issued invoices will not change. Only future scheduled invoices will stop.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.localeName.startsWith('es')
                ? 'Cancelar recurrencia'
                : 'Cancel recurrence'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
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
