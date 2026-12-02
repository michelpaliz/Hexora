import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:hexora/theme/components/workspace_surface.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/services/time_tracking/repository/time_tracking_repository.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/worker_time_tracking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/year_switcher.dart';
import 'package:hexora/presentation/shared/widgets/folder_panel.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/l10n/build_context_locale.dart';
import 'package:intl/intl.dart';

import 'month_list.dart';

class WorkerMonthlyOverviewInline extends StatefulWidget {
  final Group group;
  final Worker worker;
  final ITimeTrackingRepository repo;
  final Future<String> Function() getToken;
  final List<Worker> workers;
  final int? initialYear;
  final int? initialMonth;
  final ValueChanged<Worker>? onWorkerChanged;
  final void Function(int year, int month)? onPeriodChanged;
  final VoidCallback? onBack;
  final VoidCallback? onDataChanged;

  const WorkerMonthlyOverviewInline({
    super.key,
    required this.group,
    required this.worker,
    required this.repo,
    required this.getToken,
    this.workers = const [],
    this.initialYear,
    this.initialMonth,
    this.onWorkerChanged,
    this.onPeriodChanged,
    this.onBack,
    this.onDataChanged,
  });

  @override
  State<WorkerMonthlyOverviewInline> createState() =>
      _WorkerMonthlyOverviewInlineState();
}

