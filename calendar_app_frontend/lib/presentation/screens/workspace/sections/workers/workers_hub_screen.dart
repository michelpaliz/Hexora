import 'package:hexora/presentation/shared/widgets/navigation_popup_menu_item.dart';
import 'package:hexora/theme/themes/navigation_theme.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user_preferences.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/services/time_tracking/repository/time_tracking_repository.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/widgets/common_views.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/group_time_tracking_screen_state.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/loading_list.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/geofenced_visits_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/telegram_worker_hours_import_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/worker_current_month_summary_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/time_tracking_excel_import_dialog.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/worker_time_history_graph_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/worker_list_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker_account_setup_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/worker_time_tracking_screen.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_item.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_edge_shell.dart';
import 'package:hexora/presentation/shared/widgets/hexora_menu_content_transition.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/l10n/build_context_locale.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';

enum _WorkersSection {
  workers,
  graphs,
  historial,
  visits,
  telegramImport,
  registerHours,
  accountSetup,
}

class WorkersHubScreen extends StatefulWidget {
  final Group group;
  const WorkersHubScreen({super.key, required this.group});

  @override
  State<WorkersHubScreen> createState() => _WorkersHubScreenState();
}

class _WorkersHubScreenState extends State<WorkersHubScreen> {
  static const double _expandedMenuWidth = NavigationTokens.sidebarWidth;
  static const double _collapsedMenuWidth = NavigationTokens.railWidth;

  _WorkersSection _section = _WorkersSection.workers;
  bool _sideMenuCollapsed = false;
  final Set<_WorkersSection> _visitedMobileSections = {};

  Widget _buildSectionContent() {
    _visitedMobileSections.add(_section);
    final isMobile = MediaQuery.sizeOf(context).width < 760;
    final sections = <Widget>[
      GroupTimeTrackingScreen(
        key: ValueKey('workers-${widget.group.id}'),
        group: widget.group,
        embedded: true,
        onOpenHistorial: () =>
            setState(() => _section = _WorkersSection.historial),
      ),
      WorkerTimeHistoryGraphView(
        key: ValueKey('worker-graphs-${widget.group.id}'),
        group: widget.group,
      ),
      WorkerCurrentMonthSummaryView(group: widget.group),
      GeofencedVisitsView(group: widget.group),
      TelegramWorkerHoursImportView(group: widget.group),
      _RegisterHoursImportPanel(group: widget.group),
      WorkerAccountSetupScreen(group: widget.group),
    ];
    final canvas = Theme.of(context).brightness == Brightness.dark
        ? Theme.of(context).scaffoldBackgroundColor
        : AppColors.workspaceCanvas;
    return ColoredBox(
      color: canvas,
      child: HexoraMenuContentTransition.submenu(
        transitionKey: _section,
        child: IndexedStack(
          index: _section.index,
          children: [
            for (var i = 0; i < sections.length; i++)
              if (!isMobile ||
                  _visitedMobileSections.contains(_WorkersSection.values[i]))
                sections[i]
              else
                const SizedBox.shrink(),
          ],
        ),
      ),
    );
  }

