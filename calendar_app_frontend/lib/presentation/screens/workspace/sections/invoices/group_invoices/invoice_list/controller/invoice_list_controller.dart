part of '../../widgets/group_invoices_invoices_view.dart';

class _InvoicesTabList extends StatefulWidget {
  final String emptyTitle;
  final String emptySubtitle;
  final IconData icon;
  final List<Invoice> invoices;
  final List<GroupClient> clients;
  final ValueChanged<Invoice> onTap;
  final ValueChanged<Invoice>? onDelete;
  final ValueChanged<Invoice>? onEdit;
  final ValueChanged<Invoice>? onIssue;
  final ValueChanged<Invoice>? onLinkInvoice;
  final ValueChanged<List<Invoice>>? onIssueAll;
  final InvoiceSortState sortState;
  final ValueChanged<InvoiceSortBy> onSortBySelected;
  final bool sortLoading;
  final bool? issueAllLoading;
  final String? selectedInvoiceId;
  final bool showSummaryTotals;
  final String groupId;
  final ValueChanged<String>? onOpenRecurringSeries;
  final ValueChanged<InvoiceDateFilterState>? onDateFilterChanged;
  final Future<void> Function(List<Invoice>)? onDownloadFiltered;
  final Future<void> Function(List<Invoice>)? onDownloadExcelFiltered;
  final bool allowClientNameSort;
  final Widget? toolbarLeading;
  final InvoiceToolbarOptions? toolbarOptions;

  const _InvoicesTabList({
    required this.emptyTitle,
    required this.emptySubtitle,
    required this.icon,
    required this.invoices,
    required this.clients,
    required this.onTap,
    required this.onDelete,
    required this.onEdit,
    required this.onIssue,
    this.onLinkInvoice,
    required this.onIssueAll,
    required this.sortState,
    required this.onSortBySelected,
    required this.sortLoading,
    this.issueAllLoading,
    required this.selectedInvoiceId,
    required this.showSummaryTotals,
    required this.groupId,
    this.onOpenRecurringSeries,
    this.onDateFilterChanged,
    this.onDownloadFiltered,
    this.onDownloadExcelFiltered,
    this.allowClientNameSort = false,
    this.toolbarLeading,
    this.toolbarOptions,
  });

  @override
  State<_InvoicesTabList> createState() => _InvoicesTabListState();
}

class _InvoicesTabListState extends State<_InvoicesTabList> {
  final Set<String> _selectedDraftIds = {};
  String? _draftSelectionAnchor;

  // Returns true when the click only changes the batch selection.
  bool _selectDraft(Invoice invoice, List<Invoice> visible) {
    if (widget.onIssueAll == null || !invoice.isDraft) return false;
    if (widget.issueAllLoading == true) return true;
    final keyboard = HardwareKeyboard.instance;
    final toggle = keyboard.isControlPressed || keyboard.isMetaPressed;
    final range = keyboard.isShiftPressed;
    final drafts = visible.where((item) => item.isDraft).toList();
    final anchor =
        drafts.indexWhere((item) => item.id == _draftSelectionAnchor);
    final target = drafts.indexWhere((item) => item.id == invoice.id);
    setState(() {
      if (range && anchor >= 0 && target >= 0) {
        if (!toggle) _selectedDraftIds.clear();
        final start = anchor < target ? anchor : target;
        final end = anchor > target ? anchor : target;
        _selectedDraftIds
            .addAll(drafts.sublist(start, end + 1).map((item) => item.id));
      } else {
        if (!toggle) _selectedDraftIds.clear();
        if (!_selectedDraftIds.add(invoice.id)) {
          _selectedDraftIds.remove(invoice.id);
        }
        _draftSelectionAnchor = invoice.id;
      }
    });
    return toggle || range;
  }

