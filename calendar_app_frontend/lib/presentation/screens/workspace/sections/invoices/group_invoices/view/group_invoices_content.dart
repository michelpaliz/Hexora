part of '../../group_invoices_screen.dart';

class _GroupInvoicesContent extends StatelessWidget {
  const _GroupInvoicesContent({
    required this.state,
    required this.menu,
    required this.showInlineEditor,
    required this.visibleInvoices,
    required this.draftInvoices,
    this.invoiceToolbarLeading,
    this.invoiceToolbarOptions,
  });

  final _GroupInvoicesScreenState state;
  final String menu;
  final bool showInlineEditor;
  final List<Invoice> visibleInvoices;
  final List<Invoice> draftInvoices;
  final Widget? invoiceToolbarLeading;
  final InvoiceToolbarOptions? invoiceToolbarOptions;

  @override
  Widget build(BuildContext context) {
    if (!showInlineEditor) {
      return _buildContent(context);
    }
    return InvoiceEditorScreen(
      key: ValueKey(
        'inline-invoice-editor-${state.widget.group.id}-${state._invoiceEditorSession}-${state._invoiceEditorInvoice?.id ?? 'new'}-${state._invoiceEditorClientId ?? 'none'}',
      ),
      group: state.widget.group,
      clients: state._clients,
      initialClientId: state._invoiceEditorClientId,
      initialInvoice: state._invoiceEditorInvoice,
      embedded: true,
      onDataChanged: null,
      onSavedInvoiceChanged: (invoice) {
        final number = invoice.invoiceNumber.trim();
        if (number.isEmpty) return;
        final isEs = Localizations.localeOf(context).languageCode == 'es';
        WorkspaceTabScope.maybeOf(context)?.updateTitle(
          '${isEs ? 'Factura' : 'Invoice'} #$number',
        );
      },
      onUnsavedStateChanged: (dirty) {
        state._inlineInvoiceEditorUnsaved = dirty;
        state._setWorkspaceDirty(dirty);
      },
      onClose: (changed) => state._closeInlineInvoiceEditor(changed: changed),
    );
  }