  Widget _buildDesktopLayout(
    BuildContext context,
    List<
            ({
              IconData icon,
              String label,
              String mobileLabel,
              _WorkersSection section,
            })>
        navItems,
  ) {
    final forceIconOnly =
        context.watch<UserPreferencesProvider>().navigationDisplayMode ==
            NavigationDisplayMode.iconsOnly;
    final collapsed = forceIconOnly || _sideMenuCollapsed;
    return Row(
      children: [
        Theme(
          data: navigationTheme(Theme.of(context)),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOutCubic,
            width: collapsed ? _collapsedMenuWidth : _expandedMenuWidth,
            child: SidebarEdgeShell(
              collapsed: collapsed,
              onToggle: forceIconOnly
                  ? null
                  : () => setState(
                        () => _sideMenuCollapsed = !_sideMenuCollapsed,
                      ),
              showHandle: !forceIconOnly,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(8, 12, 8, 12),
                      children: [
                        ...navItems.map(
                          (item) => Padding(
                            padding: const EdgeInsets.symmetric(vertical: 2),
                            child: SidebarItem(
                              icon: item.icon,
                              label: item.label,
                              isSelected: _section == item.section,
                              collapsed: collapsed,
                              onTap: () => setState(
                                () => _section = item.section,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Expanded(child: _buildSectionContent()),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final isEs = context.isSpanishLocale;
    final userId = context.watch<UserDomain>().user?.id;
    final role = widget.group.userRoles[userId]?.toLowerCase();
    final canManageAccounts = userId != null &&
        (widget.group.ownerId == userId ||
            role == 'owner' ||
            role == 'admin' ||
            role == 'co-admin');

    final navItems = [
      (
        icon: Icons.group_outlined,
        label: l.workersLabel,
        mobileLabel: isEs ? 'Trabajadores' : 'Workers',
        section: _WorkersSection.workers,
      ),
      (
        icon: Icons.bar_chart_rounded,
        label: isEs ? 'Gráficas' : 'Charts',
        mobileLabel: isEs ? 'Gráficas' : 'Charts',
        section: _WorkersSection.graphs,
      ),
      (
        icon: Icons.history_outlined,
        label: isEs ? 'Resumen del mes' : 'Summary this month',
        mobileLabel: isEs ? 'Resumen' : 'Summary',
        section: _WorkersSection.historial,
      ),
      (
        icon: Icons.location_on_outlined,
        label: isEs ? 'Visitas' : 'Visits',
        mobileLabel: isEs ? 'Visitas' : 'Visits',
        section: _WorkersSection.visits,
      ),
      (
        icon: Icons.telegram,
        label: isEs ? 'Importar Telegram' : 'Telegram import',
        mobileLabel: 'Telegram',
        section: _WorkersSection.telegramImport,
      ),
      (
        icon: Icons.schedule_outlined,
        label: isEs ? 'Importar horas' : 'Import hours',
        mobileLabel: isEs ? 'Importar' : 'Import',
        section: _WorkersSection.registerHours,
      ),
      if (canManageAccounts)
        (
          icon: Icons.manage_accounts_outlined,
          label: isEs ? 'Cuentas de acceso' : 'Account setup',
          mobileLabel: isEs ? 'Cuentas' : 'Accounts',
          section: _WorkersSection.accountSetup,
        ),
    ];
    final isNarrow = MediaQuery.sizeOf(context).width < 760;
    final workspaceCanvas = Theme.of(context).brightness == Brightness.dark
        ? Theme.of(context).scaffoldBackgroundColor
        : AppColors.workspaceCanvas;

    return Scaffold(
      backgroundColor: workspaceCanvas,
      appBar: SectionAppBar(
        title: l.timeTrackingTitle,
      ),
      body: ColoredBox(
        color: workspaceCanvas,
        child: isNarrow
            ? Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                    child: PopupMenuButton<_WorkersSection>(
                      tooltip: isEs ? 'Cambiar sección' : 'Change section',
                      initialValue: _section,
                      onSelected: (value) => setState(() => _section = value),
                      itemBuilder: (_) => [
                        for (final item in navItems)
                          NavigationPopupMenuItem(
                            value: item.section,
                            child: Text(item.label),
                          ),
                      ],
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: cs.primaryContainer,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(children: [
                          Expanded(
                              child: Text(
                            navItems
                                .firstWhere((item) => item.section == _section)
                                .label,
                            style: NavigationTokens.label(context).copyWith(
                                color: cs.onPrimaryContainer,
                                fontWeight: FontWeight.w700),
                          )),
                          Icon(Icons.expand_more_rounded,
                              color: cs.onPrimaryContainer),
                        ]),
                      ),
                    ),
                  ),
                  Expanded(child: _buildSectionContent()),
                ],
              )
            : _buildDesktopLayout(context, navItems),
      ),
    );
  }
}

// ─── Historial Tab ────────────────────────────────────────────────────────────

class _WorkersHistorialContent extends StatefulWidget {
  final Group group;
  const _WorkersHistorialContent({required this.group});

  @override
  State<_WorkersHistorialContent> createState() =>
      _WorkersHistorialContentState();
}

class _WorkersHistorialContentState extends State<_WorkersHistorialContent> {
  int _loadRevision = 0;
  List<Worker> _workers = const [];
  bool _loading = true;
  String? _error;
  Worker? _selectedWorker;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant _WorkersHistorialContent oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id) return;
    _loadRevision++;
    _workers = const <Worker>[];
    _selectedWorker = null;
    _error = null;
    _loading = true;
    _load();
  }

  Future<void> _load() async {
    final revision = ++_loadRevision;
    final groupId = widget.group.id;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = context.read<ITimeTrackingRepository>();
      final userDomain = context.read<UserDomain>();
      final token = await userDomain.getAuthToken();
      final workers = await repo.getWorkers(groupId, token);
      if (!mounted ||
          revision != _loadRevision ||
          widget.group.id != groupId) {
        return;
      }
      setState(() {
        _workers = workers;
        _loading = false;
      });
    } catch (e) {
      if (!mounted ||
          revision != _loadRevision ||
          widget.group.id != groupId) {
        return;
      }
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final isEs = context.isSpanishLocale;

    if (_loading) return const LoadingList();

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_error!, style: t.bodySmall.copyWith(color: cs.error)),
            const SizedBox(height: 8),
            TextButton(onPressed: _load, child: Text(l.tryAgain)),
          ],
        ),
      );
    }

    if (_workers.isEmpty) {
      return Center(
        child: EmptyView(
          icon: Icons.group_outlined,
          title: l.noWorkersYetTitle,
          subtitle: l.noWorkersYetSubtitle,
        ),
      );
    }

    return LayoutBuilder(
      builder: (context, constraints) {
        final wide = constraints.maxWidth >= 600;

        if (wide) {
          // ── Wide: worker list left | tracking view right ───────────────
          return Row(
            children: [
              SizedBox(
                width: 220,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                      child: Text(
                        l.workersLabel,
                        style:
                            t.bodyMedium.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                    Expanded(
                      child: ListView(
                        padding: const EdgeInsets.fromLTRB(8, 0, 8, 16),
                        children: [
                          WorkerListSection(
                            workers: _workers,
                            tapSelects: true,
                            selectedWorkerId: _selectedWorker?.id,
                            onSelect: (w) =>
                                setState(() => _selectedWorker = w),
                            onEdit: (_) {},
                            onAddHours: (_) {},
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              VerticalDivider(
                width: 1,
                thickness: 1,
                color: cs.outlineVariant.withValues(alpha: 0.4),
              ),
              Expanded(
                child: _selectedWorker == null
                    ? Center(
                        child: Text(
                          isEs
                              ? 'Selecciona un trabajador para ver su historial.'
                              : 'Select a worker to view their history.',
                          style:
                              t.bodyMedium.copyWith(color: cs.onSurfaceVariant),
                          textAlign: TextAlign.center,
                        ),
                      )
                    : WorkerTimeTrackingScreen(
                        key: ValueKey(_selectedWorker!.id),
                        group: widget.group,
                        worker: _selectedWorker!,
                        embedded: true,
                      ),
              ),
            ],
          );
        }

        // ── Narrow: worker list → tracking view (back button) ─────────────
        if (_selectedWorker == null) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                child: Text(
                  l.workersLabel,
                  style: t.bodyMedium.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(8, 0, 8, 16),
                  children: [
                    WorkerListSection(
                      workers: _workers,
                      tapSelects: true,
                      onSelect: (w) => setState(() => _selectedWorker = w),
                      onEdit: (_) {},
                      onAddHours: (_) {},
                    ),
                  ],
                ),
              ),
            ],
          );
        }

        return Column(
          children: [
            Material(
              color: cs.surfaceContainerHighest.withValues(alpha: 0.5),
              child: InkWell(
                onTap: () => setState(() => _selectedWorker = null),
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  child: Row(
                    children: [
                      Icon(Icons.arrow_back, size: 18, color: cs.onSurface),
                      const SizedBox(width: 8),
                      Text(
                        l.workersLabel,
                        style:
                            t.bodyMedium.copyWith(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: WorkerTimeTrackingScreen(
                key: ValueKey(_selectedWorker!.id),
                group: widget.group,
                worker: _selectedWorker!,
                embedded: true,
              ),
            ),
          ],
        );
      },
    );
  }
}

// ─── Register Hours Placeholder ───────────────────────────────────────────────

// ignore: unused_element
class _RegisterHoursInline extends StatelessWidget {
  const _RegisterHoursInline({required this.group});

  final Group group;

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final isEs = context.isSpanishLocale;

    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.construction_outlined,
            size: 48,
            color: cs.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 16),
          Text(
            isEs ? 'Próximamente' : 'Coming soon',
            style: t.bodyLarge.copyWith(
              fontWeight: FontWeight.w700,
              color: cs.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 32),
            child: Text(
              isEs
                  ? 'La funcionalidad de registro de horas estará disponible próximamente.'
                  : 'The hour registration feature will be available soon.',
              style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
          ),
          const SizedBox(height: 16),
          FilledButton.tonalIcon(
            onPressed: () => TimeTrackingExcelImportDialog.show(
              context,
              group: group,
            ),
            icon: const Icon(Icons.upload_file_rounded),
            label: Text(isEs ? 'Importar Excel' : 'Import Excel'),
          ),
        ],
      ),
    );
  }
}

class _RegisterHoursImportPanel extends StatelessWidget {
  const _RegisterHoursImportPanel({required this.group});

  final Group group;

  @override
  Widget build(BuildContext context) {
    return TimeTrackingExcelImportDialog(
      group: group,
      embedded: true,
    );
  }
}