  final InvoicesApi _invoicesApi = InvoicesApi();
  final RecurringInvoicesApi _recurringApi = RecurringInvoicesApi();
  // ignore: unused_field
  DateQuickRange _quickRange = DateQuickRange.none;
  DateTime? _fromDate;
  DateTime? _toDate;
  String _duplicateFilter = 'all';
  bool _unpaidOnly = false;
  bool _unpaidLoading = false;
  String? _unpaidError;
  List<Invoice>? _unpaidInvoices;
  bool _unlinkedOnly = false;
  bool _unlinkedLoading = false;
  String? _unlinkedError;
  List<Invoice>? _unlinkedInvoices;
  bool _paymentSuggestionsLoading = false;
  bool _downloadingFiltered = false;
  String? _paymentSuggestionsError;
  Map<String, InvoicePaymentSuggestion> _paymentSuggestionsByInvoiceId =
      const {};
  Map<String, dynamic>? _summaryTotals;
  bool _summaryLoading = false;
  String? _summaryError;
  bool _clientNameSortEnabled = false;
  InvoiceSortDir _clientNameSortDir = InvoiceSortDir.asc;
  String _searchText = '';
  String _invoiceNumberQuery = '';
  Timer? _invoiceSearchDebounce;
  Timer? _globalSearchDebounce;
  Set<String> _selectedClientNames = {};
  Set<String> _selectedLifecycleStatuses = {};
  Set<String> _selectedDeliveryStatuses = {};
  Set<String> _selectedPaymentStatuses = {};
  _InvoiceAmountRange _baseRange = const _InvoiceAmountRange();
  _InvoiceAmountRange _vatRange = const _InvoiceAmountRange();
  _InvoiceAmountRange _totalRange = const _InvoiceAmountRange();
  _InvoiceColumnSort? _columnSort;
  InvoiceSortDir _columnSortDir = InvoiceSortDir.asc;
  bool _mismatchOnly = false;
  int _summaryRequestGeneration = 0;
  static const _availableFinancialColumns = {
    HexoraFinancialColumn.date,
    HexoraFinancialColumn.concept,
    HexoraFinancialColumn.notes,
    HexoraFinancialColumn.taxableBase,
    HexoraFinancialColumn.vat,
    HexoraFinancialColumn.total,
    HexoraFinancialColumn.payment,
  };
  static const _defaultFinancialColumns = {
    HexoraFinancialColumn.date,
    HexoraFinancialColumn.concept,
    HexoraFinancialColumn.notes,
    HexoraFinancialColumn.taxableBase,
    HexoraFinancialColumn.vat,
    HexoraFinancialColumn.total,
    HexoraFinancialColumn.payment,
  };
  static const _conceptDefaultMigrationKey =
      'hexora.invoiceColumns.conceptDefault.v1';
  static const _notesDefaultMigrationKey =
      'hexora.invoiceColumns.notesDefault.v1';
  Set<HexoraFinancialColumn> _visibleFinancialColumns =
      Set.of(_defaultFinancialColumns);

  @override
  void initState() {
    super.initState();
    _loadColumnVisibility();
    _scheduleSummaryLoad();
  }

  Future<void> _loadColumnVisibility() async {
    final value = await HexoraColumnVisibilityStore.load(
      'facturas',
      _defaultFinancialColumns,
    );
    final preferences = await SharedPreferences.getInstance();
    if (preferences.getBool(_conceptDefaultMigrationKey) != true) {
      value.add(HexoraFinancialColumn.concept);
      await preferences.setBool(_conceptDefaultMigrationKey, true);
    }
    if (preferences.getBool(_notesDefaultMigrationKey) != true) {
      value.add(HexoraFinancialColumn.notes);
      await preferences.setBool(_notesDefaultMigrationKey, true);
    }
    await HexoraColumnVisibilityStore.save('facturas', value);
    if (mounted) setState(() => _visibleFinancialColumns = value);
  }

  void _setVisibleFinancialColumns(Set<HexoraFinancialColumn> value) {
    setState(() => _visibleFinancialColumns = value);
  }

