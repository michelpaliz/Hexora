import 'package:hexora/presentation/shared/widgets/hexora_section_tabs.dart';
import 'package:intl/intl.dart';
import 'package:hexora/presentation/shared/widgets/documents/mobile_document_card.dart';
import 'group_invoices/mobile/mobile_client_search_list.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_detail_page.dart';
import 'package:hexora/presentation/shared/widgets/mobile_section_tabs.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'dart:convert';
import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user_preferences.dart';
import 'package:hexora/models/invoice/billing_profile.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/models/presupuesto/presupuesto_kind.dart';
import 'package:hexora/presentation/shared/downloads/download_jobs_store.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/invoicing/invoice_link_events.dart';
import 'package:hexora/services/invoicing/filtered_invoices_excel.dart';
import 'package:hexora/services/presupuestos/presupuestos_api.dart';
import 'package:hexora/services/invoicing/invoice_lines_api.dart';
import 'package:hexora/services/receipts/receipts_api.dart';
import 'package:hexora/services/shared/content_disposition.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/services/vat/vat_summary_api.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/invoice_editor_mobile_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/invoice_editor_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/sections/invoice_editor_pdf.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_details_sheet/invoice_detail_sheet.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/pdf_preview_launcher.dart'
    as pdf_launcher;
import 'package:hexora/presentation/screens/workspace/sections/expenses/upload/expense_upload_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/expenses/import_history/expense_import_history_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/prompt_clipboard_helper.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/invoice_issue_error_message.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/billing_profile_inline_editor.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/client_classifications_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/clients_view/client_contracts_tab.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/clients_view/client_invoice_comparison_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_clients_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_emails_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/invoice_sends_screen.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_invoices_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/views/presupuestos_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/expenses/audit/expense_vat_audit_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/invoice_accountant_compare_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/invoice_vat_audit_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/conversion/presupuesto_invoice_conversion_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/documents/presupuesto_document_workspace.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/invoice_sort_query.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_side_menu.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/views/group_receipts_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/invoice_row_item.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/widgets/receipt_detail_card.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/widgets/receipt_list_item.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/widgets/receipt_delivery_dialog.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/utils/receipt_delivery_utils.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/vat_summary_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/editor/receipt_editor_wizard_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/recurring_invoices_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/recurring/recurring_receipts_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/client_classification_store.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/sheets/add_client_sheet/add_client_sheet.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/widgets/client_classification_manager_dialog.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/widgets/common_views.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/services/right_panel_services_inline.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_scope.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/presentation/shared/widgets/folder_panel.dart';
import 'package:hexora/presentation/shared/widgets/hexora_menu_content_transition.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_split_view.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_workspace_chrome.dart';
import 'package:hexora/navigation/shell/hexora_app_shell.dart'
    show HexoraBreadcrumb;
import 'package:hexora/presentation/shared/widgets/feedback/snack_helper.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:provider/provider.dart';

part 'group_invoices/group_invoices_view.dart';
part 'group_invoices/view/group_invoices_content.dart';
part 'group_invoices/mobile/invoices_mobile_view.dart';

typedef InvoicesWorkspaceOpener = void Function({
  required String initialMenu,
  String? initialInvoiceId,
  String? initialReceiptId,
  String? initialBudgetId,
  String? tabTitle,
});

class _IncomeLoadAttempt<T> {
  const _IncomeLoadAttempt.success(this.value) : error = null;
  const _IncomeLoadAttempt.failure(this.error) : value = null;

  final T? value;
  final Object? error;
  bool get succeeded => error == null;
}

class GroupInvoicesRouteArgs {
  const GroupInvoicesRouteArgs({
    required this.group,
    this.initialMenu,
    this.initialInvoiceId,
    this.initialReceiptId,
    this.initialBudgetId,
  });

  final Group group;
  final String? initialMenu;
  final String? initialInvoiceId;
  final String? initialReceiptId;
  final String? initialBudgetId;
}

class GroupInvoicesScreen extends StatefulWidget {
  final Group group;
  final bool embedded;
  final String? initialMenu;
  final String? initialInvoiceId;
  final String? initialReceiptId;
  final String? initialBudgetId;
  final InvoicesWorkspaceOpener? onOpenWorkspace;

  const GroupInvoicesScreen({
    super.key,
    required this.group,
    this.embedded = false,
    this.initialMenu,
    this.initialInvoiceId,
    this.initialReceiptId,
    this.initialBudgetId,
    this.onOpenWorkspace,
  });

  @override
  State<GroupInvoicesScreen> createState() => _GroupInvoicesScreenState();
}