  Widget _buildContent(BuildContext context) {
    if (menu == 'operations') {
      if (!state.canEditIssuedInvoices(context)) {
        return const SizedBox.shrink();
      }
      return ServicesClientsInlinePanel(
        key: ValueKey('group-invoices-operations-${state.widget.group.id}'),
        group: state.widget.group,
      );
    }

    if (menu == 'client_invoice_stats') {
      return ClientInvoiceComparisonView(
        key: const ValueKey('group-invoices-client-invoice-stats'),
        onRefresh: () => state._refreshInvoiceListsOnly(emitErrorSnack: true),
        clients: state._clients,
        invoices: state._invoices,
        selectedClient: state._selectedClient,
        onSelectClient: (client) =>
            state._updateView(() => state._selectedClient = client),
      );
    }

    if (menu == 'clients' || menu == 'clients_flow') {
      return GroupInvoicesClientsView(
        key: ValueKey('group-invoices-clients-$menu'),
        groupId: state.widget.group.id,
        clients: state._clients,
        selectedClient: state._selectedClient,
        issuedInvoices: visibleInvoices,
        draftInvoices: draftInvoices,
        onSelectClient: (c) => state._updateView(() {
          state._selectedClient = c;
          // Picking a client in the list means viewing it, not the form.
          state._inlineClientEditorOpen = false;
          state._inlineClientEditing = null;
        }),
        detailOverride: state._inlineClientEditorOpen
            ? AddClientSheet(
                key: ValueKey(
                    'inline-client-${state._inlineClientEditing?.id ?? 'new'}'),
                groupId: state.widget.group.id,
                api: state._clientsApi,
                client: state._inlineClientEditing,
                existingClients: state._clients,
                closeOnSave: false,
                showInlineHeader: false,
                identityTrailing: IconButton(
                  tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                  icon: const Icon(Icons.close_rounded, size: 18),
                  visualDensity: VisualDensity.compact,
                  constraints:
                      const BoxConstraints.tightFor(width: 32, height: 32),
                  onPressed: state._closeInlineClientEditor,
                ),
                onCancel: state._closeInlineClientEditor,
                onSaved: state._handleInlineClientSaved,
                onOpenExisting: state._openInlineClientEditor,
              )
            : null,
        onCreateInvoice: state._openCreateInvoice,
        onCreateReceipt: state._openCreateReceipt,
        onEditSelectedClient: () {
          if (state._selectedClient != null) {
            state._openEditClient(state._selectedClient!);
          }
        },
        onOpenInvoiceDetail: state._openInvoiceDetail,
        onEditInvoice:
            state.canEditIssuedInvoices(context) ? state._openEditDraft : null,
        onEditReceipt: state._openEditReceipt,
        invoicePreviewBuilder: (
          context,
          invoice,
          onClose,
          onPrevious,
          onNext,
        ) =>
            InvoiceDetailSheet(
          key: ValueKey('client-invoice-preview-${invoice.id}'),
          invoice: invoice,
          client: state._resolveInvoiceClient(
            invoice,
            state._clients,
            AppLocalizations.of(context)!,
          ),
          billingProfile: state._billingProfile,
          group: state.widget.group,
          onEditInvoice: state.canEditIssuedInvoices(context)
              ? () => state._openEditDraft(invoice)
              : null,
          onInvoiceChanged: state._refreshInvoiceListsOnly,
          onOpenRecurringSeries: (seriesId) => state._updateView(() {
            state._recurringSeriesToOpen = seriesId;
            state._selectedMenu = 'recurring';
          }),
          onOpenDeliveryRecord: () =>
              state._updateView(() => state._selectedMenu = 'emails'),
          onClose: onClose,
          onPrevious: onPrevious,
          onNext: onNext,
          onExpand: null,
          isExpanded: false,
          actionsInHeader: true,
        ),
        receiptPreviewBuilder: (
          context,
          receipt,
          onClose,
          onPrevious,
          onNext,
        ) {
          final client = state._clients.firstWhere(
            (item) => item.id == receipt.clientId,
            orElse: () => state._selectedClient!,
          );
          return ReceiptDetailCard(
            key: ValueKey('client-receipt-preview-${receipt.id}'),
            receipt: receipt,
            client: client,
            billingProfile: state._billingProfile,
            onEdit: () => state._openEditReceipt(receipt),
            onPreviewPdf: () => state._previewReceiptPdf(receipt),
            onDownloadPdf: () => state._downloadReceiptPdf(receipt),
            onIssue: () => state._issueReceipt(receipt),
            onMarkSent: () => state._markReceiptSent(receipt),
            onMarkUnsent: () => state._markReceiptUnsent(receipt),
            onDeleteDraft: () => state._deleteReceipt(receipt),
            onImportJson: () => state._openReceiptJsonImportDialog(receipt),
            onLoadInlinePdf: () => state._loadReceiptInlinePdfBytes(receipt),
            previewInteractive: !state._disableReceiptPreviewInteraction,
            onPrevious: onPrevious,
            onNext: onNext,
            onClose: onClose,
            onExpand: null,
            isExpanded: false,
          );
        },
        onDeleteInvoice: state._deleteInvoice,
        onDownloadVisibleInvoices: state._downloadVisibleInvoicesPdfs,
        onAddClient: state._openCreateClient,
        onEditClient: state._openInlineClientEditor,
        onRefresh: state._refreshClientsSection,
        refreshing: state._refreshingClientsSection == true,
        onUpdateClientClassification: state._updateClientClassification,
      );
    }

    if (state._selectedMenu == 'billing_profile') {
      return BillingProfileInlineEditor(
        initial: state._billingProfile,
        groupId: state.widget.group.id,
        api: state._billingApi,
        onSaved: (updated) {
          if (!state.mounted) return;
          state._updateView(() => state._billingProfile = updated);
          final l = AppLocalizations.of(context)!;
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(l.billingProfileSaved)));
        },
        showFolder: false,
      );
    }

    if (state._selectedMenu == 'receipts') {
      return GroupReceiptsView(
        drafts: state._receiptDrafts,
        receipts: state._receipts,
        clients: state._clients,
        billingProfile: state._billingProfile,
        selectedReceipt: state._selectedReceipt,
        onSelectReceipt: (r) =>
            state._updateView(() => state._selectedReceipt = r),
        onCreateReceipt: state._openCreateReceipt,
        onRefresh: state._refreshInvoiceListsOnly,
        onEditReceipt: state._openEditReceipt,
        onIssueReceipt: state._issueReceipt,
        onIssueSelectedReceipts: state._issueSelectedReceipts,
        onMarkReceiptSent: state._markReceiptSent,
        onMarkReceiptUnsent: state._markReceiptUnsent,
        onDeleteReceipt: state._deleteReceipt,
        onPreviewPdf: state._previewReceiptPdf,
        onDownloadPdf: state._downloadReceiptPdf,
        onImportJson: state._openReceiptJsonImportDialog,
        onLoadInlinePdf: state._loadReceiptInlinePdfBytes,
        disableDetailPreviewInteraction:
            state._disableReceiptPreviewInteraction,
        initialTabIndex: state._receiptListTabIndex,
        showHeaderTabs: false,
        onTabChanged: (index) =>
            state._updateView(() => state._receiptListTabIndex = index),
        onClearSelection: () =>
            state._updateView(() => state._selectedReceipt = null),
        modeNotifier: state._receiptSplitModeNotifier,
      );
    }

    if (state._selectedMenu == 'receipt_editor') {
      final number = state._receiptEditorReceipt?.receiptNumber?.trim() ?? '';
      if (number.isNotEmpty) {
        final isEs = Localizations.localeOf(context).languageCode == 'es';
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!context.mounted) return;
          WorkspaceTabScope.maybeOf(context)?.updateTitle(
            '${isEs ? 'Recibo' : 'Receipt'} #$number',
          );
        });
      }
      return ReceiptEditorWizardScreen(
        key: ValueKey(
          'inline-receipt-editor-${state._receiptEditorSession}-${state._receiptEditorReceipt?.id ?? 'new'}-${state._receiptEditorClientId ?? 'none'}',
        ),
        group: state.widget.group,
        clients: state._clients,
        initialClientId: state._receiptEditorClientId,
        initialReceipt: state._receiptEditorReceipt,
        embedded: true,
        onUnsavedStateChanged: (dirty) {
          state._inlineReceiptEditorUnsaved = dirty;
          state._setWorkspaceDirty(dirty);
        },
        onClose: (changed) => state._closeInlineReceiptEditor(changed: changed),
      );
    }

    if (state._selectedMenu == 'expenses_upload') {
      return ExpenseUploadScreen(
        key: const ValueKey('expenses_upload'),
        embedded: true,
        onUploaded: state._loadAll,
        initialTabIndex: 1,
        uploadOnly: true,
        groupId: state.widget.group.id,
        groupName: state.widget.group.name,
      );
    }

    if (state._selectedMenu == 'expenses_import_history') {
      return ExpenseImportHistoryScreen(groupId: state.widget.group.id);
    }

    if (state._selectedMenu == 'expenses_list') {
      return ExpenseUploadScreen(
        key: state._safeExpensesListKey,
        embedded: true,
        onUploaded: state._loadAll,
        initialTabIndex: 0,
        listOnly: true,
        groupId: state.widget.group.id,
        groupName: state.widget.group.name,
      );
    }

    if (state._selectedMenu == 'providers') {
      return ExpenseUploadScreen(
        key: const ValueKey('expenses_providers'),
        embedded: true,
        providersOnly: true,
        groupId: state.widget.group.id,
        groupName: state.widget.group.name,
      );
    }

    if (state._selectedMenu == 'provider_new') {
      return ExpenseUploadScreen(
        key: const ValueKey('provider_new'),
        embedded: true,
        providerFormOnly: true,
        groupId: state.widget.group.id,
        groupName: state.widget.group.name,
      );
    }

    if (state._selectedMenu == 'vat') {
      return VatSummaryView(
        api: state._vatApi,
        groupId: state.widget.group.id,
        timezone: state.widget.group.businessHours?.timezone ?? 'Europe/Madrid',
      );
    }

    if (state._selectedMenu == 'expenses_suspects') {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        child: ExpenseVatAuditView(
          key: const ValueKey('expenses_suspects'),
          groupId: state.widget.group.id,
          onEditExpense: (expenseId) async =>
              state._openExpenseForEdit(expenseId),
        ),
      );
    }

    if (state._selectedMenu == 'invoices_suspects') {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        child: InvoiceVatAuditView(
          key: const ValueKey('invoices_suspects'),
          groupId: state.widget.group.id,
          clients: state._clients,
          onEditInvoice: state._openInvoiceFromBudgetConversion,
        ),
      );
    }

    if (state._selectedMenu == 'invoices_accountant_compare') {
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        child: InvoiceAccountantCompareView(
          key: const ValueKey('invoices_accountant_compare'),
          groupId: state.widget.group.id,
          clients: state._clients,
          onEditInvoice: state._openInvoiceFromBudgetConversion,
        ),
      );
    }

    if (state._selectedMenu == 'budgets_list') {
      return GroupInvoicesBudgetsView(
        key: ValueKey('group-invoices-budgets-list-${state.widget.group.id}'),
        groupId: state.widget.group.id,
        clients: state._clients,
        mode: GroupInvoicesBudgetsMode.list,
        initialSelectedBudgetId: state.widget.initialBudgetId,
        onOpenInvoiceId: state._openInvoiceFromBudgetConversion,
        onEditDraftBudget: state._openDraftBudgetEditor,
      );
    }

    if (state._selectedMenu == 'budgets_new') {
      final editorBudgetId =
          state._budgetEditorBudgetId ?? state.widget.initialBudgetId;
      return GroupInvoicesBudgetsView(
        key: ValueKey(
          'group-invoices-budgets-create-${state.widget.group.id}-${editorBudgetId ?? 'new'}',
        ),
        groupId: state.widget.group.id,
        clients: state._clients,
        mode: GroupInvoicesBudgetsMode.create,
        initialSelectedBudgetId: editorBudgetId,
        onUnsavedStateChanged: (dirty) {
          state._budgetEditorUnsaved = dirty;
          state._setWorkspaceDirty(dirty);
        },
        onExitEditor:
            editorBudgetId == null ? null : state._closeBudgetEditorToList,
      );
    }

    if (state._selectedMenu == 'budgets_convert') {
      return PresupuestoInvoiceConversionView(
        key: ValueKey(
          'presupuesto-conversion-${state.widget.group.id}-${state.widget.initialBudgetId ?? ''}',
        ),
        groupId: state.widget.group.id,
        clients: state._clients,
        initialSelectedBudgetId: state.widget.initialBudgetId,
        onOpenInvoiceId: state._openInvoiceFromBudgetConversion,
      );
    }

    if (state._selectedMenu == 'recurring') {
      return RecurringInvoicesScreen(
        group: state.widget.group,
        embedded: true,
        initialSeriesId: state._recurringSeriesToOpen,
        onSeriesOpened: () =>
            state._updateView(() => state._recurringSeriesToOpen = null),
        onActionsReady: (actions) => state._updateView(
          () => state._recurringInvoiceActions = actions,
        ),
      );
    }

    if (state._selectedMenu == 'recurring_receipts') {
      return RecurringReceiptsScreen(
        group: state.widget.group,
        embedded: true,
        initialSeriesId: state._recurringSeriesToOpen,
        onSeriesOpened: () =>
            state._updateView(() => state._recurringSeriesToOpen = null),
        onActionsReady: (actions) => state._updateView(
          () => state._recurringReceiptActions = actions,
        ),
      );
    }

    if (state._selectedMenu == 'client_classifications') {
      return ClientClassificationsView(
        key: ValueKey(
          'client_classifications_${state._classificationViewRefreshTick}',
        ),
        onManageClassifications: state._openClientClassificationManager,
        showCreateAction: true,
        groupId: state.widget.group.id,
        clients: state._clients,
        invoices: state._invoices,
        onEditClient: state._openEditClient,
        onUpdateClient: state._patchClassificationClient,
        onDeleteClient: state._deleteClassificationClient,
      );
    }

    if (menu == 'invoices_drafts') {
      return GroupInvoicesInvoicesView(
        drafts: state._drafts,
        invoices: state._invoices,
        clients: state._clients,
        billingProfile: state._billingProfile,
        group: state.widget.group,
        selectedInvoice: state._selectedInvoice,
        onSelectInvoice: (inv) =>
            state._updateView(() => state._selectedInvoice = inv),
        onClearSelection: () =>
            state._updateView(() => state._selectedInvoice = null),
        onDeleteInvoice: state._deleteInvoice,
        onEditDraft: state._openEditDraft,
        onIssueDraft: state._issueInvoice,
        onIssueAllDrafts: state._issueAllDraftInvoices,
        onCreateInvoice: state._openCreateInvoice,
        onRefresh: state._refreshInvoiceListsOnly,
        onDownloadFiltered: state._downloadFilteredInvoices,
        onDownloadExcelFiltered: state._downloadFilteredInvoicesExcel,
        sortState: state._effectiveInvoiceSortState,
        onSortBySelected: state._handleInvoiceSortBySelected,
        sortLoading: state._effectiveSortingInvoices,
        issueAllDraftsLoading: state._issuingAllDrafts == true,
        initialTabIndex: 0,
        onOpenRecurringSeries: (seriesId) => state._updateView(() {
          state._recurringSeriesToOpen = seriesId;
          state._selectedMenu = 'recurring';
        }),
        onOpenDeliveryRecord: () =>
            state._updateView(() => state._selectedMenu = 'emails'),
        canEditIssued: state.canEditIssuedInvoices(context),
        showHeaderTabs: false,
        toolbarLeading: invoiceToolbarLeading,
        toolbarOptions: invoiceToolbarOptions,
      );
    }

    if (menu == 'emails') {
      return GroupInvoicesEmailsView(
        group: state.widget.group,
        selectedInvoice: state._selectedInvoice,
        clients: state._clients,
      );
    }

    if (menu == 'invoice_sends') {
      return PremiumFeatureGate(
        group: state.widget.group,
        feature: PremiumFeatureRequest.email,
        child: InvoiceSendsScreen(
          key: ValueKey('invoice-sends-${state.widget.group.id}'),
          groupId: state.widget.group.id,
          invoices: state._invoices,
          clients: state._clients,
          onRefresh: () => state._refreshInvoiceListsOnly(emitErrorSnack: true),
          onEditClient: state._openEditClient,
        ),
      );
    }

    if (menu == 'invoices_issued') {
      return GroupInvoicesInvoicesView(
        drafts: state._drafts,
        invoices: state._invoices,
        clients: state._clients,
        billingProfile: state._billingProfile,
        group: state.widget.group,
        selectedInvoice: state._selectedInvoice,
        onSelectInvoice: (inv) =>
            state._updateView(() => state._selectedInvoice = inv),
        onClearSelection: () =>
            state._updateView(() => state._selectedInvoice = null),
        onDeleteInvoice: state._deleteInvoice,
        onEditDraft: state._openEditDraft,
        onIssueDraft: state._issueInvoice,
        onIssueAllDrafts: state._issueAllDraftInvoices,
        onCreateInvoice: state._openCreateInvoice,
        onRefresh: state._refreshInvoiceListsOnly,
        onDownloadFiltered: state._downloadFilteredInvoices,
        onDownloadExcelFiltered: state._downloadFilteredInvoicesExcel,
        sortState: state._effectiveInvoiceSortState,
        onSortBySelected: state._handleInvoiceSortBySelected,
        sortLoading: state._effectiveSortingInvoices,
        issueAllDraftsLoading: state._issuingAllDrafts == true,
        initialTabIndex: 1,
        onOpenRecurringSeries: (seriesId) => state._updateView(() {
          state._recurringSeriesToOpen = seriesId;
          state._selectedMenu = 'recurring';
        }),
        onOpenDeliveryRecord: () =>
            state._updateView(() => state._selectedMenu = 'emails'),
        canEditIssued: state.canEditIssuedInvoices(context),
        showHeaderTabs: false,
        toolbarLeading: invoiceToolbarLeading,
        toolbarOptions: invoiceToolbarOptions,
      );
    }

    return GroupInvoicesInvoicesView(
      drafts: state._drafts,
      invoices: state._invoices,
      clients: state._clients,
      billingProfile: state._billingProfile,
      group: state.widget.group,
      selectedInvoice: state._selectedInvoice,
      onSelectInvoice: (inv) =>
          state._updateView(() => state._selectedInvoice = inv),
      onClearSelection: () =>
          state._updateView(() => state._selectedInvoice = null),
      onDeleteInvoice: state._deleteInvoice,
      onEditDraft: state._openEditDraft,
      onIssueDraft: state._issueInvoice,
      onIssueAllDrafts: state._issueAllDraftInvoices,
      onCreateInvoice: state._openCreateInvoice,
      onRefresh: state._refreshInvoiceListsOnly,
      onDownloadFiltered: state._downloadFilteredInvoices,
      onDownloadExcelFiltered: state._downloadFilteredInvoicesExcel,
      sortState: state._effectiveInvoiceSortState,
      onSortBySelected: state._handleInvoiceSortBySelected,
      sortLoading: state._effectiveSortingInvoices,
      issueAllDraftsLoading: state._issuingAllDrafts == true,
      onOpenRecurringSeries: (seriesId) => state._updateView(() {
        state._recurringSeriesToOpen = seriesId;
        state._selectedMenu = 'recurring';
      }),
      onOpenDeliveryRecord: () =>
          state._updateView(() => state._selectedMenu = 'emails'),
      canEditIssued: state.canEditIssuedInvoices(context),
      showHeaderTabs: false,
      toolbarLeading: invoiceToolbarLeading,
      toolbarOptions: invoiceToolbarOptions,
    );
  }
}