  @override
  void dispose() {
    _invoiceSearchDebounce?.cancel();
    _globalSearchDebounce?.cancel();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant _InvoicesTabList oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupId != widget.groupId) {
      _selectedDraftIds.clear();
      _draftSelectionAnchor = null;
    }
    if (oldWidget.showSummaryTotals != widget.showSummaryTotals ||
        oldWidget.invoices != widget.invoices) {
      _scheduleSummaryLoad();
    }
    if (_unpaidOnly &&
        (oldWidget.sortState != widget.sortState ||
            oldWidget.groupId != widget.groupId)) {
      _loadUnpaidInvoices();
    }
    if (_unlinkedOnly &&
        (oldWidget.sortState != widget.sortState ||
            oldWidget.groupId != widget.groupId)) {
      _loadUnlinkedInvoices();
    }
  }

  DateTime _startOfDay(DateTime d) => DateTime(d.year, d.month, d.day);
  DateTime _endOfDay(DateTime d) =>
      DateTime(d.year, d.month, d.day, 23, 59, 59, 999);

  String? _apiDate(DateTime? value, {required bool endOfDay}) {
    if (value == null) return null;
    final normalized = endOfDay ? _endOfDay(value) : _startOfDay(value);
    final y = normalized.year.toString().padLeft(4, '0');
    final m = normalized.month.toString().padLeft(2, '0');
    final d = normalized.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  void _scheduleSummaryLoad() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _notifyDateFilterChanged();
      _loadSummaryTotals();
    });
  }

  void _notifyDateFilterChanged() {
    widget.onDateFilterChanged?.call(
      InvoiceDateFilterState(
        fromDate: _fromDate,
        toDate: _toDate,
      ),
    );
  }

  Future<void> _loadSummaryTotals() async {
    final requestGeneration = ++_summaryRequestGeneration;
    final groupId = widget.groupId.trim();
    if (!widget.showSummaryTotals || groupId.isEmpty) {
      if (mounted) {
        setState(() {
          _summaryTotals = null;
          _summaryLoading = false;
          _summaryError = null;
        });
      }
      return;
    }
    setState(() {
      _summaryLoading = true;
      _summaryError = null;
      _summaryTotals = null;
    });
    try {
      final summary = await _invoicesApi.getSummary(
        groupId: groupId,
        status: 'issued',
        from: _apiDate(_fromDate, endOfDay: false),
        to: _apiDate(_toDate, endOfDay: true),
        currency: 'EUR',
      );
      if (!mounted || requestGeneration != _summaryRequestGeneration) return;
      setState(() => _summaryTotals = summary);
    } catch (e) {
      if (!mounted || requestGeneration != _summaryRequestGeneration) return;
      setState(() => _summaryError = e.toString());
    } finally {
      if (mounted && requestGeneration == _summaryRequestGeneration) {
        setState(() => _summaryLoading = false);
      }
    }
  }

  void _refreshFilteredData() {
    _loadSummaryTotals();
  }

  (String?, String?) _invoiceSortParams() {
    final sortDir = widget.sortState.dir == InvoiceSortDir.asc ? 'asc' : 'desc';
    return switch (widget.sortState.by) {
      InvoiceSortBy.number => ('number', sortDir),
      InvoiceSortBy.date => (null, sortDir),
    };
  }

  Future<void> _loadUnlinkedInvoices() async {
    final groupId = widget.groupId.trim();
    if (!widget.showSummaryTotals || groupId.isEmpty) return;
    setState(() {
      _unlinkedLoading = true;
      _unlinkedError = null;
    });
    try {
      final (sortBy, sortDir) = _invoiceSortParams();
      final invoices = await _invoicesApi.listByGroup(
        groupId,
        status: 'issued',
        linkStatus: 'unlinked',
        sortBy: sortBy,
        sortDir: sortDir,
      );
      if (!mounted) return;
      setState(() => _unlinkedInvoices = invoices);
    } catch (e) {
      if (!mounted) return;
      setState(() => _unlinkedError = e.toString());
    } finally {
      if (mounted) setState(() => _unlinkedLoading = false);
    }
  }

  Future<void> _loadUnpaidInvoices() async {
    final groupId = widget.groupId.trim();
    if (!widget.showSummaryTotals || groupId.isEmpty) return;
    setState(() {
      _unpaidLoading = true;
      _unpaidError = null;
    });
    try {
      final (sortBy, sortDir) = _invoiceSortParams();
      final invoices = await _invoicesApi.listByGroup(
        groupId,
        status: 'issued',
        paymentStatus: 'unpaid',
        sortBy: sortBy,
        sortDir: sortDir,
      );
      if (mounted) setState(() => _unpaidInvoices = invoices);
    } catch (e) {
      if (mounted) setState(() => _unpaidError = e.toString());
    } finally {
      if (mounted) setState(() => _unpaidLoading = false);
    }
  }

  void _toggleUnpaidOnly() {
    final next = !_unpaidOnly;
    setState(() {
      _unpaidOnly = next;
      if (next) _unlinkedOnly = false;
      if (!next) {
        _unpaidError = null;
        _paymentSuggestionsError = null;
      }
    });
    if (next && _unpaidInvoices == null) _loadUnpaidInvoices();
  }

  void _toggleUnlinkedOnly() {
    final next = !_unlinkedOnly;
    setState(() {
      _unlinkedOnly = next;
      if (next) _unpaidOnly = false;
      if (!next) {
        _unlinkedError = null;
        _paymentSuggestionsError = null;
      }
    });
    if (next && _unlinkedInvoices == null) {
      _loadUnlinkedInvoices();
    }
  }

  Future<void> _loadPaymentSuggestions() async {
    final groupId = widget.groupId.trim();
    if (!widget.showSummaryTotals || groupId.isEmpty) return;
    setState(() {
      _paymentSuggestionsLoading = true;
      _paymentSuggestionsError = null;
      _paymentSuggestionsByInvoiceId = const {};
    });
    try {
      final suggestions = await _invoicesApi.suggestPaymentLinks(
        groupId: groupId,
        status: 'issued',
        linkStatus: 'unlinked',
        limit: 100,
      );
      if (!mounted) return;
      setState(() {
        _paymentSuggestionsByInvoiceId = {
          for (final suggestion in suggestions)
            suggestion.invoiceId: suggestion,
        };
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _paymentSuggestionsError = e.toString());
    } finally {
      if (mounted) setState(() => _paymentSuggestionsLoading = false);
    }
  }

  Future<void> _openPaymentSuggestionsDialog() =>
      _InvoiceListDialogs(this)._openPaymentSuggestionsDialog();

  DateTime? _invoiceDate(Invoice inv) =>
      inv.issueDate ?? inv.registeredAt ?? inv.occurrenceDate;

  int _compareInvoiceFallback(Invoice a, Invoice b) {
    final aDate = a.issueDate ?? a.registeredAt;
    final bDate = b.issueDate ?? b.registeredAt;
    if (aDate != null && bDate != null) {
      final dateComparison = aDate.compareTo(bDate);
      if (dateComparison != 0) return dateComparison;
    } else if (aDate != null) {
      return -1;
    } else if (bDate != null) {
      return 1;
    }
    return a.id.compareTo(b.id);
  }

  bool _sameCalendarMonth(DateTime a, DateTime b) {
    final left = a.toLocal();
    final right = b.toLocal();
    return left.year == right.year && left.month == right.month;
  }

  bool _hasInvoiceMonthWarning(Invoice invoice) {
    final issueDate = invoice.issueDate;
    final occurrenceDate = invoice.occurrenceDate;
    if (issueDate == null || occurrenceDate == null) return false;
    return !_sameCalendarMonth(issueDate, occurrenceDate);
  }

  String _monthName(DateTime date, AppLocalizations l) =>
      DateFormat.yMMMM(l.localeName).format(date.toLocal());

  String _invoiceMonthWarningLabel(Invoice invoice, AppLocalizations l) {
    final isSpanish = l.localeName.toLowerCase().startsWith('es');
    final issueDate = invoice.issueDate;
    if (issueDate == null) {
      return isSpanish ? 'Mes distinto' : 'Different month';
    }
    final month = _monthName(issueDate, l);
    return isSpanish ? 'Factura de $month' : 'Invoice from $month';
  }

  String _invoiceMonthWarningTooltip(Invoice invoice, AppLocalizations l) {
    final isSpanish = l.localeName.toLowerCase().startsWith('es');
    final issueDate = invoice.issueDate;
    final occurrenceDate = invoice.occurrenceDate;
    if (issueDate == null || occurrenceDate == null) {
      return isSpanish
          ? 'La factura pertenece a un mes diferente.'
          : 'This invoice belongs to a different month.';
    }
    final issueMonth = _monthName(issueDate, l);
    final expectedMonth = _monthName(occurrenceDate, l);
    return isSpanish
        ? 'La fecha de factura es $issueMonth, pero la recurrencia corresponde a $expectedMonth.'
        : 'Invoice date is $issueMonth, but the recurrence belongs to $expectedMonth.';
  }

  String _invoiceClientSortName(Invoice invoice, AppLocalizations l) {
    final clientId = invoice.clientId.trim();
    for (final client in widget.clients) {
      if (client.id == clientId) {
        final value = client.name.trim();
        if (value.isNotEmpty) return value.toLowerCase();
      }
    }
    return _invoiceFallbackClientName(invoice, l).toLowerCase();
  }

  bool _hasUnknownDraftClient(
    Invoice invoice,
    GroupClient client,
    AppLocalizations l,
  ) {
    final normalizedStatus = (invoice.status ?? '').trim().toLowerCase();
    final isDraft =
        normalizedStatus.isEmpty || normalizedStatus.contains('draft');
    if (!isDraft) return false;
    return client.name.trim().toLowerCase() ==
        l.unknownClient.trim().toLowerCase();
  }

  String _seriesIdOf(Map<String, dynamic> series) =>
      (series['_id'] ?? series['id'] ?? '').toString().trim();

  String _seriesClientName(Map<String, dynamic> series, AppLocalizations l) {
    final candidates = <dynamic>[
      series['clientName'],
      series['clientDisplayName'],
      series['billingName'],
      (series['clientSnapshot'] is Map)
          ? (series['clientSnapshot'] as Map)['legalName']
          : null,
      (series['client'] is Map) ? (series['client'] as Map)['name'] : null,
      (series['clientId'] is Map) ? (series['clientId'] as Map)['name'] : null,
    ];
    for (final candidate in candidates) {
      final value = candidate?.toString().trim() ?? '';
      if (value.isNotEmpty) return value;
    }
    return l.unknownClient;
  }

  String _seriesLabel(Map<String, dynamic> series) {
    final candidates = <dynamic>[
      series['name'],
      series['title'],
      series['label'],
      series['seriesName'],
      series['description'],
    ];
    for (final candidate in candidates) {
      final value = candidate?.toString().trim() ?? '';
      if (value.isNotEmpty) return value;
    }
    return 'Regla sin nombre';
  }

  String? _seriesFrequencyLabel(Map<String, dynamic> series) {
    final every = series['every'];
    final unit = series['unit']?.toString().trim() ??
        series['frequency']?.toString().trim() ??
        series['intervalUnit']?.toString().trim() ??
        '';
    if (every is num && unit.isNotEmpty) {
      return 'Cada ${every.toInt()} $unit';
    }
    if (unit.isNotEmpty) return unit;
    return null;
  }

  Future<void> _openRecurringDraftDebugDialog(
    BuildContext context,
    Invoice invoice,
  ) =>
      _InvoiceListDialogs(this)
          ._openRecurringDraftDebugDialog(context, invoice);

  String _invoiceMonthLabel(DateTime dt, bool isSpanish) {
    const es = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    const en = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    return '${(isSpanish ? es : en)[dt.month - 1]} ${dt.year}';
  }

  Future<void> _pickCustomDateRange() async {
    final now = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      initialDateRange: _fromDate == null || _toDate == null
          ? null
          : DateTimeRange(start: _fromDate!, end: _toDate!),
      firstDate: DateTime(now.year - 10),
      lastDate: DateTime(now.year + 5),
      builder: hexoraCompactDateRangePickerBuilder,
    );
    if (picked == null) return;
    setState(() {
      _fromDate = picked.start;
      _toDate = picked.end;
      _quickRange = DateQuickRange.custom;
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  Map<String, dynamic> _summaryFromInvoices(
    List<Invoice> invoices, {
    bool outstandingOnly = false,
  }) {
    num subtotal = 0;
    num taxTotal = 0;
    num total = 0;
    var mismatchCount = 0;
    for (final invoice in invoices) {
      final invoiceSubtotal = (invoice.subtotal ?? 0).toDouble();
      final invoiceTax = (invoice.taxTotal ?? 0).toDouble();
      final invoiceTotal = (invoice.total ?? 0).toDouble();
      final status = (invoice.paymentStatus ?? 'unpaid').toLowerCase();
      final paidAmount = !outstandingOnly
          ? 0.0
          : status == 'paid'
              ? invoiceTotal
              : ((invoice.paidAmount ?? 0).toDouble()).clamp(0, invoiceTotal);
      final outstanding = (invoiceTotal - paidAmount).clamp(0, invoiceTotal);
      final ratio = invoiceTotal > 0 ? outstanding / invoiceTotal : 0.0;
      subtotal += invoiceSubtotal * ratio;
      taxTotal += invoiceTax * ratio;
      total += outstanding;
      if (_hasFinancialMismatch(invoice)) {
        mismatchCount++;
      }
    }
    return {
      'count': invoices.length,
      'subtotal': subtotal,
      'taxTotal': taxTotal,
      'total': total,
      'mismatchCount': mismatchCount,
    };
  }

  bool _hasFinancialMismatch(Invoice invoice) {
    final subtotal = invoice.subtotal;
    final tax = invoice.taxTotal;
    final total = invoice.total;
    return subtotal != null &&
        tax != null &&
        total != null &&
        (subtotal + tax - total).abs() > 0.02;
  }

  String? _financialMismatchTooltip(
    Invoice invoice,
    AppLocalizations l,
  ) {
    if (!_hasFinancialMismatch(invoice)) return null;
    final subtotal = invoice.subtotal!;
    final tax = invoice.taxTotal!;
    final total = invoice.total!;
    final difference = total - (subtotal + tax);
    final money = NumberFormat.currency(
      locale: l.localeName,
      symbol: '€',
      decimalDigits: 2,
    );
    final isSpanish = l.localeName.toLowerCase().startsWith('es');
    return isSpanish
        ? 'Base + IVA no coincide con el total. '
            'Base: ${money.format(subtotal)} · IVA: ${money.format(tax)} · '
            'Total: ${money.format(total)} · Diferencia: ${money.format(difference)}'
        : 'Taxable base + VAT does not match the total. '
            'Base: ${money.format(subtotal)} · VAT: ${money.format(tax)} · '
            'Total: ${money.format(total)} · Difference: ${money.format(difference)}';
  }

  void _toggleMismatchOnly() => setState(() {
        _mismatchOnly = !_mismatchOnly;
      });

  String _invoiceClientDisplayName(Invoice invoice, AppLocalizations l) =>
      _resolveInvoiceClient(invoice, widget.clients, l).name.trim();

  String _normalizedClientName(Invoice invoice, AppLocalizations l) =>
      _invoiceClientDisplayName(invoice, l).toLowerCase();

  String _clientFilterLabel(
    String normalizedName,
    List<Invoice> invoices,
    AppLocalizations l,
  ) {
    for (final invoice in invoices) {
      if (_normalizedClientName(invoice, l) == normalizedName) {
        return _invoiceClientDisplayName(invoice, l);
      }
    }
    return normalizedName;
  }

  String _normalizedLifecycleStatus(Invoice invoice) {
    final raw = (invoice.status ?? '').trim().toLowerCase();
    if (raw.contains('cancel')) return 'cancelled';
    if (raw.contains('rectif')) return 'rectified';
    if (invoice.isDraft) return 'draft';
    return 'issued';
  }

  String _normalizedPaymentStatus(Invoice invoice) {
    final raw = (invoice.paymentStatus ?? '').trim().toLowerCase();
    return switch (raw) {
      'paid' => 'paid',
      'partial' => 'partial',
      'unpaid' || 'overdue' => 'unpaid',
      _ => 'unknown',
    };
  }

  void _setInvoiceNumberQueryDebounced(String value) {
    _invoiceSearchDebounce?.cancel();
    // This filter runs against the already-loaded invoice list. Applying it
    // immediately avoids losing the last characters when the filter dialog is
    // dismissed before a debounce timer fires.
    if (mounted) setState(() => _invoiceNumberQuery = value.trim());
  }

  void _setGlobalSearchDebounced(String value) {
    _globalSearchDebounce?.cancel();
    _globalSearchDebounce = Timer(const Duration(milliseconds: 280), () {
      if (mounted) setState(() => _searchText = value);
    });
  }

  void _applyColumnSort(_InvoiceColumnSort value, InvoiceSortDir direction) {
    setState(() {
      _columnSort = value;
      _columnSortDir = direction;
    });
  }

  // ignore: unused_element
  void _clearColumnFilters() {
    _invoiceSearchDebounce?.cancel();
    _globalSearchDebounce?.cancel();
    setState(() {
      _searchText = '';
      _invoiceNumberQuery = '';
      _selectedClientNames = {};
      _selectedLifecycleStatuses = {};
      _selectedDeliveryStatuses = {};
      _selectedPaymentStatuses = {};
      _baseRange = const _InvoiceAmountRange();
      _vatRange = const _InvoiceAmountRange();
      _totalRange = const _InvoiceAmountRange();
      _mismatchOnly = false;
      _fromDate = null;
      _toDate = null;
      _quickRange = DateQuickRange.none;
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  /// Clears column filters while intentionally preserving the global search.
  /// This keeps the two filtering layers independent and lets users refine a
  /// search without having to type it again.
  void _clearOnlyColumnFilters() {
    _invoiceSearchDebounce?.cancel();
    setState(() {
      _invoiceNumberQuery = '';
      _selectedClientNames = {};
      _selectedLifecycleStatuses = {};
      _selectedDeliveryStatuses = {};
      _selectedPaymentStatuses = {};
      _baseRange = const _InvoiceAmountRange();
      _vatRange = const _InvoiceAmountRange();
      _totalRange = const _InvoiceAmountRange();
      _mismatchOnly = false;
      _fromDate = null;
      _toDate = null;
      _quickRange = DateQuickRange.none;
      _duplicateFilter = 'all';
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  @override
  Widget build(BuildContext context) => _InvoiceListLayout(this).build(context);

  void _setRangeDays(int days) {
    final now = DateTime.now();
    setState(() {
      _toDate = now;
      _fromDate = now.subtract(Duration(days: days - 1));
      _quickRange = DateQuickRange.month;
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  void _setRangeMonths(int months) {
    final now = DateTime.now();
    setState(() {
      _toDate = now;
      _fromDate = DateTime(now.year, now.month - (months - 1), now.day);
      _quickRange = DateQuickRange.quarter;
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  void _setRangeYear() {
    final now = DateTime.now();
    setState(() {
      _toDate = now;
      _fromDate = DateTime(now.year - 1, now.month, now.day + 1);
      _quickRange = DateQuickRange.custom;
    });
    _notifyDateFilterChanged();
    _refreshFilteredData();
  }

  // Keep State.setState calls on the existing lifecycle owner.
  void _updateInvoiceListState(VoidCallback action) => setState(action);
}