class _WorkerMonthlyOverviewInlineState
    extends State<WorkerMonthlyOverviewInline> {
  late int _year;
  late int _selectedMonth;
  bool _loading = false;
  Map<int, Map<String, dynamic>> _monthlyTotals = {};

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _year = widget.initialYear ?? now.year;
    _selectedMonth = widget.initialMonth ?? now.month;
    _loadAllMonths();
  }

  @override
  void didUpdateWidget(covariant WorkerMonthlyOverviewInline oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.worker.id != widget.worker.id) {
      _loadAllMonths();
    }
  }

  Future<void> _loadAllMonths() async {
    setState(() => _loading = true);
    try {
      final requestedYear = _year;
      final requestedWorkerId = widget.worker.id;
      final token = await widget.getToken();
      final results = await Future.wait(List.generate(12, (index) async {
        final month = index + 1;
        try {
          final fromLocal = DateTime(requestedYear, month, 1);
          final toLocal = (month < 12)
              ? DateTime(requestedYear, month + 1, 1)
              : DateTime(requestedYear + 1, 1, 1);

          final totals = await widget.repo.getWorkerTotals(
            widget.group.id,
            token,
            workerId: requestedWorkerId,
            from: fromLocal.toUtc(),
            to: toLocal.toUtc(),
          );
          return MapEntry(month, totals);
        } catch (_) {
          return MapEntry(month, <String, dynamic>{
            'totalHours': '0.00',
            'totalPay': '0.00',
            'currency': '',
          });
        }
      }));

      if (!mounted ||
          _year != requestedYear ||
          widget.worker.id != requestedWorkerId) {
        return;
      }
      setState(() => _monthlyTotals = Map.fromEntries(results));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _selectPeriod(int year, int month) {
    final yearChanged = year != _year;
    setState(() {
      _year = year;
      _selectedMonth = month;
    });
    widget.onPeriodChanged?.call(year, month);
    if (yearChanged) _loadAllMonths();
  }

  void _moveMonth(int delta) {
    final next = DateTime(_year, _selectedMonth + delta, 1);
    _selectPeriod(next.year, next.month);
  }

  Future<void> _showWorkerPicker() async {
    if (widget.workers.isEmpty || widget.onWorkerChanged == null) return;
    final isSpanish = context.isSpanishLocale;
    final selected = await showModalBottomSheet<Worker>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * .72,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 10),
                child: Text(
                  isSpanish ? 'Seleccionar trabajador' : 'Select worker',
                  style: Theme.of(sheetContext)
                      .textTheme
                      .titleMedium
                      ?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: widget.workers.length,
                  itemBuilder: (context, index) {
                    final worker = widget.workers[index];
                    final selected = worker.id == widget.worker.id;
                    return ListTile(
                      leading: CircleAvatar(
                        child: Text(
                          (worker.displayName ?? worker.userId ?? '?')
                              .characters
                              .first
                              .toUpperCase(),
                        ),
                      ),
                      title: Text(
                        worker.displayName ?? worker.userId ?? '?',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      subtitle: Text(
                        worker.status == WorkerStatus.archived
                            ? (isSpanish ? 'Inactivo' : 'Inactive')
                            : (isSpanish ? 'Activo' : 'Active'),
                      ),
                      trailing: selected
                          ? Icon(Icons.check_rounded,
                              color: Theme.of(context).colorScheme.primary)
                          : null,
                      onTap: () => Navigator.pop(context, worker),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (selected != null && mounted && selected.id != widget.worker.id) {
      widget.onWorkerChanged?.call(selected);
    }
  }

  Widget _mobileSummaryMetric({
    required BuildContext context,
    required IconData icon,
    required String label,
    required String value,
  }) {
    final colors = Theme.of(context).colorScheme;
    return Expanded(
      child: Container(
        constraints: const BoxConstraints(minHeight: 66),
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: colors.surface,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(children: [
          Icon(icon, size: 20, color: colors.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.w700),
                ),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: colors.onSurfaceVariant,
                      ),
                ),
              ],
            ),
          ),
        ]),
      ),
    );
  }

  Widget _buildMobile(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final isSpanish = context.isSpanishLocale;
    final colors = Theme.of(context).colorScheme;
    final locale = Localizations.localeOf(context).toString();
    final totals = _monthlyTotals[_selectedMonth];
    final hours = (totals?['totalHours'] ?? '0.00').toString();
    final pay = (totals?['netPay'] ?? totals?['totalPay'] ?? '0.00').toString();
    final currency =
        (totals?['currency'] ?? widget.worker.currency ?? '').toString().trim();
    final monthLabel =
        DateFormat.yMMMM(locale).format(DateTime(_year, _selectedMonth));

    return Column(
      key: const ValueKey('worker-mobile-detail'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(children: [
          TextButton.icon(
            key: const ValueKey('worker-mobile-detail-back'),
            onPressed: widget.onBack,
            icon: const Icon(Icons.arrow_back_rounded, size: 19),
            label: Text(isSpanish ? 'Trabajadores' : 'Workers'),
          ),
          const Spacer(),
          if (_loading)
            const SizedBox.square(
              dimension: 16,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
        ]),
        const SizedBox(height: 4),
        Material(
          color: colors.surface,
          borderRadius: BorderRadius.circular(10),
          child: InkWell(
            key: const ValueKey('worker-mobile-selector'),
            borderRadius: BorderRadius.circular(10),
            onTap: _showWorkerPicker,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: Row(children: [
                CircleAvatar(
                  radius: 17,
                  backgroundColor: colors.primary.withValues(alpha: .1),
                  foregroundColor: colors.primary,
                  child: Text(
                    (widget.worker.displayName ?? widget.worker.userId ?? '?')
                        .characters
                        .first
                        .toUpperCase(),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.worker.displayName ??
                            widget.worker.userId ??
                            l.unknownWorker,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context)
                            .textTheme
                            .titleSmall
                            ?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      Text(
                        isSpanish ? 'Cambiar trabajador' : 'Change worker',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: colors.onSurfaceVariant,
                            ),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.expand_more_rounded),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Container(
          height: 42,
          decoration: BoxDecoration(
            color: colors.surface,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Row(children: [
            IconButton(
              key: const ValueKey('worker-previous-month'),
              tooltip: isSpanish ? 'Mes anterior' : 'Previous month',
              onPressed: () => _moveMonth(-1),
              icon: const Icon(Icons.chevron_left_rounded),
            ),
            Expanded(
              child: Text(
                monthLabel,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: Theme.of(context)
                    .textTheme
                    .titleSmall
                    ?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
            IconButton(
              key: const ValueKey('worker-next-month'),
              tooltip: isSpanish ? 'Mes siguiente' : 'Next month',
              onPressed: () => _moveMonth(1),
              icon: const Icon(Icons.chevron_right_rounded),
            ),
          ]),
        ),
        const SizedBox(height: 8),
        Row(children: [
          _mobileSummaryMetric(
            context: context,
            icon: Icons.schedule_rounded,
            label: l.totalHours,
            value: '$hours h',
          ),
          const SizedBox(width: 8),
          _mobileSummaryMetric(
            context: context,
            icon: Icons.account_balance_wallet_outlined,
            label: isSpanish ? 'Total a pagar' : 'Total payable',
            value: '$pay${currency.isEmpty ? '' : ' $currency'}',
          ),
        ]),
        const SizedBox(height: 8),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: ColoredBox(
              color: colors.surface,
              child: WorkerTimeTrackingScreen(
                key: ValueKey(
                  'mobile-${widget.worker.id}-$_year-$_selectedMonth',
                ),
                group: widget.group,
                worker: widget.worker,
                initialYear: _year,
                initialMonth: _selectedMonth,
                embedded: true,
                onDataChanged: () {
                  _reloadMonth(_year, _selectedMonth);
                  widget.onDataChanged?.call();
                },
              ),
            ),
          ),
        ),
      ],
    );
  }

  Future<void> _reloadMonth(int year, int month) async {
    try {
      final token = await widget.getToken();
      final fromLocal = DateTime(year, month, 1);
      final toLocal =
          month < 12 ? DateTime(year, month + 1, 1) : DateTime(year + 1, 1, 1);
      final totals = await widget.repo.getWorkerTotals(
        widget.group.id,
        token,
        workerId: widget.worker.id,
        from: fromLocal.toUtc(),
        to: toLocal.toUtc(),
      );

      if (!mounted || _year != year) return;
      setState(() {
        _monthlyTotals = {
          ..._monthlyTotals,
          month: totals,
        };
      });
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final locale = Localizations.localeOf(context).toString();
    return LayoutBuilder(builder: (context, constraints) {
      if (constraints.maxWidth < 760) return _buildMobile(context);
      return Column(
        children: [
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 8),
              child: FolderPanel(
                // Back now lives inside the left column's year header (see
                // YearSwitcher.onBack), so the panel no longer renders its own
                // standalone toolbar row and the wasted vertical space is gone.
                showBorder: false,
                backgroundColor: WorkspaceSurfaces.of(context).canvas,
                showToolbarDivider: false,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      flex: 3,
                      child: Column(
                        children: [
                          WorkspaceSurface(
                            padding: EdgeInsets.zero,
                            child: YearSwitcher(
                              year: _year,
                              onBack: widget.onBack,
                              onYearChanged: (newYear) {
                                setState(() => _year = newYear);
                                widget.onPeriodChanged
                                    ?.call(newYear, _selectedMonth);
                                _loadAllMonths();
                              },
                            ),
                          ),
                          const SizedBox(height: 8),
                          Expanded(
                            child: _loading
                                ? const Center(
                                    child: CircularProgressIndicator())
                                : MonthList(
                                    year: _year,
                                    locale: locale,
                                    selectedMonth: _selectedMonth,
                                    monthlyTotals: _monthlyTotals,
                                    onTapMonth: (month) =>
                                        _selectPeriod(_year, month),
                                    subtitleBuilder: (totals) {
                                      final hours =
                                          totals?['totalHours'] ?? '0.00';
                                      final pay = totals?['totalPay'] ?? '0.00';
                                      final curr = totals?['currency'] ?? '';
                                      return l.totalHoursAndPayFormat(
                                        hours.toString(),
                                        '$pay $curr',
                                      );
                                    },
                                  ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      flex: 4,
                      child: WorkerTimeTrackingScreen(
                        key: ValueKey(
                          '${widget.worker.id}-$_year-$_selectedMonth',
                        ),
                        group: widget.group,
                        worker: widget.worker,
                        initialYear: _year,
                        initialMonth: _selectedMonth,
                        embedded: true,
                        onDataChanged: () {
                          _reloadMonth(_year, _selectedMonth);
                          widget.onDataChanged?.call();
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      );
    });
  }
}