class _GroupInvoicesScreenState extends State<GroupInvoicesScreen> {
  VoidCallbackHandle? _invoiceLinkSubscription;
  // Shared callbacks return here so the owning State controls its lifecycle.
  void _updateView(VoidCallback change) {
    if (!mounted) return;
    if (SchedulerBinding.instance.schedulerPhase ==
        SchedulerPhase.persistentCallbacks) {
      // Child disposal can clear toolbar actions while the tree is locked.
      // Apply the change in order, but wait until finalization ends to rebuild.
      change();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) setState(() {});
      });
      return;
    }
    setState(change);
  }

  final _invoicesApi = InvoicesApi();
  final _billingApi = BillingProfileApi();
  final _clientsApi = ClientsApi();
  final _receiptsApi = ReceiptsApi();
  final _vatApi = VatSummaryApi();
  final _linesApi = InvoiceLinesApi();

  bool canEditIssuedInvoices(BuildContext context) {
    final userId = context.read<UserDomain?>()?.user?.id;
    if (userId == null || userId.trim().isEmpty) return false;
    final role = widget.group.ownerId == userId
        ? 'owner'
        : widget.group.userRoles[userId];
    return role == 'owner' || role == 'admin' || role == 'co-admin';
  }

  List<Invoice> _invoices = [];
  List<Invoice> _drafts = [];
  List<Receipt> _receipts = [];
  List<Receipt> _receiptDrafts = [];
  BillingProfile? _billingProfile;
  List<GroupClient> _clients = [];
  GroupClient? _selectedClient;

  GroupClient? _defaultClient(
    List<GroupClient> clients, {
    String? preferredId,
  }) {
    if (preferredId != null) {
      for (final client in clients) {
        if (client.id == preferredId) return client;
      }
    }
    for (final client in clients) {
      if (client.isActive != false) return client;
    }
    return clients.isEmpty ? null : clients.first;
  }

  /// Client form shown in the clients view's right panel instead of a sheet.
  /// [_inlineClientEditing] is null while creating a new client.
  bool _inlineClientEditorOpen = false;
  GroupClient? _inlineClientEditing;
  Invoice? _selectedInvoice;
  Receipt? _selectedReceipt;
  String? _recurringSeriesToOpen;
  RecurringInvoicesActions? _recurringInvoiceActions;
  RecurringReceiptsActions? _recurringReceiptActions;
  String _menuBeforeInvoiceEditor = 'clients';
  String _menuBeforeReceiptEditor = 'receipts';
  String? _invoiceEditorClientId;
  Invoice? _invoiceEditorInvoice;
  bool _inlineInvoiceEditorUnsaved = false;
  bool _inlineReceiptEditorUnsaved = false;
  bool _budgetEditorUnsaved = false;
  String? _receiptEditorClientId;
  Receipt? _receiptEditorReceipt;
  GlobalKey<ExpenseUploadScreenState>? _expensesListKey;
  GlobalKey<ExpenseUploadScreenState> get _safeExpensesListKey =>
      _expensesListKey ??= GlobalKey<ExpenseUploadScreenState>();

  bool _loading = true;
  bool _supportingDataLoading = true;
  String? _error;
  final bool _busyProfile = false;
  bool _disableReceiptPreviewInteraction = false;
  int _receiptListTabIndex = 1;
  final ValueNotifier<DocumentViewMode?> _receiptSplitModeNotifier =
      ValueNotifier<DocumentViewMode?>(null);
  final Set<String> _updatingReceiptDeliveryIds = <String>{};
  String _selectedMenu = 'invoices_issued';
  bool _businessExpanded = false;
  bool _facturacionExpanded = false;
  bool _gastosExpanded = false;
  bool _impuestosExpanded = false;
  bool _informesExpanded = false;
  bool _clientsExpanded = false;
  bool _invoiceSideMenuCollapsed = false;
  InvoiceSortState? _invoiceSortState;
  bool? _sortingInvoices;
  bool _openingDraft = false;
  bool _downloadingAllPdfs = false;
  bool _loadingInvoiceZipDownloads = false;
  bool _exportingInvoiceConcepts = false;
  bool _exportingInvoiceRegister = false;
  bool _confirmingIssueAllDrafts = false;
  bool? _issuingAllDrafts = false;
  bool? _refreshingClientsSection = false;
  int _classificationViewRefreshTick = 0;
  int _invoiceEditorSession = 0;
  int _receiptEditorSession = 0;
  int _loadRevision = 0;
  String? _budgetEditorBudgetId;
  List<InvoiceZipDownload> _invoiceZipDownloads = const [];
  late String? _pendingInitialInvoiceId;
  late String? _pendingInitialReceiptId;

  InvoiceSortState get _effectiveInvoiceSortState =>
      _invoiceSortState ??
      const InvoiceSortState(by: InvoiceSortBy.date, dir: InvoiceSortDir.desc);

  bool get _effectiveSortingInvoices => _sortingInvoices ?? false;

  void _toggleInvoiceSideMenuCollapsed() {
    setState(() {
      _invoiceSideMenuCollapsed = !_invoiceSideMenuCollapsed;
    });
  }

  @override
  void initState() {
    super.initState();
    _invoiceLinkSubscription = InvoiceLinkEvents.instance.subscribe(
      widget.group.id,
      _handleInvoiceLinkChanged,
    );
    _pendingInitialInvoiceId = _normalizedEntityId(widget.initialInvoiceId);
    _pendingInitialReceiptId = _normalizedEntityId(widget.initialReceiptId);
    if (widget.initialMenu != null && widget.initialMenu!.trim().isNotEmpty) {
      _selectedMenu = widget.initialMenu!.trim();
    }
    if (_selectedMenu == 'invoice_editor') {
      _menuBeforeInvoiceEditor = 'invoices_drafts';
    }
    _syncInitialMenuExpansion();
    _loadAll();
    Future.microtask(_refreshInvoiceZipDownloads);
  }

  @override
  void didUpdateWidget(covariant GroupInvoicesScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id) return;

    _invoiceLinkSubscription?.dispose();
    _invoiceLinkSubscription = InvoiceLinkEvents.instance.subscribe(
      widget.group.id,
      _handleInvoiceLinkChanged,
    );
    _loadRevision++;
    _invoices = [];
    _drafts = [];
    _receipts = [];
    _receiptDrafts = [];
    _billingProfile = null;
    _clients = [];
    _selectedClient = null;
    _selectedInvoice = null;
    _selectedReceipt = null;
    _invoiceEditorClientId = null;
    _invoiceEditorInvoice = null;
    _receiptEditorClientId = null;
    _receiptEditorReceipt = null;
    _inlineInvoiceEditorUnsaved = false;
    _inlineReceiptEditorUnsaved = false;
    _pendingInitialInvoiceId = _normalizedEntityId(widget.initialInvoiceId);
    _pendingInitialReceiptId = _normalizedEntityId(widget.initialReceiptId);
    _selectedMenu = widget.initialMenu?.trim().isNotEmpty == true
        ? widget.initialMenu!.trim()
        : 'invoices_issued';
    _invoiceEditorSession++;
    _receiptEditorSession++;
    _syncInitialMenuExpansion();
    _setWorkspaceDirty(false);
    _loadAll();
  }

  void _handleInvoiceLinkChanged() {
    if (!mounted || _loading || _sortingInvoices == true) return;
    // Keep the current invoice filters and selection while replacing the
    // server-backed invoice collections with their latest linked totals.
    unawaited(_refreshInvoiceListsOnly());
  }

  void _syncInitialMenuExpansion() {
    final menu = _selectedMenu;
    _clientsExpanded = menu == 'clients' ||
        menu == 'client_classifications' ||
        menu == 'client_invoice_stats' ||
        menu == 'clients_flow' ||
        menu == 'operations';
    _facturacionExpanded = true;
    _businessExpanded = menu.startsWith('budgets');
    _informesExpanded = menu == 'receipts' ||
        menu == 'receipt_editor' ||
        menu == 'recurring_receipts';
    if (!_clientsExpanded &&
        !_facturacionExpanded &&
        !_businessExpanded &&
        !_informesExpanded) {
      _clientsExpanded = true;
    }
  }

  String? _normalizedEntityId(String? value) {
    final trimmed = value?.trim();
    if (trimmed == null || trimmed.isEmpty) return null;
    return trimmed;
  }

  bool _isInvoiceMenu(String menu) {
    return menu == 'invoices' ||
        menu == 'invoices_issued' ||
        menu == 'invoices_drafts';
  }

  bool _canRenderWhileSupportingDataLoads(String menu) {
    return _isInvoiceMenu(menu) || menu == 'receipts';
  }

  void _openExpenseForEdit(String expenseId) {
    final trimmedId = expenseId.trim();
    if (trimmedId.isEmpty) return;
    setState(() => _selectedMenu = 'expenses_list');
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _safeExpensesListKey.currentState?.openExpenseEditorById(trimmedId);
    });
  }

  void _openDraftBudgetEditor(String budgetId) {
    final trimmedId = budgetId.trim();
    if (trimmedId.isEmpty) return;
    if (widget.embedded && kIsWeb && widget.onOpenWorkspace != null) {
      widget.onOpenWorkspace!(
        initialMenu: 'budgets_new',
        initialBudgetId: trimmedId,
      );
      return;
    }
    setState(() {
      _budgetEditorBudgetId = trimmedId;
      _selectedMenu = 'budgets_new';
    });
  }

  void _closeBudgetEditorToList() {
    setState(() {
      _budgetEditorBudgetId = null;
      _budgetEditorUnsaved = false;
      _selectedMenu = 'budgets_list';
    });
    _setWorkspaceDirty(false);
  }

  void _setWorkspaceDirty(bool dirty) {
    WorkspaceTabScope.maybeOf(context)?.setDirty(dirty: dirty);
  }

  void _applyPendingInitialSelections({Invoice? hydratedInvoice}) {
    final pendingInvoiceId = _pendingInitialInvoiceId;
    if (pendingInvoiceId != null) {
      Invoice? target = hydratedInvoice?.id.trim() == pendingInvoiceId
          ? hydratedInvoice
          : null;
      if (target == null) {
        for (final invoice in <Invoice>[..._drafts, ..._invoices]) {
          if (invoice.id.trim() == pendingInvoiceId) {
            target = invoice;
            break;
          }
        }
      }
      if (target != null) {
        _selectedInvoice = target;
        final openingEditor = _selectedMenu == 'invoice_editor';
        if (openingEditor) {
          _invoiceEditorClientId = target.clientId;
          _invoiceEditorInvoice = target;
          _invoiceEditorSession++;
        }
        if (!openingEditor && !_isInvoiceMenu(_selectedMenu)) {
          _selectedMenu = _drafts.any((draft) => draft.id == target!.id)
              ? 'invoices_drafts'
              : 'invoices_issued';
        }
        _pendingInitialInvoiceId = null;
      }
    }

    final pendingReceiptId = _pendingInitialReceiptId;
    if (pendingReceiptId != null) {
      Receipt? target;
      for (final receipt in <Receipt>[..._receiptDrafts, ..._receipts]) {
        if (receipt.id.trim() == pendingReceiptId) {
          target = receipt;
          break;
        }
      }
      if (target != null) {
        _selectedReceipt = target;
        if (_selectedMenu == 'receipt_editor') {
          _receiptEditorClientId = target.clientId;
          _receiptEditorReceipt = target;
          _receiptEditorSession++;
        }
        _receiptListTabIndex =
            _receiptDrafts.any((r) => r.id == target!.id) ? 0 : 1;
        // A workspace tab opened specifically to edit a receipt must remain
        // in the editor. Previously this always redirected the freshly opened
        // `receipt_editor` tab back to the receipt list after hydration.
        if (_selectedMenu != 'receipt_editor') {
          _selectedMenu = 'receipts';
        }
        _pendingInitialReceiptId = null;
      }
    }
  }

  (String?, String?) _invoiceSortParams() {
    final qp = invoiceSortToQuery(_effectiveInvoiceSortState);
    return (qp.sortBy, qp.sortDir);
  }

  void _mergeUnnumberedReceiptDraft(Receipt? receipt) {
    if (!mounted || receipt == null) return;
    if (receipt.groupId != widget.group.id) return;
    if (_receiptDrafts.any((item) => item.id == receipt.id)) return;
    setState(() {
      _receipts.removeWhere((item) => item.id == receipt.id);
      _receiptDrafts.insert(0, receipt);
      _selectedReceipt ??= receipt;
    });
  }

  Future<void> _loadAll({
    bool sortingInvoices = false,
    bool emitErrorSnack = false,
  }) async {
    final groupId = widget.group.id;
    final loadRevision = ++_loadRevision;
    if (sortingInvoices) {
      setState(() => _sortingInvoices = true);
    } else {
      setState(() {
        _loading = true;
        _supportingDataLoading = true;
        _error = null;
      });
    }
    var supportingDataContinuesInBackground = false;
    try {
      final (sortBy, sortDir) = _invoiceSortParams();
      final previousSelectedClientId = _selectedClient?.id;
      final canRevealInvoiceLandingEarly = !sortingInvoices &&
          _isInvoiceMenu(_selectedMenu) &&
          _pendingInitialInvoiceId == null &&
          _pendingInitialReceiptId == null;
      if (canRevealInvoiceLandingEarly) {
        await _loadInvoiceLandingProgressively(
          groupId: groupId,
          loadRevision: loadRevision,
          sortBy: sortBy,
          sortDir: sortDir,
          previousSelectedClientId: previousSelectedClientId,
        );
        supportingDataContinuesInBackground = true;
        return;
      }
      final canRevealReceiptLandingEarly = !sortingInvoices &&
          _selectedMenu == 'receipts' &&
          _pendingInitialInvoiceId == null &&
          _pendingInitialReceiptId == null;
      if (canRevealReceiptLandingEarly) {
        await _loadReceiptLandingProgressively(
          groupId: groupId,
          loadRevision: loadRevision,
          sortBy: sortBy,
          sortDir: sortDir,
          previousSelectedClientId: previousSelectedClientId,
        );
        supportingDataContinuesInBackground = true;
        return;
      }
      // The compatibility lookup is independent from the primary invoice,
      // receipt, client, and billing requests. Start it at the same time so
      // it does not add another serial network wait to the first render.
      final unnumberedDraftFuture = () async {
        try {
          final lookup = await _receiptsApi.lookupUnnumberedDraft(
            groupId: groupId,
          );
          var receipt = lookup.receipt;
          final lookupId = (lookup.existingReceiptId ?? '').trim();
          if (lookup.exists && receipt == null && lookupId.isNotEmpty) {
            receipt = await _receiptsApi.getById(lookupId);
          }
          return receipt;
        } catch (_) {
          // Non-blocking fallback for deployments where the draft list
          // endpoint omits the current unnumbered receipt.
          return null;
        }
      }();
      final pendingInvoiceId = _pendingInitialInvoiceId;
      final initialInvoiceFuture = () async {
        if (_selectedMenu != 'invoice_editor' || pendingInvoiceId == null) {
          return null;
        }
        try {
          var invoice = await _invoicesApi.getById(pendingInvoiceId);
          if (invoice.groupId != groupId) {
            throw StateError('Invoice does not belong to this business');
          }
          if (invoice.lines.isEmpty) {
            final lines = await _linesApi.list(pendingInvoiceId);
            if (lines.isNotEmpty) {
              invoice = invoice.copyWith(lines: lines);
            }
          }
          return invoice;
        } catch (_) {
          // The list result remains a safe fallback when detail hydration is
          // temporarily unavailable. The editor must still be reachable.
          return null;
        }
      }();
      final results = await Future.wait([
        _clientsApi.list(
          groupId: groupId,
          active: null,
          includeCurrentMonthInvoiceFlag: true,
        ),
        _invoicesApi.listByGroup(
          groupId,
          status: 'issued',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
        _invoicesApi.listByGroup(
          groupId,
          status: 'draft',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
        _receiptsApi.list(
          groupId: groupId,
          status: 'issued',
        ),
        _receiptsApi.list(
          groupId: groupId,
          status: 'draft',
        ),
        _billingApi.getByGroup(groupId),
      ]);
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      final issuedReceipts = List<Receipt>.from(
        (results[3] as List<Receipt>)
            .where((receipt) => receipt.groupId == groupId),
      );
      final draftReceipts = List<Receipt>.from(
        (results[4] as List<Receipt>)
            .where((receipt) => receipt.groupId == groupId),
      );
      final needsUnnumberedDraftImmediately =
          _selectedMenu == 'receipts' || _selectedMenu == 'receipt_editor';
      final unnumberedDraft =
          needsUnnumberedDraftImmediately ? await unnumberedDraftFuture : null;
      if (unnumberedDraft != null &&
          unnumberedDraft.groupId == groupId &&
          !draftReceipts.any((item) => item.id == unnumberedDraft.id)) {
        draftReceipts.insert(0, unnumberedDraft);
      }
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      final draftIds = draftReceipts.map((receipt) => receipt.id).toSet();
      issuedReceipts.removeWhere(
        (receipt) => draftIds.contains(receipt.id),
      );
      final hydratedInitialInvoice = await initialInvoiceFuture;
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      setState(() {
        _clients = List<GroupClient>.from(
          (results[0] as List<GroupClient>)
              .where((client) => client.groupId == groupId),
          growable: true,
        );
        _invoices = List<Invoice>.from(
          (results[1] as List<Invoice>)
              .where((invoice) => invoice.groupId == groupId),
          growable: true,
        );
        _drafts = List<Invoice>.from(
          (results[2] as List<Invoice>)
              .where((invoice) => invoice.groupId == groupId),
          growable: true,
        );
        _receipts = List<Receipt>.from(
          issuedReceipts,
          growable: true,
        );
        _receiptDrafts = List<Receipt>.from(
          draftReceipts,
          growable: true,
        );
        final loadedBillingProfile = results[5] as BillingProfile?;
        _billingProfile = loadedBillingProfile?.groupId == groupId
            ? loadedBillingProfile
            : null;
        _selectedClient = _defaultClient(
          _clients,
          preferredId: previousSelectedClientId,
        );
        if (_selectedInvoice != null) {
          final stillExists =
              _invoices.any((i) => i.id == _selectedInvoice!.id) ||
                  _drafts.any((i) => i.id == _selectedInvoice!.id);
          if (!stillExists) _selectedInvoice = null;
        }
        _selectedInvoice ??= _drafts.isNotEmpty
            ? _drafts.first
            : (_invoices.isNotEmpty ? _invoices.first : null);

        if (_selectedReceipt != null) {
          final selectedId = _selectedReceipt!.id;
          _selectedReceipt = null;
          for (final receipt in [..._receipts, ..._receiptDrafts]) {
            if (receipt.id == selectedId) {
              _selectedReceipt = receipt;
              break;
            }
          }
        }
        _selectedReceipt ??= _receipts.isNotEmpty
            ? _receipts.first
            : (_receiptDrafts.isNotEmpty ? _receiptDrafts.first : null);
        _applyPendingInitialSelections(
          hydratedInvoice: hydratedInitialInvoice,
        );
      });
      if (!needsUnnumberedDraftImmediately) {
        unawaited(
          unnumberedDraftFuture.then(_mergeUnnumberedReceiptDraft),
        );
      }
    } catch (e) {
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      final message = e.toString();
      if (emitErrorSnack && mounted) {
        showErrorSnack(context, message);
      }
      if (!sortingInvoices) {
        setState(() => _error = message);
      }
    } finally {
      if (_isCurrentInvoiceLoad(groupId, loadRevision)) {
        if (sortingInvoices) {
          setState(() => _sortingInvoices = false);
        } else {
          setState(() {
            _loading = false;
            if (!supportingDataContinuesInBackground) {
              _supportingDataLoading = false;
            }
          });
        }
      }
    }
  }

  Future<_IncomeLoadAttempt<T>> _captureIncomeLoad<T>(Future<T> future) async {
    try {
      return _IncomeLoadAttempt<T>.success(await future);
    } catch (error) {
      return _IncomeLoadAttempt<T>.failure(error);
    }
  }

  Future<void> _loadInvoiceLandingProgressively({
    required String groupId,
    required int loadRevision,
    required String? sortBy,
    required String? sortDir,
    required String? previousSelectedClientId,
  }) async {
    // Fetch only the requested collection before first paint. Starting every
    // Income request here made the primary list compete for browser and server
    // capacity with data that is not needed to render the landing page.
    final primaryShowsDrafts = _selectedMenu == 'invoices_drafts';
    final primaryInvoices = await _invoicesApi.listByGroup(
      groupId,
      status: primaryShowsDrafts ? 'draft' : 'issued',
      sortBy: sortBy,
      sortDir: sortDir,
    );
    if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
    setState(() {
      if (primaryShowsDrafts) {
        _drafts = List<Invoice>.from(primaryInvoices, growable: true);
      } else {
        _invoices = List<Invoice>.from(primaryInvoices, growable: true);
      }
      final selectedId = _selectedInvoice?.id;
      if (selectedId != null &&
          !_invoices.any((invoice) => invoice.id == selectedId) &&
          !_drafts.any((invoice) => invoice.id == selectedId)) {
        _selectedInvoice = null;
      }
      _selectedInvoice ??= _selectedMenu == 'invoices_drafts'
          ? (_drafts.isNotEmpty ? _drafts.first : null)
          : (_invoices.isNotEmpty
              ? _invoices.first
              : (_drafts.isNotEmpty ? _drafts.first : null));
      _loading = false;
    });

    // Let the usable invoice workspace paint before starting lower-priority
    // requests. They remain guarded by the same business/load revision.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      unawaited(_hydrateIncomeSupportingData(
        groupId: groupId,
        loadRevision: loadRevision,
        previousSelectedClientId: previousSelectedClientId,
        primaryShowsDrafts: primaryShowsDrafts,
        sortBy: sortBy,
        sortDir: sortDir,
      ));
    });
  }

  Future<void> _hydrateIncomeSupportingData({
    required String groupId,
    required int loadRevision,
    required String? previousSelectedClientId,
    required bool primaryShowsDrafts,
    required String? sortBy,
    required String? sortDir,
  }) async {
    final clientsFuture = _clientsApi.list(
      groupId: groupId,
      active: null,
      includeCurrentMonthInvoiceFlag: true,
    );
    final inactiveInvoicesFuture = _invoicesApi.listByGroup(
      groupId,
      status: primaryShowsDrafts ? 'issued' : 'draft',
      sortBy: sortBy,
      sortDir: sortDir,
    );
    final issuedReceiptsFuture = _receiptsApi.list(
      groupId: groupId,
      status: 'issued',
    );
    final draftReceiptsFuture = _receiptsApi.list(
      groupId: groupId,
      status: 'draft',
    );
    final billingProfileFuture = _billingApi.getByGroup(groupId);
    final unnumberedDraftFuture = () async {
      try {
        final lookup = await _receiptsApi.lookupUnnumberedDraft(
          groupId: groupId,
        );
        var receipt = lookup.receipt;
        final lookupId = (lookup.existingReceiptId ?? '').trim();
        if (lookup.exists && receipt == null && lookupId.isNotEmpty) {
          receipt = await _receiptsApi.getById(lookupId);
        }
        return receipt;
      } catch (_) {
        return null;
      }
    }();

    final inactiveInvoices = await _captureIncomeLoad(inactiveInvoicesFuture);
    final clients = await _captureIncomeLoad(clientsFuture);
    final issuedReceipts = await _captureIncomeLoad(issuedReceiptsFuture);
    final draftReceipts = await _captureIncomeLoad(draftReceiptsFuture);
    final billingProfile = await _captureIncomeLoad(billingProfileFuture);
    final unnumberedDraft = await unnumberedDraftFuture;
    if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;

    final errors = <Object>[
      if (!inactiveInvoices.succeeded) inactiveInvoices.error!,
      if (!clients.succeeded) clients.error!,
      if (!issuedReceipts.succeeded) issuedReceipts.error!,
      if (!draftReceipts.succeeded) draftReceipts.error!,
      if (!billingProfile.succeeded) billingProfile.error!,
    ];
    setState(() {
      if (inactiveInvoices.succeeded) {
        final loaded = List<Invoice>.from(
          inactiveInvoices.value!,
          growable: true,
        );
        if (primaryShowsDrafts) {
          _invoices = loaded;
        } else {
          _drafts = loaded;
        }
      }
      if (clients.succeeded) {
        _clients = List<GroupClient>.from(
          clients.value!.where((client) => client.groupId == groupId),
          growable: true,
        );
        _selectedClient = _defaultClient(
          _clients,
          preferredId: previousSelectedClientId,
        );
      }
      if (issuedReceipts.succeeded) {
        _receipts = List<Receipt>.from(
          issuedReceipts.value!,
          growable: true,
        );
      }
      if (draftReceipts.succeeded) {
        _receiptDrafts = List<Receipt>.from(
          draftReceipts.value!,
          growable: true,
        );
      }
      if (unnumberedDraft != null &&
          !_receiptDrafts.any((receipt) => receipt.id == unnumberedDraft.id)) {
        _receiptDrafts.insert(0, unnumberedDraft);
      }
      final draftIds = _receiptDrafts.map((receipt) => receipt.id).toSet();
      _receipts.removeWhere((receipt) => draftIds.contains(receipt.id));
      if (billingProfile.succeeded) {
        final loaded = billingProfile.value;
        _billingProfile = loaded?.groupId == groupId ? loaded : null;
      }
      _selectedReceipt ??= _receipts.isNotEmpty
          ? _receipts.first
          : (_receiptDrafts.isNotEmpty ? _receiptDrafts.first : null);
      _supportingDataLoading = false;
    });
    if (errors.isNotEmpty && mounted) {
      showErrorSnack(context, errors.first.toString());
    }
  }

  Future<void> _loadReceiptLandingProgressively({
    required String groupId,
    required int loadRevision,
    required String? sortBy,
    required String? sortDir,
    required String? previousSelectedClientId,
  }) async {
    final primaryShowsDrafts = _receiptListTabIndex == 0;
    final primaryReceipts = await _receiptsApi.list(
      groupId: groupId,
      status: primaryShowsDrafts ? 'draft' : 'issued',
    );
    if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
    setState(() {
      if (primaryShowsDrafts) {
        _receiptDrafts = List<Receipt>.from(primaryReceipts, growable: true);
      } else {
        _receipts = List<Receipt>.from(primaryReceipts, growable: true);
      }
      final selectedId = _selectedReceipt?.id;
      if (selectedId != null &&
          !_receipts.any((receipt) => receipt.id == selectedId) &&
          !_receiptDrafts.any((receipt) => receipt.id == selectedId)) {
        _selectedReceipt = null;
      }
      _selectedReceipt ??=
          primaryReceipts.isNotEmpty ? primaryReceipts.first : null;
      _loading = false;
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;
      unawaited(_hydrateReceiptSupportingData(
        groupId: groupId,
        loadRevision: loadRevision,
        previousSelectedClientId: previousSelectedClientId,
        primaryShowsDrafts: primaryShowsDrafts,
        sortBy: sortBy,
        sortDir: sortDir,
      ));
    });
  }

  Future<void> _hydrateReceiptSupportingData({
    required String groupId,
    required int loadRevision,
    required String? previousSelectedClientId,
    required bool primaryShowsDrafts,
    required String? sortBy,
    required String? sortDir,
  }) async {
    final clientsFuture = _clientsApi.list(
      groupId: groupId,
      active: null,
      includeCurrentMonthInvoiceFlag: true,
    );
    final issuedInvoicesFuture = _invoicesApi.listByGroup(
      groupId,
      status: 'issued',
      sortBy: sortBy,
      sortDir: sortDir,
    );
    final draftInvoicesFuture = _invoicesApi.listByGroup(
      groupId,
      status: 'draft',
      sortBy: sortBy,
      sortDir: sortDir,
    );
    final inactiveReceiptsFuture = _receiptsApi.list(
      groupId: groupId,
      status: primaryShowsDrafts ? 'issued' : 'draft',
    );
    final billingProfileFuture = _billingApi.getByGroup(groupId);
    final unnumberedDraftFuture = () async {
      try {
        final lookup = await _receiptsApi.lookupUnnumberedDraft(
          groupId: groupId,
        );
        var receipt = lookup.receipt;
        final lookupId = (lookup.existingReceiptId ?? '').trim();
        if (lookup.exists && receipt == null && lookupId.isNotEmpty) {
          receipt = await _receiptsApi.getById(lookupId);
        }
        return receipt;
      } catch (_) {
        return null;
      }
    }();

    final inactiveReceipts = await _captureIncomeLoad(inactiveReceiptsFuture);
    final clients = await _captureIncomeLoad(clientsFuture);
    final issuedInvoices = await _captureIncomeLoad(issuedInvoicesFuture);
    final draftInvoices = await _captureIncomeLoad(draftInvoicesFuture);
    final billingProfile = await _captureIncomeLoad(billingProfileFuture);
    final unnumberedDraft = await unnumberedDraftFuture;
    if (!_isCurrentInvoiceLoad(groupId, loadRevision)) return;

    final errors = <Object>[
      if (!inactiveReceipts.succeeded) inactiveReceipts.error!,
      if (!clients.succeeded) clients.error!,
      if (!issuedInvoices.succeeded) issuedInvoices.error!,
      if (!draftInvoices.succeeded) draftInvoices.error!,
      if (!billingProfile.succeeded) billingProfile.error!,
    ];
    setState(() {
      if (inactiveReceipts.succeeded) {
        final loaded = List<Receipt>.from(
          inactiveReceipts.value!,
          growable: true,
        );
        if (primaryShowsDrafts) {
          _receipts = loaded;
        } else {
          _receiptDrafts = loaded;
        }
      }
      if (unnumberedDraft != null &&
          !_receiptDrafts.any((receipt) => receipt.id == unnumberedDraft.id)) {
        _receiptDrafts.insert(0, unnumberedDraft);
      }
      final draftIds = _receiptDrafts.map((receipt) => receipt.id).toSet();
      _receipts.removeWhere((receipt) => draftIds.contains(receipt.id));
      if (clients.succeeded) {
        _clients = List<GroupClient>.from(
          clients.value!.where((client) => client.groupId == groupId),
          growable: true,
        );
        _selectedClient = _defaultClient(
          _clients,
          preferredId: previousSelectedClientId,
        );
      }
      if (issuedInvoices.succeeded) {
        _invoices = List<Invoice>.from(issuedInvoices.value!, growable: true);
      }
      if (draftInvoices.succeeded) {
        _drafts = List<Invoice>.from(draftInvoices.value!, growable: true);
      }
      if (billingProfile.succeeded) {
        final loaded = billingProfile.value;
        _billingProfile = loaded?.groupId == groupId ? loaded : null;
      }
      if (_selectedReceipt != null) {
        final selectedId = _selectedReceipt!.id;
        _selectedReceipt = null;
        for (final receipt in [..._receipts, ..._receiptDrafts]) {
          if (receipt.id == selectedId) {
            _selectedReceipt = receipt;
            break;
          }
        }
      }
      _selectedReceipt ??= _receiptListTabIndex == 0
          ? (_receiptDrafts.isNotEmpty
              ? _receiptDrafts.first
              : (_receipts.isNotEmpty ? _receipts.first : null))
          : (_receipts.isNotEmpty
              ? _receipts.first
              : (_receiptDrafts.isNotEmpty ? _receiptDrafts.first : null));
      _supportingDataLoading = false;
    });
    if (errors.isNotEmpty && mounted) {
      showErrorSnack(context, errors.first.toString());
    }
  }

  bool _isCurrentInvoiceLoad(String groupId, int loadRevision) {
    return mounted &&
        widget.group.id == groupId &&
        _loadRevision == loadRevision;
  }

  Future<void> _handleInvoiceSortBySelected(InvoiceSortBy by) async {
    final next = nextInvoiceSortState(_effectiveInvoiceSortState, by);
    if (next.by == _effectiveInvoiceSortState.by &&
        next.dir == _effectiveInvoiceSortState.dir) {
      return;
    }
    setState(() => _invoiceSortState = next);
    await _refreshInvoiceListsOnly(emitErrorSnack: true);
  }

  Future<void> _refreshInvoiceListsOnly({
    bool emitErrorSnack = false,
  }) async {
    setState(() => _sortingInvoices = true);
    try {
      final (sortBy, sortDir) = _invoiceSortParams();
      final results = await Future.wait([
        _invoicesApi.listByGroup(
          widget.group.id,
          status: 'issued',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
        _invoicesApi.listByGroup(
          widget.group.id,
          status: 'draft',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
      ]);
      if (!mounted) return;
      setState(() {
        _invoices = List<Invoice>.from(
          results[0],
          growable: true,
        );
        _drafts = List<Invoice>.from(
          results[1],
          growable: true,
        );
        final selectedInvoiceId = _selectedInvoice?.id;
        if (selectedInvoiceId != null) {
          Invoice? refreshedSelection;
          for (final invoice in [..._drafts, ..._invoices]) {
            if (invoice.id == selectedInvoiceId) {
              refreshedSelection = invoice;
              break;
            }
          }
          _selectedInvoice = refreshedSelection;
        }
        _selectedInvoice ??= _drafts.isNotEmpty
            ? _drafts.first
            : (_invoices.isNotEmpty ? _invoices.first : null);
      });
    } catch (e) {
      if (!mounted) return;
      if (emitErrorSnack) {
        showErrorSnack(context, e.toString());
      }
    } finally {
      if (mounted) setState(() => _sortingInvoices = false);
    }
  }

  Future<void> _refreshClientsSection() async {
    if (_refreshingClientsSection == true) return;
    setState(() => _refreshingClientsSection = true);
    try {
      final (sortBy, sortDir) = _invoiceSortParams();
      final previousSelectedClientId = _selectedClient?.id;
      final results = await Future.wait([
        _clientsApi.list(
          groupId: widget.group.id,
          active: null,
          includeCurrentMonthInvoiceFlag: true,
        ),
        _invoicesApi.listByGroup(
          widget.group.id,
          status: 'issued',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
        _invoicesApi.listByGroup(
          widget.group.id,
          status: 'draft',
          sortBy: sortBy,
          sortDir: sortDir,
        ),
      ]);
      if (!mounted) return;
      setState(() {
        _clients = List<GroupClient>.from(
          results[0] as List<GroupClient>,
          growable: true,
        );
        _invoices = List<Invoice>.from(
          results[1] as List<Invoice>,
          growable: true,
        );
        _drafts = List<Invoice>.from(
          results[2] as List<Invoice>,
          growable: true,
        );
        _selectedClient = _defaultClient(
          _clients,
          preferredId: previousSelectedClientId,
        );
        if (_selectedInvoice != null) {
          final stillExists =
              _invoices.any((i) => i.id == _selectedInvoice!.id) ||
                  _drafts.any((i) => i.id == _selectedInvoice!.id);
          if (!stillExists) _selectedInvoice = null;
        }
        _selectedInvoice ??= _drafts.isNotEmpty
            ? _drafts.first
            : (_invoices.isNotEmpty ? _invoices.first : null);
      });
    } catch (e) {
      if (!mounted) return;
      final message = e.toString().replaceFirst('Exception: ', '').trim();
      showErrorSnack(
          context, message.isEmpty ? 'Failed to refresh clients' : message);
    } finally {
      if (mounted) {
        setState(() => _refreshingClientsSection = false);
      }
    }
  }

  Future<void> _refreshExpensesListOnly() async {
    final listState = _safeExpensesListKey.currentState;
    if (listState == null) return;
    await listState.loadRecentUploads();
  }

  Future<void> _openClientClassificationManager() async {
    await showHexoraDialog<void>(
      context: context,
      builder: (_) => ClientClassificationManagerDialog(
        groupId: widget.group.id,
        clients: _clients,
      ),
    );
    if (!mounted) return;
    setState(() => _classificationViewRefreshTick++);
  }

  void _removeInvoiceFromLocalState(String invoiceId) {
    _invoices =
        _invoices.where((inv) => inv.id != invoiceId).toList(growable: true);
    _drafts =
        _drafts.where((inv) => inv.id != invoiceId).toList(growable: true);
    if (_selectedInvoice?.id == invoiceId) {
      _selectedInvoice = null;
    }
  }

  Future<void> _openCreateInvoice() async {
    if (widget.embedded && kIsWeb) {
      if (_clients.isEmpty || _selectedClient == null) {
        showInfoSnack(context, AppLocalizations.of(context)!.noClientsYet);
        return;
      }
      setState(() {
        _menuBeforeInvoiceEditor = _selectedMenu;
        _invoiceEditorClientId = _selectedClient?.id;
        _invoiceEditorInvoice = null;
        _invoiceEditorSession++;
        _selectedMenu = 'invoice_editor';
      });
      return;
    }
    if (_clients.isEmpty) {
      showInfoSnack(context, AppLocalizations.of(context)!.noClientsYet);
      return;
    }
    final isMobile = MediaQuery.sizeOf(context).width < 700;
    if (isMobile) {
      showInfoSnack(context,
          AppLocalizations.of(context)!.invoiceCreateMobileComingSoonSnack);
      return;
    }
    if (_selectedClient == null) {
      showInfoSnack(context, AppLocalizations.of(context)!.noClientsYet);
      return;
    }
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => InvoiceEditorScreen(
          group: widget.group,
          clients: _clients,
          initialClientId: _selectedClient?.id,
        ),
      ),
    );
    if (mounted && changed == true) _loadAll();
  }

  Future<void> _downloadFilteredInvoices(List<Invoice> invoices) async {
    final ids = invoices
        .map((inv) => inv.id.trim())
        .where((id) => id.isNotEmpty)
        .toList(growable: false);
    if (ids.isEmpty) {
      if (!mounted) return;
      showInfoSnack(context, AppLocalizations.of(context)!.noInvoicesYet);
      return;
    }
    try {
      final job = await _invoicesApi.queueInvoiceZipExport(
        groupId: widget.group.id,
        params: <String, String>{
          'groupId': widget.group.id,
          'invoiceIds': ids.join(','),
        },
      );
      _rememberQueuedExport(job);
      await _refreshInvoiceZipDownloads(showErrors: false);
      if (!mounted) return;
      showInfoSnack(context, _zipJobQueuedMessage());
    } catch (e) {
      if (!mounted) return;
      showErrorSnack(context, _downloadZipErrorMessage(e));
    }
  }

  Future<void> _downloadVisibleInvoicesPdfs(List<Invoice> invoices) async {
    if (_downloadingAllPdfs) return;
    final ids = invoices
        .map((invoice) => invoice.id.trim())
        .where((id) => id.isNotEmpty)
        .toList(growable: false);
    if (ids.isEmpty) {
      showInfoSnack(context, AppLocalizations.of(context)!.noInvoicesYet);
      return;
    }
    setState(() => _downloadingAllPdfs = true);
    try {
      final job = await _invoicesApi.queueInvoiceZipExport(
        groupId: widget.group.id,
        params: <String, String>{
          'groupId': widget.group.id,
          'invoiceIds': ids.join(','),
        },
      );
      _rememberQueuedExport(job);
      await _refreshInvoiceZipDownloads(showErrors: false);
      if (!mounted) return;
      showInfoSnack(context, _zipJobQueuedMessage());
    } catch (e) {
      if (!mounted) return;
      showErrorSnack(context, _downloadZipErrorMessage(e));
    } finally {
      if (mounted) setState(() => _downloadingAllPdfs = false);
    }
  }

  void _rememberQueuedExport(InvoiceZipDownload job) {
    setState(() {
      _invoiceZipDownloads = [
        job,
        ..._invoiceZipDownloads.where((item) => item.id != job.id),
      ];
    });
    unawaited(DownloadJobsStore.instance
        .bindGroup(widget.group.id)
        .then((_) => DownloadJobsStore.instance.refresh()));
  }

  String _zipJobQueuedMessage() {
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    return isEs
        ? 'Exportacion ZIP en cola. Puedes salir de esta pantalla y descargarla cuando termine.'
        : 'ZIP export queued. You can leave this screen and download it when it is ready.';
  }

  String _downloadZipErrorMessage(Object error) {
    final l = AppLocalizations.of(context)!;
    if (error is InvoicesApiException) {
      final message = error.message.replaceFirst('Exception: ', '').trim();
      if (error.statusCode == 404) {
        return Localizations.localeOf(context).languageCode == 'es'
            ? 'No se encontraron facturas para los filtros seleccionados.'
            : 'No invoices found for the selected filters';
      }
      if (error.statusCode == 400 && message.isNotEmpty) return message;
      if (message.isNotEmpty) return message;
    }
    final text = error.toString().replaceFirst('Exception: ', '').trim();
    return text.isNotEmpty ? text : l.invoicePdfPreviewFailedSnack;
  }

  Future<void> _refreshInvoiceZipDownloads({bool showErrors = false}) async {
    if (_loadingInvoiceZipDownloads) return;
    setState(() => _loadingInvoiceZipDownloads = true);
    try {
      final downloads =
          await _invoicesApi.listInvoiceZipDownloads(widget.group.id);
      if (!mounted) return;
      setState(() => _invoiceZipDownloads = downloads);
    } catch (e) {
      if (showErrors && mounted) {
        showErrorSnack(context, e.toString());
      }
    } finally {
      if (mounted) setState(() => _loadingInvoiceZipDownloads = false);
    }
  }

  Future<void> _openStoredInvoiceZip(InvoiceZipDownload download) async {
    final fileUrl = download.fileUrl?.trim() ?? '';
    if (fileUrl.isNotEmpty) {
      final uri = Uri.tryParse(fileUrl);
      if (uri != null) {
        await launchUrl(uri, webOnlyWindowName: '_blank');
        return;
      }
    }
    if (download.id.trim().isEmpty) return;
    try {
      final response = await _invoicesApi.downloadStoredFile(download.id);
      await launchFileDownload(
        response.bodyBytes,
        fileName: download.fileName.trim().isEmpty
            ? _zipFileNameFromHeaders(response.headers)
            : download.fileName.trim(),
        mimeType: response.headers['content-type'] ?? 'application/zip',
      );
    } catch (e) {
      if (!mounted) return;
      showErrorSnack(context, _downloadZipErrorMessage(e));
    }
  }

  Future<void> _showStoredInvoiceZipDownloads() async {
    if (!mounted) return;
    await showHexoraDialog<void>(
      context: context,
      builder: (dialogContext) => _InvoiceZipDownloadsDialog(state: this),
    );
  }

  Future<void> _downloadFilteredInvoicesExcel(List<Invoice> invoices) async {
    if (_exportingInvoiceConcepts || invoices.isEmpty) return;
    setState(() => _exportingInvoiceConcepts = true);
    try {
      final bytes = buildFilteredInvoicesExcel(
        invoices: invoices,
        clientNames: {for (final client in _clients) client.id: client.name},
        defaultCurrency: _billingProfile?.currency ?? 'EUR',
        spanish: Localizations.localeOf(context).languageCode == 'es',
      );
      await launchFileDownload(
        bytes,
        fileName:
            'facturas-filtradas-${DateTime.now().toIso8601String().split('T').first}.xlsx',
        mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } catch (_) {
      if (!mounted) return;
      showErrorSnack(context,
          AppLocalizations.of(context)!.invoiceExportConceptsExcelFailed);
    } finally {
      if (mounted) setState(() => _exportingInvoiceConcepts = false);
    }
  }

  Future<void> _exportInvoiceRegisterExcel() async {
    if (_exportingInvoiceRegister) return;
    final groupId = widget.group.id.trim();
    if (groupId.isEmpty) return;
    final status = switch (_selectedMenu) {
      'invoices_issued' => 'issued',
      'invoices_drafts' => 'draft',
      _ => 'all',
    };
    setState(() => _exportingInvoiceRegister = true);
    try {
      final response = await _invoicesApi.exportInvoiceRegisterExcel(
        groupId: groupId,
        status: status,
      );
      final fileName = downloadFileNameFromHeaders(
        response.headers,
        fallback: 'facturas_hexora.xlsx',
      );
      await launchFileDownload(
        response.bodyBytes,
        fileName: fileName,
        mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } catch (_) {
      if (!mounted) return;
      final isEs = Localizations.localeOf(context).languageCode == 'es';
      showErrorSnack(
        context,
        isEs
            ? 'No se pudo descargar el registro de facturas.'
            : 'Could not download the invoice register.',
      );
    } finally {
      if (mounted) setState(() => _exportingInvoiceRegister = false);
    }
  }

  String _zipFileNameFromHeaders(Map<String, String> headers) {
    return downloadFileNameFromHeaders(
      headers,
      fallback:
          'invoices-${DateTime.now().year.toString().padLeft(4, '0')}${DateTime.now().month.toString().padLeft(2, '0')}${DateTime.now().day.toString().padLeft(2, '0')}.zip',
    );
  }

  void _closeInlineInvoiceEditor({required bool changed}) {
    setState(() {
      _selectedMenu = _menuBeforeInvoiceEditor;
      _invoiceEditorClientId = null;
      _invoiceEditorInvoice = null;
      _inlineInvoiceEditorUnsaved = false;
    });
    _setWorkspaceDirty(false);
    if (changed) _loadAll();
  }

  Future<bool> _confirmLeaveActiveEditor() async {
    final hasUnsaved = (_selectedMenu == 'invoice_editor' &&
            _inlineInvoiceEditorUnsaved) ||
        (_selectedMenu == 'receipt_editor' && _inlineReceiptEditorUnsaved) ||
        (_selectedMenu == 'budgets_new' && _budgetEditorUnsaved);
    if (!hasUnsaved) {
      return true;
    }
    final l = AppLocalizations.of(context)!;
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final result = await showHexoraDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isEs ? 'Tienes cambios sin guardar' : 'Unsaved changes'),
        content: Text(
          isEs
              ? 'Guarda el borrador desde el editor o sal sin guardar.'
              : 'Save the draft from the editor or leave without saving.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(isEs ? 'Quedarme' : 'Stay'),
          ),
          FilledButton.tonal(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(isEs ? 'Salir sin guardar' : 'Leave without saving'),
          ),
        ],
      ),
    );
    return result == true;
  }

  void _changeInvoicesMenu(String menu) {
    setState(() {
      _selectedMenu = menu;
      _budgetEditorBudgetId = null;
      _inlineInvoiceEditorUnsaved = false;
      _inlineReceiptEditorUnsaved = false;
      _budgetEditorUnsaved = false;
    });
    _setWorkspaceDirty(false);
  }

  void _closeInlineReceiptEditor({required bool changed}) {
    setState(() {
      _selectedMenu = _menuBeforeReceiptEditor;
      _receiptEditorClientId = null;
      _receiptEditorReceipt = null;
      _inlineReceiptEditorUnsaved = false;
    });
    _setWorkspaceDirty(false);
    if (changed) _loadAll();
  }

  Future<void> _openEditDraft(Invoice draft) async {
    if (widget.embedded && kIsWeb && widget.onOpenWorkspace != null) {
      widget.onOpenWorkspace!(
        initialMenu: 'invoice_editor',
        initialInvoiceId: draft.id,
      );
      return;
    }
    if (_openingDraft) return;
    _openingDraft = true;
    try {
      if (draft.id.trim().isEmpty) return;
      var full = await _invoicesApi.getById(draft.id);
      if (full.lines.isEmpty) {
        final lines = await _linesApi.list(draft.id);
        if (lines.isNotEmpty) {
          full = full.copyWith(lines: lines);
        }
      }
      if (!mounted) return;

      if (widget.embedded && kIsWeb) {
        if (_selectedMenu == 'invoice_editor') return;
        Future<void>.delayed(const Duration(milliseconds: 10), () {
          if (!mounted) return;
          setState(() {
            _menuBeforeInvoiceEditor = _selectedMenu;
            _invoiceEditorClientId = full.clientId;
            _invoiceEditorInvoice = full;
            _invoiceEditorSession++;
            _selectedMenu = 'invoice_editor';
          });
        });
        return;
      }

      final isMobile = MediaQuery.sizeOf(context).width < 700;
      final navigator = Navigator.of(context);
      final changed = await navigator.push<bool>(
        MaterialPageRoute(
          builder: (_) => isMobile
              ? InvoiceEditorMobileScreen(
                  group: widget.group,
                  clients: _clients,
                  initialClientId: full.clientId,
                  initialInvoice: full,
                )
              : InvoiceEditorScreen(
                  group: widget.group,
                  clients: _clients,
                  initialClientId: full.clientId,
                  initialInvoice: full,
                ),
        ),
      );
      if (mounted && changed == true) _loadAll();
    } finally {
      _openingDraft = false;
    }
  }

  Future<void> _openInvoiceFromBudgetConversion(String invoiceId) async {
    final id = invoiceId.trim();
    if (id.isEmpty) return;
    if (widget.embedded && kIsWeb && widget.onOpenWorkspace != null) {
      widget.onOpenWorkspace!(
        initialMenu: 'invoice_editor',
        initialInvoiceId: id,
      );
      return;
    }
    try {
      final invoice = await _invoicesApi.getById(id);
      if (!mounted) return;

      if (widget.embedded && kIsWeb) {
        setState(() {
          _menuBeforeInvoiceEditor = _selectedMenu == 'invoice_editor'
              ? _menuBeforeInvoiceEditor
              : _selectedMenu;
          _invoiceEditorClientId = invoice.clientId;
          _invoiceEditorInvoice = invoice;
          _invoiceEditorSession++;
          _selectedMenu = 'invoice_editor';
        });
        return;
      }

      final changed = await Navigator.of(context).push<bool>(
        MaterialPageRoute(
          builder: (_) => InvoiceEditorScreen(
            group: widget.group,
            clients: _clients,
            initialClientId: invoice.clientId,
            initialInvoice: invoice,
          ),
        ),
      );
      if (mounted && changed == true) _loadAll();
    } catch (e) {
      if (!mounted) return;
      showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _openCreateReceipt() async {
    if (widget.embedded && kIsWeb) {
      setState(() {
        _receiptEditorSession++;
        _menuBeforeReceiptEditor = _selectedMenu;
        _receiptEditorClientId = _selectedClient?.id;
        _receiptEditorReceipt = null;
        _selectedMenu = 'receipt_editor';
      });
      return;
    }
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => ReceiptEditorWizardScreen(
          group: widget.group,
          clients: _clients,
          initialClientId: _selectedClient?.id,
        ),
      ),
    );
    if (mounted && changed == true) _loadAll();
  }

  Future<void> _openEditReceipt(Receipt receipt) async {
    if (widget.embedded && kIsWeb && widget.onOpenWorkspace != null) {
      final number = receipt.receiptNumber?.trim() ?? '';
      final isEs = Localizations.localeOf(context).languageCode == 'es';
      widget.onOpenWorkspace!(
        initialMenu: 'receipt_editor',
        initialReceiptId: receipt.id,
        tabTitle:
            number.isEmpty ? null : '${isEs ? 'Recibo' : 'Receipt'} #$number',
      );
      return;
    }
    if (widget.embedded && kIsWeb) {
      setState(() {
        _receiptEditorSession++;
        _menuBeforeReceiptEditor = _selectedMenu == 'receipt_editor'
            ? _menuBeforeReceiptEditor
            : _selectedMenu;
        _receiptEditorClientId = receipt.clientId;
        _receiptEditorReceipt = receipt;
        _selectedMenu = 'receipt_editor';
      });
      return;
    }
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => ReceiptEditorWizardScreen(
          group: widget.group,
          clients: _clients,
          initialReceipt: receipt,
          initialClientId: receipt.clientId,
        ),
      ),
    );
    if (mounted && changed == true) _loadAll();
  }

  Future<void> _openBillingProfile() async {
    if (!mounted) return;
    setState(() => _selectedMenu = 'billing_profile');
  }

  void _toggleBusinessExpanded() {
    setState(() {
      final next = !_businessExpanded;
      if (next) {
        _clientsExpanded = false;
        _facturacionExpanded = false;
        _gastosExpanded = false;
        _impuestosExpanded = false;
        _informesExpanded = false;
      }
      _businessExpanded = next;
    });
  }

  GroupClient _resolveInvoiceClient(
    Invoice invoice,
    List<GroupClient> clients,
    AppLocalizations l,
  ) {
    final invoiceClientId = invoice.clientId.trim();
    for (final client in clients) {
      if (client.id == invoiceClientId) return client;
    }
    final fallbackName = [
      invoice.billingName,
      invoice.clientSnapshot?.legalName,
    ].map((value) => value?.trim() ?? '').firstWhere(
          (value) => value.isNotEmpty,
          orElse: () => l.unknownClient,
        );
    return GroupClient(
      id: invoiceClientId,
      name: fallbackName,
      isActive: true,
      billing: invoice.clientSnapshot,
    );
  }

  void _openInvoiceDetail(Invoice invoice) {
    if (widget.embedded && kIsWeb && widget.onOpenWorkspace != null) {
      final number = invoice.invoiceNumber.trim();
      final isEs = Localizations.localeOf(context).languageCode == 'es';
      widget.onOpenWorkspace!(
        initialMenu: 'invoices_issued',
        initialInvoiceId: invoice.id,
        tabTitle:
            number.isEmpty ? null : '${isEs ? 'Factura' : 'Invoice'} #$number',
      );
      return;
    }
    showModalBottomSheet<void>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => InvoiceDetailSheet(
        invoice: invoice,
        client: _resolveInvoiceClient(
          invoice,
          _clients,
          AppLocalizations.of(context)!,
        ),
        billingProfile: _billingProfile,
        group: widget.group,
        onInvoiceChanged: () {
          _refreshInvoiceListsOnly();
        },
        onOpenRecurringSeries: (seriesId) {
          Navigator.of(context).pop();
          setState(() {
            _recurringSeriesToOpen = seriesId;
            _selectedMenu = 'recurring';
          });
        },
      ),
    );
  }

  /// The clients list has a right-hand panel on desktop; the form goes there.
  bool get _clientFormInline =>
      (_selectedMenu == 'clients' || _selectedMenu == 'clients_flow') &&
      MediaQuery.sizeOf(context).width >= 900;

  void _openInlineClientEditor(GroupClient? client) {
    _updateView(() {
      _inlineClientEditorOpen = true;
      _inlineClientEditing = client;
    });
  }

  void _closeInlineClientEditor() {
    _updateView(() {
      _inlineClientEditorOpen = false;
      _inlineClientEditing = null;
    });
  }

  void _handleInlineClientSaved(GroupClient saved) {
    final l = AppLocalizations.of(context)!;
    final isEdit = _clients.any((c) => c.id == saved.id);
    _updateView(() {
      _clients = isEdit
          ? [for (final c in _clients) c.id == saved.id ? saved : c]
          : [saved, ..._clients];
      _selectedClient = saved;
      _inlineClientEditorOpen = false;
      _inlineClientEditing = null;
    });
    showSuccessSnack(
        context,
        isEdit
            ? l.clientUpdatedWithName(saved.name)
            : l.clientCreatedWithName(saved.name));
  }

  Future<void> _openEditClient(GroupClient client) async {
    if (_clientFormInline) {
      _openInlineClientEditor(client);
      return;
    }
    final updated = await showModalBottomSheet<GroupClient>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => AddClientSheet(
        groupId: widget.group.id,
        api: _clientsApi,
        client: client,
        existingClients: _clients,
      ),
    );
    if (updated != null && mounted) {
      if (!mounted) return;
      setState(() {
        final idx = _clients.indexWhere((c) => c.id == updated.id);
        if (idx != -1) _clients[idx] = updated;
        if (_selectedClient?.id == updated.id) _selectedClient = updated;
      });
      showSuccessSnack(context,
          AppLocalizations.of(context)!.clientUpdatedWithName(updated.name));
    }
  }

  Future<void> _openCreateClient() async {
    if (_clientFormInline) {
      _openInlineClientEditor(null);
      return;
    }
    final created = await showModalBottomSheet<GroupClient>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => AddClientSheet(
        groupId: widget.group.id,
        api: _clientsApi,
        existingClients: _clients,
        onOpenExisting: (client) {
          Navigator.of(sheetContext).pop();
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) _openEditClient(client);
          });
        },
      ),
    );
    if (created != null && mounted) {
      setState(() {
        _clients.insert(0, created);
        _selectedClient = created;
      });
      showSuccessSnack(context,
          AppLocalizations.of(context)!.clientCreatedWithName(created.name));
    }
  }

  Future<GroupClient> _patchClassificationClient(
      GroupClient client, Map<String, dynamic> fields) async {
    final updated = await _clientsApi.updateFields(client.id, fields);
    if (mounted) {
      setState(() {
        _clients = [
          for (final item in _clients)
            if (item.id == updated.id) updated else item
        ];
        if (_selectedClient?.id == updated.id) _selectedClient = updated;
      });
    }
    return updated;
  }

  Future<void> _deleteClassificationClient(GroupClient client) async {
    final deleted = await _clientsApi.delete(client.id);
    if (!deleted) throw StateError('Could not delete client');
    if (mounted) {
      setState(() {
        _clients = _clients.where((c) => c.id != client.id).toList();
        if (_selectedClient?.id == client.id) {
          _selectedClient = _defaultClient(_clients);
        }
      });
    }
  }

  Future<void> _updateClientClassification(
    GroupClient client, {
    String? entityType,
    String? propertyKind,
  }) async {
    final l = AppLocalizations.of(context)!;
    try {
      final updated = await _clientsApi.updateFields(
        client.id,
        {
          'entityType': entityType,
          'propertyKind': propertyKind,
        },
      );
      if (!mounted) return;
      await ClientClassificationStore.merge(
        groupId: widget.group.id,
        entityType: updated.entityType,
        propertyKind: updated.propertyKind,
      );
      if (!mounted) return;
      setState(() {
        final idx = _clients.indexWhere((c) => c.id == updated.id);
        if (idx != -1) _clients[idx] = updated;
        if (_selectedClient?.id == updated.id) _selectedClient = updated;
      });
      if (!mounted) return;
      showSuccessSnack(context, l.clientClassificationUpdatedSnack);
    } catch (e) {
      if (!mounted) return;
      showErrorSnack(context, l.failedWithReason(e.toString()));
    }
  }

  Future<void> _deleteInvoice(Invoice invoice) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(
          (invoice.status ?? '').toLowerCase().contains('draft')
              ? l.groupInvoicesRemoveDraftTitle
              : l.groupInvoicesRemoveInvoiceTitle,
        ),
        content: Text(
          l.groupInvoicesRemoveInvoiceMessage(
            invoice.displayNumber(draftLabel: l.statusDraft),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.remove),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _invoicesApi.delete(invoice.id);
      if (!mounted) return;
      setState(() => _removeInvoiceFromLocalState(invoice.id));
      showSuccessSnack(context, l.groupInvoicesRemovedSnack);
    } catch (e) {
      if (!mounted) return;
      final reason = e.toString().replaceFirst('Exception: ', '');
      final api = e is InvoicesApiException ? e : null;

      if (api?.statusCode == 404) {
        setState(() => _removeInvoiceFromLocalState(invoice.id));
        showInfoSnack(context, l.groupInvoicesInvoiceAlreadyRemovedSnack);
        await _refreshInvoiceListsOnly();
        return;
      }
      debugPrint(
        '[GroupInvoicesScreen] delete failed '
        'groupId=${widget.group.id} invoiceId=${invoice.id} '
        'invoiceNumber=${invoice.invoiceNumber} status=${invoice.status} '
        'request=${api?.method ?? '-'} ${api?.url ?? '-'} '
        'statusCode=${api?.statusCode.toString() ?? '-'} '
        'responseBody=${api?.responseBody ?? '-'} '
        'error=$e',
      );

      showErrorSnack(
        context,
        l.groupInvoicesRemoveFailedSnack(reason),
        action: SnackBarAction(
          label: l.details,
          onPressed: () {
            if (!mounted) return;
            showHexoraDialog<void>(
              context: context,
              builder: (_) => AlertDialog(
                title: Text(l.details),
                content: SelectableText(
                  [
                    'groupId: ${widget.group.id}',
                    'invoiceId: ${invoice.id}',
                    'invoiceNumber: ${invoice.invoiceNumber}',
                    'invoice.groupId: ${invoice.groupId}',
                    'invoice.clientId: ${invoice.clientId}',
                    'status: ${invoice.status ?? '-'}',
                    if (api != null) ...[
                      'request: ${api.method} ${api.url}',
                      'statusCode: ${api.statusCode}',
                      if (api.responseHeaders != null)
                        'responseHeaders: ${api.responseHeaders}',
                      if (api.responseBody != null)
                        'responseBody: ${api.responseBody}',
                    ],
                    'error: ${e.toString()}',
                    if (kDebugMode)
                      'hint: If you see "not found", the invoice may have already been deleted or the list is stale; try refresh.',
                  ].join('\n'),
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: Text(
                        MaterialLocalizations.of(context).closeButtonLabel),
                  ),
                  FilledButton(
                    onPressed: () {
                      Navigator.of(context).pop();
                      _loadAll();
                    },
                    child: Text(l.tryAgain),
                  ),
                ],
              ),
            );
          },
        ),
      );
    }
  }

  Future<void> _previewReceiptPdf(Receipt receipt) async {
    final l = AppLocalizations.of(context)!;
    try {
      final r = await _receiptsApi.previewPdfWithFallback(receipt.id);
      final Uint8List bytes = InvoiceEditorPdf.validatePdf(r);
      final fileName = (receipt.receiptNumber?.trim().isNotEmpty == true)
          ? 'receipt-${receipt.receiptNumber!.trim()}.pdf'
          : 'receipt-preview.pdf';
      await pdf_launcher.launchPdfPreview(bytes, fileName: fileName);
    } catch (e) {
      if (!mounted) return;
      showFailureSnack(context, e, title: l.receiptPreviewFailed);
    }
  }

  Future<Uint8List?> _loadReceiptInlinePdfBytes(Receipt receipt) async {
    final r = await _receiptsApi.previewPdfWithFallback(receipt.id);
    return InvoiceEditorPdf.validatePdf(r);
  }

  Future<void> _downloadReceiptPdf(Receipt receipt) async {
    final l = AppLocalizations.of(context)!;
    try {
      final r = await _receiptsApi.downloadPdf(receipt.id);
      final Uint8List bytes = InvoiceEditorPdf.validatePdf(r);
      final fileName = (receipt.receiptNumber?.trim().isNotEmpty == true)
          ? 'receipt-${receipt.receiptNumber!.trim()}.pdf'
          : 'receipt.pdf';
      await launchFileDownload(
        bytes,
        fileName: fileName,
        mimeType: 'application/pdf',
      );
    } catch (e) {
      if (!mounted) return;
      final msg = e.toString().replaceFirst('Exception: ', '').trim();
      showErrorSnack(context, msg.isEmpty ? l.receiptDownloadFailed : msg);
    }
  }

  bool _isDraftInvoice(Invoice invoice) {
    final status = (invoice.status ?? '').toLowerCase();
    return status.contains('draft') || status.trim().isEmpty;
  }

  void _applyIssuedInvoiceLocally({
    required Invoice original,
    required Invoice updated,
  }) {
    _drafts.removeWhere((i) => i.id == original.id);
    _invoices.removeWhere((i) => i.id == original.id || i.id == updated.id);

    if (_isDraftInvoice(updated)) {
      _drafts.insert(0, updated);
    } else {
      _invoices.insert(0, updated);
    }

    if (_selectedInvoice?.id == original.id ||
        _selectedInvoice?.id == updated.id) {
      _selectedInvoice = updated;
    }
  }

  Future<Invoice> _issueInvoiceDirect(Invoice invoice) async {
    final conflict = invoiceChronologyConflict(invoice, _invoices);
    if (conflict != null) {
      throw InvoiceChronologyIssueException(conflict);
    }
    final updated = await _invoicesApi.issue(invoice.id);
    if (!mounted) return updated;
    setState(() {
      _applyIssuedInvoiceLocally(
        original: invoice,
        updated: updated,
      );
    });
    return updated;
  }

  Future<void> _issueAllDraftInvoices([List<Invoice>? scopedDrafts]) async {
    if (_issuingAllDrafts == true || _confirmingIssueAllDrafts) return;
    final source = scopedDrafts ?? _drafts;
    final draftsToIssue =
        source.where((invoice) => invoice.isDraft).toList(growable: false);
    if (draftsToIssue.isEmpty) return;
    final invoiceIds = draftsToIssue
        .map((invoice) => invoice.id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .toList(growable: false);
    if (invoiceIds.isEmpty) return;

    final l = AppLocalizations.of(context)!;
    final isSpanish = Localizations.localeOf(context).languageCode == 'es';
    final count = invoiceIds.length;
    final confirmTitle = l.invoiceIssueSelectedDrafts(count);
    final confirmMessage = isSpanish
        ? 'Se emitirán $count facturas. El servidor determinará el orden cronológico y asignará la numeración.'
        : '$count invoices will be issued. The server will determine the chronological order and assign numbering.';
    final confirmCta = isSpanish ? 'Emitir $count' : 'Issue $count';

    if (!mounted) return;
    setState(() => _confirmingIssueAllDrafts = true);
    bool? confirmed;
    try {
      confirmed = await showHexoraDialog<bool>(
        context: context,
        useRootNavigator: true,
        builder: (dialogContext) => AlertDialog(
          title: Text(confirmTitle),
          content: Text(confirmMessage),
          actions: [
            TextButton(
              onPressed: () =>
                  Navigator.of(dialogContext, rootNavigator: true).pop(false),
              child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
            ),
            FilledButton.icon(
              onPressed: () =>
                  Navigator.of(dialogContext, rootNavigator: true).pop(true),
              icon: const Icon(Icons.publish_outlined),
              label: Text(confirmCta),
            ),
          ],
        ),
      );
    } finally {
      if (mounted) {
        setState(() => _confirmingIssueAllDrafts = false);
      }
    }
    if (confirmed != true || !mounted || _issuingAllDrafts == true) return;

    setState(() => _issuingAllDrafts = true);

    var successCount = 0;
    try {
      final result = await _invoicesApi.issueAll(
        groupId: widget.group.id,
        invoiceIds: invoiceIds,
      );
      successCount = result.issuedCount;

      if (!mounted) return;
      if (result.invoices.isNotEmpty) {
        final draftsById = {
          for (final invoice in draftsToIssue) invoice.id: invoice,
        };
        setState(() {
          for (final issued in result.invoices) {
            final original = draftsById[issued.id];
            if (original != null) {
              _applyIssuedInvoiceLocally(original: original, updated: issued);
            }
          }
        });
      }
      await _refreshInvoiceListsOnly();
      if (!mounted) return;

      if (_selectedInvoice != null &&
          invoiceIds.contains(_selectedInvoice!.id)) {
        setState(() => _selectedInvoice = null);
      }
      showSuccessSnack(
          context, l.invoiceBatchIssueSuccessSnack(successCount.toString()));
    } on InvoicesBatchIssueException catch (e) {
      final issuedCount = e.failure?.issuedCount ?? 0;
      if (mounted) {
        try {
          await _refreshInvoiceListsOnly();
        } catch (_) {}
      }
      if (!mounted) return;

      final message = friendlyInvoiceIssueError(e, l);
      final parts = <String>[
        if (issuedCount > 0)
          l.invoiceBatchIssueStoppedAfter(issuedCount.toString()),
        message,
      ];
      final text = parts.join(' · ');
      if (issuedCount > 0) {
        showInfoSnack(context, text);
      } else {
        showErrorSnack(context, text);
      }
    } catch (e) {
      if (mounted) {
        try {
          await _refreshInvoiceListsOnly();
        } catch (_) {}
      }
      if (!mounted) return;
      final message = friendlyInvoiceIssueError(e, l);
      showErrorSnack(context, message);
    } finally {
      if (mounted) {
        setState(() => _issuingAllDrafts = false);
      }
    }
  }

  Future<void> _issueInvoice(Invoice invoice) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      useRootNavigator: true,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.invoiceIssueConfirmTitle),
        content: Text(l.invoiceIssueConfirmMessage),
        actions: [
          TextButton(
            onPressed: () =>
                Navigator.of(dialogContext, rootNavigator: true).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () =>
                Navigator.of(dialogContext, rootNavigator: true).pop(true),
            child: Text(l.invoiceIssueCta),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      final issued = await _issueInvoiceDirect(invoice);
      if (!mounted) return;
      await _refreshInvoiceListsOnly();
      if (!mounted) return;
      showSuccessSnack(
        context,
        l.invoiceIssueSuccessSnack(
          issued.invoiceNumber.trim().isEmpty ? '-' : issued.invoiceNumber,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      final message = friendlyInvoiceIssueError(e, l);
      showErrorSnack(context, message);
      await _refreshInvoiceListsOnly();
    }
  }

  Future<void> _issueReceipt(Receipt receipt) async {
    final l = AppLocalizations.of(context)!;
    if (mounted) {
      setState(() => _disableReceiptPreviewInteraction = true);
    }
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      useRootNavigator: true,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.receiptIssueConfirmTitle),
        content: Text(l.receiptIssueConfirmMessage),
        actions: [
          TextButton(
            onPressed: () =>
                Navigator.of(dialogContext, rootNavigator: true).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () =>
                Navigator.of(dialogContext, rootNavigator: true).pop(true),
            child: Text(l.receiptIssueCta),
          ),
        ],
      ),
    );
    if (mounted) {
      setState(() => _disableReceiptPreviewInteraction = false);
    }
    if (confirmed != true) return;

    try {
      final issued = await _receiptsApi.issue(receipt.id);
      if (!mounted) return;
      setState(() {
        _receiptDrafts.removeWhere((r) => r.id == receipt.id);
        _receipts.removeWhere((r) => r.id == receipt.id);
        if ((issued.status ?? '').toLowerCase().contains('draft')) {
          _receiptDrafts.insert(0, issued);
        } else {
          _receipts.insert(0, issued);
        }
        _selectedReceipt = issued;
      });
      showSuccessSnack(
          context, l.receiptIssueSuccessSnack(issued.receiptNumber ?? ''));
    } catch (e) {
      if (!mounted) return;
      final msg = e.toString().replaceFirst('Exception: ', '').trim();
      showErrorSnack(context, msg.isEmpty ? l.receiptIssueFailed : msg);
    }
  }

  Future<void> _issueSelectedReceipts(List<Receipt> receipts) async {
    if (receipts.isEmpty) return;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      useRootNavigator: true,
      builder: (dialogContext) => AlertDialog(
        title: Text(
          isEs
              ? 'Emitir ${receipts.length} recibos'
              : 'Issue ${receipts.length} receipts',
        ),
        content: Text(
          isEs
              ? 'Los borradores seleccionados recibirán un número definitivo y ya no se podrán editar.'
              : 'The selected drafts will receive a final number and can no longer be edited.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(
              dialogContext,
              rootNavigator: true,
            ).pop(false),
            child: Text(
              MaterialLocalizations.of(dialogContext).cancelButtonLabel,
            ),
          ),
          FilledButton.icon(
            onPressed: () => Navigator.of(
              dialogContext,
              rootNavigator: true,
            ).pop(true),
            icon: const Icon(Icons.fact_check_outlined, size: 18),
            label: Text(isEs ? 'Emitir recibos' : 'Issue receipts'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    final issued = <Receipt>[];
    final failures = <Object>[];
    setState(() => _disableReceiptPreviewInteraction = true);
    try {
      for (final receipt in receipts) {
        try {
          issued.add(await _receiptsApi.issue(receipt.id));
        } catch (error) {
          failures.add(error);
        }
      }
      if (!mounted) return;
      setState(() {
        final issuedIds = issued.map((receipt) => receipt.id).toSet();
        _receiptDrafts.removeWhere((receipt) => issuedIds.contains(receipt.id));
        for (final receipt in issued) {
          _receipts.removeWhere((item) => item.id == receipt.id);
          _receipts.insert(0, receipt);
        }
        if (issued.isNotEmpty) _selectedReceipt = issued.last;
      });
      if (failures.isEmpty) {
        showSuccessSnack(
          context,
          isEs
              ? '${issued.length} recibos emitidos correctamente.'
              : '${issued.length} receipts issued successfully.',
        );
      } else {
        showErrorSnack(
          context,
          isEs
              ? '${issued.length} emitidos · ${failures.length} con error. Los borradores con error siguen seleccionables.'
              : '${issued.length} issued · ${failures.length} failed. Failed drafts remain available.',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _disableReceiptPreviewInteraction = false);
      }
    }
  }

  Future<void> _deleteReceipt(Receipt receipt) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.groupReceiptsRemoveDraftTitle),
        content: Text(
          l.groupReceiptsRemoveDraftMessage(
            (receipt.receiptNumber?.trim().isNotEmpty == true)
                ? receipt.receiptNumber!.trim()
                : l.receiptDraftNumberPlaceholder,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.remove),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    try {
      await _receiptsApi.delete(receipt.id);
      if (!mounted) return;
      setState(() {
        _receiptDrafts.removeWhere((r) => r.id == receipt.id);
        _receipts.removeWhere((r) => r.id == receipt.id);
        if (_selectedReceipt?.id == receipt.id) _selectedReceipt = null;
      });
      showSuccessSnack(context, l.groupReceiptsRemovedSnack);
    } catch (e) {
      if (!mounted) return;
      final api = e is ReceiptsApiException ? e : null;
      final reason = e.toString().replaceFirst('Exception: ', '');

      if (api?.statusCode == 404) {
        setState(() {
          _receiptDrafts.removeWhere((r) => r.id == receipt.id);
          _receipts.removeWhere((r) => r.id == receipt.id);
          if (_selectedReceipt?.id == receipt.id) _selectedReceipt = null;
        });
        showInfoSnack(context, l.groupReceiptsAlreadyRemovedSnack);
        _loadAll();
        return;
      }
      if (api?.statusCode == 409) {
        showErrorSnack(context, l.groupReceiptsCannotRemoveIssuedSnack);
        _loadAll();
        return;
      }

      debugPrint(
        '[GroupInvoicesScreen] receipt delete failed '
        'groupId=${widget.group.id} receiptId=${receipt.id} '
        'receiptNumber=${receipt.receiptNumber} status=${receipt.status} '
        'request=${api?.method ?? '-'} ${api?.url ?? '-'} '
        'statusCode=${api?.statusCode.toString() ?? '-'} '
        'responseBody=${api?.responseBody ?? '-'} '
        'error=$e',
      );

      showErrorSnack(context, l.groupReceiptsRemoveFailedSnack(reason));
    }
  }

  Future<void> _refreshReceiptById(String receiptId) async {
    final refreshed = await _receiptsApi.getById(receiptId);
    if (!mounted) return;
    setState(() {
      _receiptDrafts.removeWhere((r) => r.id == receiptId);
      _receipts.removeWhere((r) => r.id == receiptId);
      final status = (refreshed.status ?? '').toLowerCase();
      if (status.contains('draft') || status.trim().isEmpty) {
        _receiptDrafts.insert(0, refreshed);
      } else {
        _receipts.insert(0, refreshed);
      }
      _selectedReceipt = refreshed;
    });
  }

  void _replaceReceipt(Receipt updated) {
    _receiptDrafts.removeWhere((receipt) => receipt.id == updated.id);
    _receipts.removeWhere((receipt) => receipt.id == updated.id);
    if (receiptIsIssued(updated)) {
      _receipts = replaceReceiptById(_receipts, updated);
    } else {
      _receiptDrafts = replaceReceiptById(_receiptDrafts, updated);
    }
    if (_selectedReceipt?.id == updated.id) _selectedReceipt = updated;
  }

  Future<void> _markReceiptSent(Receipt receipt) async {
    if (!receiptIsIssued(receipt) ||
        _updatingReceiptDeliveryIds.contains(receipt.id)) {
      return;
    }
    final selection = await showHexoraDialog<ReceiptMarkSentSelection>(
      context: context,
      builder: (_) => const ReceiptMarkSentDialog(),
    );
    if (selection == null || !mounted) return;

    setState(() => _updatingReceiptDeliveryIds.add(receipt.id));
    try {
      final updated = await _receiptsApi.markSent(
        receipt.id,
        channel: selection.channel,
        sentAt: selection.sentAt,
      );
      if (!mounted) return;
      setState(() => _replaceReceipt(updated));
      showSuccessSnack(context, 'Estado de envío actualizado.');
    } catch (error) {
      if (!mounted) return;
      showErrorSnack(context, receiptDeliveryErrorMessage(error));
    } finally {
      if (mounted) {
        setState(() => _updatingReceiptDeliveryIds.remove(receipt.id));
      }
    }
  }

  Future<void> _markReceiptUnsent(Receipt receipt) async {
    if (!receiptIsIssued(receipt) ||
        _updatingReceiptDeliveryIds.contains(receipt.id)) {
      return;
    }
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => const ReceiptMarkUnsentDialog(),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _updatingReceiptDeliveryIds.add(receipt.id));
    try {
      final updated = await _receiptsApi.markUnsent(receipt.id);
      if (!mounted) return;
      setState(() => _replaceReceipt(updated));
      showSuccessSnack(context, 'Estado de envío actualizado.');
    } catch (error) {
      if (!mounted) return;
      showErrorSnack(context, receiptDeliveryErrorMessage(error));
    } finally {
      if (mounted) {
        setState(() => _updatingReceiptDeliveryIds.remove(receipt.id));
      }
    }
  }

  dynamic _normalizeReceiptJsonImportPayload(dynamic decoded) {
    if (decoded is List) return decoded;
    if (decoded is Map) {
      final map = Map<String, dynamic>.from(decoded);
      if (map['lines'] is List) {
        return {'lines': map['lines']};
      }
      if (map['draftLines'] is List) {
        return {'draftLines': map['draftLines']};
      }
    }
    return null;
  }

  Future<void> _openReceiptJsonImportDialog(Receipt receipt) async {
    final l = AppLocalizations.of(context)!;
    final status = (receipt.status ?? '').toLowerCase();
    final isDraft = status.contains('draft') || status.trim().isEmpty;
    if (!isDraft) {
      showErrorSnack(context, l.receiptJsonImportDraftOnlySnack);
      return;
    }

    final jsonCtrl = TextEditingController();
    bool fileMode = false;
    bool loading = false;
    String? fileName;
    String? errorText;

    await showHexoraDialog<void>(
      context: context,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (context, setStateDialog) {
            Future<void> loadJsonFile() async {
              final picked = await FilePicker.platform.pickFiles(
                allowMultiple: false,
                type: FileType.custom,
                allowedExtensions: const ['json'],
                withData: true,
              );
              final file = (picked?.files.isNotEmpty ?? false)
                  ? picked!.files.first
                  : null;
              final bytes = file?.bytes;
              if (file == null || bytes == null || bytes.isEmpty) return;
              try {
                final text = utf8.decode(bytes);
                jsonDecode(text);
                setStateDialog(() {
                  jsonCtrl.text = text;
                  fileName = file.name;
                  errorText = null;
                });
              } catch (_) {
                setStateDialog(() {
                  errorText = 'Invalid JSON';
                });
              }
            }

            Future<void> copyPrompt() async {
              if (loading) return;
              setStateDialog(() {
                loading = true;
                errorText = null;
              });
              try {
                final response =
                    await _receiptsApi.getImportJsonPromptTemplate(receipt.id);
                final prompt = (response['promptTemplate'] ??
                        response['prompt'] ??
                        response['template'] ??
                        response['text'] ??
                        '')
                    .toString();
                if (!dialogContext.mounted) return;
                await copyTextWithManualFallbackDialog(
                  dialogContext,
                  text: prompt.isEmpty ? jsonEncode(response) : prompt,
                  successMessage: 'Prompt copied to clipboard',
                );
              } on ReceiptsApiException catch (e) {
                if (!dialogContext.mounted) return;
                setStateDialog(() => errorText = e.message);
              } finally {
                if (dialogContext.mounted) {
                  setStateDialog(() => loading = false);
                }
              }
            }

            Future<void> submitImport() async {
              if (loading) return;
              final raw = jsonCtrl.text.trim();
              if (raw.isEmpty) {
                setStateDialog(() => errorText = 'Invalid JSON');
                return;
              }
              dynamic decoded;
              try {
                decoded = jsonDecode(raw);
              } catch (_) {
                setStateDialog(() => errorText = 'Invalid JSON');
                return;
              }
              final payload = _normalizeReceiptJsonImportPayload(decoded);
              if (payload == null) {
                setStateDialog(() => errorText = 'Invalid JSON');
                return;
              }

              setStateDialog(() {
                loading = true;
                errorText = null;
              });
              try {
                final response =
                    await _receiptsApi.importJson(receipt.id, payload);
                await _refreshReceiptById(receipt.id);
                if (!dialogContext.mounted) return;
                final imported = (response['importedCount'] ??
                        response['lineCount'] ??
                        response['createdCount'] ??
                        response['count'] ??
                        0)
                    .toString();
                showSuccessSnack(
                    dialogContext, l.receiptJsonImportSuccessSnack(imported));
                Navigator.of(dialogContext).pop();
              } on ReceiptsApiException catch (e) {
                String msg;
                if (e.statusCode == 403) {
                  msg = 'No permission';
                } else if (e.statusCode == 404) {
                  msg = 'Record not found';
                } else if (e.statusCode == 409) {
                  msg = 'Only draft receipts can be updated via JSON import';
                } else if (e.statusCode == 400) {
                  msg = e.message;
                } else {
                  msg = l.failedWithReason('');
                }
                setStateDialog(() => errorText = msg);
              } catch (_) {
                setStateDialog(() => errorText = l.failedWithReason(''));
              } finally {
                if (dialogContext.mounted) {
                  setStateDialog(() => loading = false);
                }
              }
            }

            return AlertDialog(
              title: const Text('Import JSON'),
              content: SizedBox(
                width: 680,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      children: [
                        ChoiceChip(
                          label: const Text('Paste JSON'),
                          selected: !fileMode,
                          onSelected: loading
                              ? null
                              : (v) => setStateDialog(
                                  () => fileMode = !v ? fileMode : false),
                        ),
                        ChoiceChip(
                          label: const Text('Upload .json'),
                          selected: fileMode,
                          onSelected: loading
                              ? null
                              : (v) => setStateDialog(() => fileMode = v),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (fileMode) ...[
                      Row(
                        children: [
                          OutlinedButton.icon(
                            onPressed: loading ? null : loadJsonFile,
                            icon: const Icon(Icons.upload_file_outlined),
                            label: const Text('Choose file'),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              fileName ?? 'No file selected',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                    ],
                    TextField(
                      controller: jsonCtrl,
                      minLines: 7,
                      maxLines: 11,
                      enabled: !loading,
                      decoration: const InputDecoration(
                        hintText: 'Paste JSON payload',
                        border: OutlineInputBorder(),
                      ),
                    ),
                    if ((errorText ?? '').trim().isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        errorText!,
                        style: TextStyle(
                            color: Theme.of(context).colorScheme.error),
                      ),
                    ],
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed:
                      loading ? null : () => Navigator.of(dialogContext).pop(),
                  child: Text(l.close),
                ),
                OutlinedButton.icon(
                  onPressed: loading ? null : copyPrompt,
                  icon: const Icon(Icons.content_copy_outlined),
                  label: const Text('Get AI Prompt'),
                ),
                FilledButton.icon(
                  onPressed: loading ? null : submitImport,
                  icon: loading
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.playlist_add_check_circle_outlined),
                  label: const Text('Import'),
                ),
              ],
            );
          },
        );
      },
    );

    jsonCtrl.dispose();
  }

  @override
  void dispose() {
    _invoiceLinkSubscription?.dispose();
    _receiptSplitModeNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _GroupInvoicesView(state: this);
  }
}
