import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/services/time_tracking/repository/time_tracking_repository.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/worker_time_tracking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/monthly_grid.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/overview_legend_raw.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/worker_overview_info_sheet.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/year_switcher.dart';
import 'package:hexora/theme/colors/theme_colors.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

class WorkerMonthlyOverviewScreen extends StatefulWidget {
  final Group group;
  final Worker worker;

  const WorkerMonthlyOverviewScreen({
    super.key,
    required this.group,
    required this.worker,
  });

  @override
  State<WorkerMonthlyOverviewScreen> createState() =>
      _WorkerMonthlyOverviewScreenState();
}

class _WorkerMonthlyOverviewScreenState
    extends State<WorkerMonthlyOverviewScreen> {
  late ITimeTrackingRepository _repo;
  late UserDomain _userDomain;
  late int _year;
  int _selectedMonth = DateTime.now().month;

  bool _loading = false;
  Map<int, Map<String, dynamic>> _monthlyTotals = {}; // month → totals

  @override
  void initState() {
    super.initState();
    _repo = context.read<ITimeTrackingRepository>();
    _userDomain = context.read<UserDomain>();
    _year = DateTime.now().year;
    _loadAllMonths();
  }

  Future<String> _getToken() => _userDomain.getAuthToken();

  Future<void> _loadAllMonths() async {
    setState(() => _loading = true);
    try {
      final token = await _getToken();
      final Map<int, Map<String, dynamic>> totalsByMonth = {};

      for (int month = 1; month <= 12; month++) {
        try {
          final fromLocal = DateTime(_year, month, 1);
          final toLocal = (month < 12)
              ? DateTime(_year, month + 1, 1)
              : DateTime(_year + 1, 1, 1);

          final totals = await _repo.getWorkerTotals(
            widget.group.id,
            token,
            workerId: widget.worker.id,
            from: fromLocal.toUtc(),
            to: toLocal.toUtc(),
          );

          totalsByMonth[month] = totals;
        } catch (_) {
          totalsByMonth[month] = {
            'totalHours': '0.00',
            'totalPay': '0.00',
            'currency': '',
          };
        }
      }

      if (!mounted) return;
      setState(() => _monthlyTotals = totalsByMonth);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openSelectedMonthInline() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => WorkerTimeTrackingScreen(
          group: widget.group,
          worker: widget.worker,
          initialYear: _year,
          initialMonth: _selectedMonth,
        ),
      ),
    );
  }

  void _selectMonth(int month) {
    setState(() => _selectedMonth = month);
    _openSelectedMonthInline();
  }

  void _showInfoSheet() {
    showModalBottomSheet(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => const WorkerOverviewInfoSheet(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final theme = Theme.of(context);
    final locale = Localizations.localeOf(context).toString();

    final selectedLabel =
        DateFormat.yMMMM(locale).format(DateTime(_year, _selectedMonth, 1));

    // Slight contrast boost specifically around the grid area (helps “see better”)
    final highContrast = theme.copyWith(
      cardTheme: theme.cardTheme.copyWith(
        color: theme.colorScheme.surface,
      ),
      colorScheme: theme.colorScheme.copyWith(
        surfaceContainerHighest: theme.colorScheme.surface,
        onSurfaceVariant: theme.colorScheme.onSurface,
      ),
    );

    return Scaffold(
      appBar: AppBar(
        backgroundColor:
            hexoraTopBarColor(context, desktop: theme.colorScheme.surface),
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        iconTheme: IconThemeData(color: ThemeColors.textPrimary(context)),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.worker.displayName ?? l.workersLabel,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.titleLarge.copyWith(fontWeight: FontWeight.w700),
            ),
            Text(
              '${widget.group.name} • $selectedLabel',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.bodyMedium.copyWith(
                color: theme.colorScheme.onSurface.withValues(alpha: 0.7),
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: l.info,
            onPressed: _showInfoSheet,
            icon: const Icon(Icons.info_outline),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadAllMonths,
        child: _loading
            ? ListView(
                children: const [
                  SizedBox(
                    height: 300,
                    child: Center(child: CircularProgressIndicator()),
                  ),
                ],
              )
            : ListView(
                children: [
                  // Year switcher
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                    child: YearSwitcher(
                      year: _year,
                      onYearChanged: (newYear) {
                        setState(() => _year = newYear);
                        _loadAllMonths();
                      },
                    ),
                  ),

                  // Legend row (subtle, compact)
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 4, 16, 8),
                    child: OverviewLegendRow(),
                  ),

                  // 12-month grid with boosted contrast
                  Theme(
                    data: highContrast,
                    child: MonthGrid(
                      year: _year,
                      selectedMonth: _selectedMonth,
                      monthlyTotals: _monthlyTotals,
                      onTapMonth: _selectMonth,
                      monthNameBuilder: (month) {
                        return DateFormat.MMMM(locale)
                            .format(DateTime(_year, month, 1))
                            .capitalize();
                      },
                      subtitleBuilder: (totals) {
                        final totalHours = totals?['totalHours'] ?? '0.00';
                        final totalPay = totals?['totalPay'] ?? '0.00';
                        final currency = totals?['currency'] ?? '';
                        return l.totalHoursAndPayFormat(
                          totalHours.toString(),
                          '$totalPay $currency',
                        );
                      },
                    ),
                  ),

                  const SizedBox(height: 8),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: FilledButton.icon(
                      onPressed: _openSelectedMonthInline,
                      icon: const Icon(Icons.calendar_today),
                      label: Text(l.viewDetails),
                    ),
                  ),
                  const SizedBox(height: 20),
                ],
              ),
      ),
    );
  }
}

extension on String {
  String capitalize() =>
      isEmpty ? this : '${this[0].toUpperCase()}${substring(1)}';
}
