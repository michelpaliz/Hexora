import 'package:flutter/material.dart';
import 'package:hexora/services/expenses/expenses_api.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/shared/content_disposition.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/services/vat/vat_summary_api.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/utils/recurrence_time_utils.dart';

import 'vat_summary/vat_summary_header.dart';
import 'vat_summary/vat_summary_quarter.dart';
import 'vat_summary/vat_summary_utils.dart';

class VatSummaryView extends StatefulWidget {
  final VatSummaryApi api;
  final String? groupId;
  final String timezone;

  const VatSummaryView({
    super.key,
    required this.api,
    this.groupId,
    this.timezone = 'Europe/Madrid',
  });

  @override
  State<VatSummaryView> createState() => _VatSummaryViewState();
}

class _VatSummaryViewState extends State<VatSummaryView>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  final ExpensesApi _expensesApi = ExpensesApi();
  final InvoicesApi _invoicesApi = InvoicesApi();
  late int _year;
  final Map<int, Map<String, dynamic>> _data = {};
  final Map<int, List<Map<String, dynamic>>> _expenseEntries = {};
  final Map<int, Map<String, dynamic>> _invoiceSummaries = {};
  final Map<int, Map<String, dynamic>> _expenseSummaries = {};
  final Map<int, List<Map<String, dynamic>>> _allYearExpenses = {};
  final VatChartAnimationCoordinator _chartAnimationCoordinator =
      VatChartAnimationCoordinator();
  final Map<int, String?> _errors = {};
  final Map<int, bool> _loading = {};
  bool _exportingVatAudit = false;
  int _loadGeneration = 0;

  @override
  void initState() {
    super.initState();
    final now = _companyNow();
    _year = now.year;
    final currentQuarter = _quarterFor(now);
    _tabs = TabController(
      length: 4,
      initialIndex: currentQuarter - 1,
      vsync: this,
    );
    _tabs.addListener(() {
      if (_tabs.indexIsChanging) return;
      _ensureLoaded(_tabs.index + 1);
      if (mounted) setState(() {});
    });
    _ensureLoaded(currentQuarter);
  }

  @override
  void didUpdateWidget(covariant VatSummaryView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupId == widget.groupId &&
        oldWidget.timezone == widget.timezone) return;
    _loadGeneration++;
    final now = _companyNow();
    _year = now.year;
    _chartAnimationCoordinator.reset();
    _data.clear();
    _expenseEntries.clear();
    _invoiceSummaries.clear();
    _expenseSummaries.clear();
    _allYearExpenses.clear();
    _errors.clear();
    _loading.clear();
    _exportingVatAudit = false;
    final quarterIndex = _quarterFor(now) - 1;
    if (_tabs.index != quarterIndex) _tabs.index = quarterIndex;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _ensureLoaded(_tabs.index + 1);
    });
  }

  DateTime _companyNow() {
    final configured = widget.timezone.trim();
    final timezone = configured.isNotEmpty && tryGetLocation(configured) != null
        ? configured
        : 'Europe/Madrid';
    return utcToZoned(DateTime.now().toUtc(), timezone);
  }

  int _quarterFor(DateTime date) => ((date.month - 1) ~/ 3) + 1;

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  void _ensureLoaded(int quarter) {
    if (_loading[quarter] == true || _data.containsKey(quarter)) return;
    _loadQuarter(quarter);
  }

  Future<List<Map<String, dynamic>>> _loadExpensesForYear(
    int year,
    String? groupId,
  ) async {
    final cached = _allYearExpenses[year];
    if (cached != null) return cached;
    return _expensesApi.listAll(groupId: groupId);
  }

  DateTime? _parseExpenseDate(Map<String, dynamic> item) {
    for (final key in const ['issueDate', 'date', 'issuedAt']) {
      final raw = item[key];
      if (raw == null) continue;
      if (raw is DateTime) {
        return DateTime.utc(raw.year, raw.month, raw.day);
      }
      final parsed = DateTime.tryParse(raw.toString().trim());
      if (parsed != null) {
        return DateTime.utc(parsed.year, parsed.month, parsed.day);
      }
    }
    return null;
  }

  List<Map<String, dynamic>> _filterExpensesForRange(
    List<Map<String, dynamic>> items,
    DateTime from,
    DateTime to,
  ) {
    final start = DateTime.utc(from.year, from.month, from.day);
    final end = DateTime.utc(to.year, to.month, to.day);
    return items.where((item) {
      final issueDate = _parseExpenseDate(item);
      if (issueDate == null) return false;
      return !issueDate.isBefore(start) && !issueDate.isAfter(end);
    }).toList(growable: false);
  }

  Future<void> _loadQuarter(int quarter) async {
    final generation = _loadGeneration;
    final groupId = widget.groupId;
    final year = _year;
    setState(() {
      _loading[quarter] = true;
      _errors[quarter] = null;
    });
    final range = quarterRangeDates(year, quarter);
    final from = formatVatDate(range.$1);
    final toExclusive = DateTime(range.$2.year, range.$2.month + 1, 1);
    final to = formatVatDate(toExclusive);
    try {
      final results = await Future.wait([
        widget.api.getQuarterSummary(
          groupId: groupId,
          year: year,
          quarter: quarter,
        ),
        _invoicesApi.getSummary(
          groupId: (groupId ?? '').trim(),
          from: from,
          to: to,
          currency: 'EUR',
        ),
        _expensesApi.summaryTotals(
          groupId: (groupId ?? '').trim(),
          from: from,
          to: to,
          currency: 'EUR',
        ),
        _loadExpensesForYear(year, groupId),
      ]);
      final data = results[0] as Map<String, dynamic>;
      final invoiceSummary = results[1] as Map<String, dynamic>;
      final expenseSummary = results[2] as Map<String, dynamic>;
      final allYearExpenses = results[3] as List<Map<String, dynamic>>;
      final expenseEntries =
          _filterExpensesForRange(allYearExpenses, range.$1, range.$2);
      if (!mounted ||
          generation != _loadGeneration ||
          widget.groupId != groupId ||
          _year != year) return;
      setState(() {
        _allYearExpenses[year] = allYearExpenses;
        _data[quarter] = data;
        _expenseEntries[quarter] = expenseEntries;
        _invoiceSummaries[quarter] = invoiceSummary;
        _expenseSummaries[quarter] = expenseSummary;
      });
    } catch (e) {
      if (!mounted ||
          generation != _loadGeneration ||
          widget.groupId != groupId ||
          _year != year) return;
      var message = e.toString();
      if (e is VatSummaryApiException) {
        final isEurOnly = e.statusCode == 400 &&
            e.message.toLowerCase().contains('only eur currency is supported');
        if (isEurOnly) {
          message =
              'El resumen de IVA solo esta disponible cuando todos los documentos del periodo estan en EUR.';
        } else {
          message = 'No se pudo cargar el resumen de IVA.';
        }
      } else {
        message = 'No se pudo cargar el resumen de IVA.';
      }
      setState(() => _errors[quarter] = message);
    } finally {
      if (mounted &&
          generation == _loadGeneration &&
          widget.groupId == groupId &&
          _year == year) {
        setState(() => _loading[quarter] = false);
      }
    }
  }

  void _changeYear(int delta) {
    setState(() {
      _year += delta;
      _chartAnimationCoordinator.reset();
      _data.clear();
      _expenseEntries.clear();
      _invoiceSummaries.clear();
      _expenseSummaries.clear();
      _errors.clear();
      _loading.clear();
    });
    _ensureLoaded(_tabs.index + 1);
  }

  void _goToCurrentQuarter() {
    final now = _companyNow();
    final quarter = _quarterFor(now);
    final yearChanged = _year != now.year;
    setState(() {
      _year = now.year;
      if (yearChanged) {
        _chartAnimationCoordinator.reset();
        _data.clear();
        _expenseEntries.clear();
        _invoiceSummaries.clear();
        _expenseSummaries.clear();
        _errors.clear();
        _loading.clear();
      }
    });
    if (_tabs.index != quarter - 1) {
      _tabs.animateTo(quarter - 1);
    } else {
      _ensureLoaded(quarter);
    }
  }

  Future<void> _exportVatAudit() async {
    final groupId = (widget.groupId ?? '').trim();
    if (groupId.isEmpty || _exportingVatAudit) return;

    final quarter = _tabs.index + 1;
    final range = quarterRangeDates(_year, quarter);
    final from = formatVatDate(range.$1);
    final toExclusive = DateTime(range.$2.year, range.$2.month + 1, 1);
    final to = formatVatDate(toExclusive);

    setState(() => _exportingVatAudit = true);
    try {
      final response = await _invoicesApi.exportVatAuditExcel(
        groupId: groupId,
        from: from,
        to: to,
        status: 'issued',
        currency: 'EUR',
      );
      final fileName = downloadFileNameFromHeaders(
        response.headers,
        fallback: 'invoice_vat_audit_${from}_$to.xlsx',
      );
      await launchFileDownload(
        response.bodyBytes,
        fileName: fileName,
        mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No se pudo generar la auditoría IVA.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _exportingVatAudit = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final selectedQuarter = _tabs.index + 1;
    final now = _companyNow();
    final isCurrentPeriod =
        _year == now.year && selectedQuarter == _quarterFor(now);
    final rangeLabel = quarterRangeLabel(
      context,
      year: _year,
      quarter: selectedQuarter,
    );
    final deadlineLabel = quarterDeadlineLabel(
      context,
      year: _year,
      quarter: selectedQuarter,
    );

    final tabView = TabBarView(
      controller: _tabs,
      children: List.generate(4, (index) {
        final quarter = index + 1;
        return VatQuarterSummary(
          loading: _loading[quarter] == true,
          error: _errors[quarter],
          data: _data[quarter],
          expenseEntries: _expenseEntries[quarter],
          invoiceSummary: _invoiceSummaries[quarter],
          expenseSummary: _expenseSummaries[quarter],
          chartAnimationCoordinator: _chartAnimationCoordinator,
          isActive: quarter == selectedQuarter,
          onRetry: () => _loadQuarter(quarter),
        );
      }),
    );

    return LayoutBuilder(
      builder: (context, constraints) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            VatSummaryHeader(
              year: _year,
              rangeLabel: rangeLabel,
              deadlineLabel: deadlineLabel,
              exportingVatAudit: _exportingVatAudit,
              onExportVatAudit: _exportVatAudit,
              onPrevYear: () => _changeYear(-1),
              onNextYear: () => _changeYear(1),
              onToday: _goToCurrentQuarter,
              isCurrentPeriod: isCurrentPeriod,
              tabs: _tabs,
            ),
            const SizedBox(height: 4),
            Expanded(child: tabView),
          ],
        );
      },
    );
  }
}
