import 'package:hexora/presentation/shared/widgets/hexora_section_tabs.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/service_catalog/service.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/service_catalog/service_api_client.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'package:hexora/l10n/app_localizations.dart';

import 'sheets/add_client_sheet/add_client_sheet.dart';
import 'sheets/add_service_sheet.dart';
import 'tabs/clients/clients_tab.dart';
import 'tabs/services/services_tab.dart';

class ServicesClientsScreen extends StatefulWidget {
  final Group group;
  const ServicesClientsScreen({super.key, required this.group});

  @override
  State<ServicesClientsScreen> createState() => _ServicesClientsScreenState();
}

class _ServicesClientsScreenState extends State<ServicesClientsScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tab;

  final _clientsApi = ClientsApi();
  final _servicesApi = ServiceApi();

  List<GroupClient> _clients = [];
  List<Service> _services = [];
  bool _loadingClients = true, _loadingServices = true;
  String? _errClients, _errServices;
  bool _showInactiveClients = false;
  String? _propertyTypeFilter;
  String? _customerTypeFilter;
  bool _missingCurrentMonthInvoiceOnly = false;
  int _clientsLoadRevision = 0;
  int _servicesLoadRevision = 0;

  @override
  void initState() {
    super.initState();
    _tab = TabController(length: 2, vsync: this);
    _loadClients();
    _loadServices();
  }

  @override
  void didUpdateWidget(covariant ServicesClientsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id) return;
    _clientsLoadRevision++;
    _servicesLoadRevision++;
    _clients = [];
    _services = [];
    _loadingClients = true;
    _loadingServices = true;
    _errClients = null;
    _errServices = null;
    _showInactiveClients = false;
    _propertyTypeFilter = null;
    _customerTypeFilter = null;
    _missingCurrentMonthInvoiceOnly = false;
    _loadClients();
    _loadServices();
  }

  @override
  void dispose() {
    _tab.dispose();
    super.dispose();
  }

  Future<void> _loadClients() async {
    final groupId = widget.group.id;
    final revision = ++_clientsLoadRevision;
    setState(() {
      _loadingClients = true;
      _errClients = null;
    });
    try {
      final data = await _clientsApi.list(
        groupId: groupId,
        active: null,
        includeCurrentMonthInvoiceFlag: true,
      );
      if (!mounted ||
          revision != _clientsLoadRevision ||
          widget.group.id != groupId) return;
      setState(() => _clients = data);
    } catch (e) {
      if (!mounted ||
          revision != _clientsLoadRevision ||
          widget.group.id != groupId) return;
      setState(() => _errClients = e.toString());
    } finally {
      if (mounted &&
          revision == _clientsLoadRevision &&
          widget.group.id == groupId) {
        setState(() => _loadingClients = false);
      }
    }
  }

  Future<void> _loadServices() async {
    final groupId = widget.group.id;
    final revision = ++_servicesLoadRevision;
    setState(() {
      _loadingServices = true;
      _errServices = null;
    });
    try {
      final data = await _servicesApi.list(groupId: groupId);
      if (!mounted ||
          revision != _servicesLoadRevision ||
          widget.group.id != groupId) return;
      setState(() => _services = data);
    } catch (e) {
      if (!mounted ||
          revision != _servicesLoadRevision ||
          widget.group.id != groupId) return;
      setState(() => _errServices = e.toString());
    } finally {
      if (mounted &&
          revision == _servicesLoadRevision &&
          widget.group.id == groupId) {
        setState(() => _loadingServices = false);
      }
    }
  }

  // ---------- Create flows ----------
  Future<void> _openAddClientSheet() async {
    final created = await showClientEditor(
      context: context,
      groupId: widget.group.id,
      api: _clientsApi,
      existingClients: _clients,
      onOpenExisting: (client) {
        Navigator.of(context, rootNavigator: true).pop();
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _openEditClientSheet(client);
        });
      },
    );
    if (created != null && mounted) {
      setState(() => _clients.insert(0, created));
      final l = AppLocalizations.of(context)!;
      final t = AppTypography.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(l.clientCreatedWithName(created.name),
                style: t.bodySmall)),
      );
    }
  }

  Future<void> _openAddServiceSheet() async {
    final created = await showServiceEditor(
      context: context,
      groupId: widget.group.id,
      api: _servicesApi,
    );
    if (created != null && mounted) {
      setState(() => _services.insert(0, created));
      final l = AppLocalizations.of(context)!;
      final t = AppTypography.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(l.serviceCreatedWithName(created.name),
                style: t.bodySmall)),
      );
    }
  }

  // ---------- Edit flows ----------
  Future<void> _openEditClientSheet(GroupClient c) async {
    final updated = await showClientEditor(
      context: context,
      groupId: widget.group.id,
      api: _clientsApi,
      client: c,
      existingClients: _clients,
    );

    if (updated != null && mounted) {
      setState(() {
        final i = _clients.indexWhere((x) => x.id == updated.id);
        if (i != -1) _clients[i] = updated;
      });
      final l = AppLocalizations.of(context)!;
      final t = AppTypography.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(l.clientUpdatedWithName(updated.name),
                style: t.bodySmall)),
      );
    }
  }

  Future<void> _openEditServiceSheet(Service s) async {
    final updated = await showServiceEditor(
      context: context,
      groupId: widget.group.id,
      api: _servicesApi,
      service: s,
    );

    if (updated != null && mounted) {
      setState(() {
        final i = _services.indexWhere((x) => x.id == updated.id);
        if (i != -1) _services[i] = updated;
      });
      final l = AppLocalizations.of(context)!;
      final t = AppTypography.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content: Text(l.serviceUpdatedWithName(updated.name),
                style: t.bodySmall)),
      );
    }
  }

  Future<void> _confirmDeleteClient(GroupClient client) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.remove),
        content: Text(l.removeClientConfirm(client.name)),
        actions: [
          HexoraButton(
            onPressed: () => Navigator.of(context).pop(false),
            label: l.cancel,
            variant: HexoraButtonVariant.ghost,
          ),
          HexoraButton(
            onPressed: () => Navigator.of(context).pop(true),
            label: l.remove,
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      final deleted = await _clientsApi.delete(client.id);
      if (!mounted) return;
      if (deleted) {
        setState(() => _clients.removeWhere((c) => c.id == client.id));
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.clientRemovedSnack(client.name))),
        );
      } else {
        final updated = await _clientsApi.setActive(client.id, false);
        if (!mounted) return;
        setState(() {
          final i = _clients.indexWhere((c) => c.id == updated.id);
          if (i != -1) _clients[i] = updated;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.clientDeactivatedSnack(client.name))),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.removeFailedWithReason(e.toString()))),
      );
    }
  }

  Future<void> _confirmDeleteService(Service service) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.remove),
        content: Text(l.removeServiceConfirm(service.name)),
        actions: [
          HexoraButton(
            onPressed: () => Navigator.of(context).pop(false),
            label: l.cancel,
            variant: HexoraButtonVariant.ghost,
          ),
          HexoraButton(
            onPressed: () => Navigator.of(context).pop(true),
            label: l.remove,
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      final deleted = await _servicesApi.delete(service.id);
      if (!mounted) return;
      if (deleted) {
        setState(() => _services.removeWhere((s) => s.id == service.id));
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.serviceRemovedSnack(service.name))),
        );
      } else {
        final updated = await _servicesApi.setActive(service.id, false);
        if (!mounted) return;
        setState(() {
          final i = _services.indexWhere((s) => s.id == updated.id);
          if (i != -1) _services[i] = updated;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.serviceDeactivatedSnack(service.name))),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.removeFailedWithReason(e.toString()))),
      );
    }
  }

  Widget _buildMobileLayout(BuildContext context) {
    final l = AppLocalizations.of(context)!;

    final propertyTypeOptions = _clients
        .map((c) => (c.effectivePropertyType ?? '').trim())
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    final customerTypeOptions = _clients
        .map((c) => (c.effectiveCustomerType ?? '').trim())
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList()
      ..sort();

    final tabBar = HexoraSectionTabs(
      controller: _tab,
      tabs: [
        Tab(
          height: 44,
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.person_outline, size: 15),
            const SizedBox(width: 5),
            Flexible(
                child: Text('${l.tabClients} (${_clients.length})',
                    overflow: TextOverflow.ellipsis)),
          ]),
        ),
        Tab(
          height: 44,
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.design_services_outlined, size: 15),
            const SizedBox(width: 5),
            Flexible(
                child: Text('${l.tabServices} (${_services.length})',
                    overflow: TextOverflow.ellipsis)),
          ]),
        ),
      ],
    );

    return Scaffold(
      appBar: SectionAppBar(
        title: l.screenServicesClientsTitle,
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 2),
            child: tabBar,
          ),
          Expanded(
            child: TabBarView(
              controller: _tab,
              children: [
                ClientsTab(
                  items: _clients,
                  loading: _loadingClients,
                  error: _errClients,
                  onRefresh: _loadClients,
                  missingCurrentMonthInvoiceOnly:
                      _missingCurrentMonthInvoiceOnly,
                  onToggleMissingCurrentMonthInvoiceOnly: (value) => setState(
                    () => _missingCurrentMonthInvoiceOnly = value,
                  ),
                  showInlineCTA: false,
                  onAddTap: _openAddClientSheet,
                  showInactive: _showInactiveClients,
                  onToggleInactive: (v) =>
                      setState(() => _showInactiveClients = v),
                  propertyTypeFilter: _propertyTypeFilter,
                  propertyTypeOptions: propertyTypeOptions,
                  onPropertyTypeChanged: (v) =>
                      setState(() => _propertyTypeFilter = v),
                  customerTypeFilter: _customerTypeFilter,
                  customerTypeOptions: customerTypeOptions,
                  onCustomerTypeChanged: (v) =>
                      setState(() => _customerTypeFilter = v),
                  onDelete: _confirmDeleteClient,
                  onEdit: _openEditClientSheet,
                ),
                ServicesTab(
                  items: _services,
                  loading: _loadingServices,
                  error: _errServices,
                  onRefresh: _loadServices,
                  showInlineCTA: false,
                  onDelete: _confirmDeleteService,
                  onAddTap: _openAddServiceSheet,
                  onEdit: _openEditServiceSheet,
                ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: AnimatedBuilder(
          animation: _tab,
          builder: (_, __) => SizedBox(
            width: double.infinity,
            child: HexoraButton(
              icon: Icons.add,
              label: _tab.index == 0 ? l.addClient : l.addService,
              onPressed:
                  _tab.index == 0 ? _openAddClientSheet : _openAddServiceSheet,
              size: HexoraButtonSize.large,
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final isMobile = MediaQuery.sizeOf(context).width < 700;
    if (isMobile) return _buildMobileLayout(context);

    // Optional: show counts in tab labels for quick context
    final clientsTabLabel = '${l.tabClients} ${_clients.length}';
    final servicesTabLabel = '${l.tabServices} ${_services.length}';
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final propertyTypeOptions = _clients
        .map((c) => (c.effectivePropertyType ?? '').trim())
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList()
      ..sort();
    final customerTypeOptions = _clients
        .map((c) => (c.effectiveCustomerType ?? '').trim())
        .where((v) => v.isNotEmpty)
        .toSet()
        .toList()
      ..sort();

    return Scaffold(
      appBar: SectionAppBar(
        title: l.screenServicesClientsTitle,
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 1),
            child: Row(
              children: [
                Expanded(
                  child: HexoraSectionTabs(
                    controller: _tab,
                    compact: true,
                    tabs: [
                      Tab(text: clientsTabLabel),
                      Tab(text: servicesTabLabel),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                AnimatedBuilder(
                  animation: _tab,
                  builder: (_, __) => HexoraButton(
                    icon: Icons.add_rounded,
                    label: isEs ? 'Añadir' : 'Add',
                    tooltip: _tab.index == 0 ? l.addClient : l.addService,
                    onPressed: _tab.index == 0
                        ? _openAddClientSheet
                        : _openAddServiceSheet,
                    size: HexoraButtonSize.standard,
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: TabBarView(
              controller: _tab,
              children: [
                ClientsTab(
                  items: _clients,
                  loading: _loadingClients,
                  error: _errClients,
                  onRefresh: _loadClients,
                  missingCurrentMonthInvoiceOnly:
                      _missingCurrentMonthInvoiceOnly,
                  onToggleMissingCurrentMonthInvoiceOnly: (value) => setState(
                    () => _missingCurrentMonthInvoiceOnly = value,
                  ),
                  showInlineCTA: false,
                  onAddTap: _openAddClientSheet,
                  showInactive: _showInactiveClients,
                  onToggleInactive: (v) =>
                      setState(() => _showInactiveClients = v),
                  propertyTypeFilter: _propertyTypeFilter,
                  propertyTypeOptions: propertyTypeOptions,
                  onPropertyTypeChanged: (v) =>
                      setState(() => _propertyTypeFilter = v),
                  customerTypeFilter: _customerTypeFilter,
                  customerTypeOptions: customerTypeOptions,
                  onCustomerTypeChanged: (v) =>
                      setState(() => _customerTypeFilter = v),
                  onDelete: _confirmDeleteClient,
                  onEdit: _openEditClientSheet,
                ),
                ServicesTab(
                  items: _services,
                  loading: _loadingServices,
                  error: _errServices,
                  onRefresh: _loadServices,
                  showInlineCTA: false,
                  onDelete: _confirmDeleteService,
                  onAddTap: _openAddServiceSheet,
                  onEdit: _openEditServiceSheet,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
