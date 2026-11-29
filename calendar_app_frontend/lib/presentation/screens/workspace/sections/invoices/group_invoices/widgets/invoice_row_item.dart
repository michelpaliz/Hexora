import 'package:hexora/presentation/shared/widgets/documents/compact_document_row.dart';
import 'package:hexora/presentation/shared/widgets/documents/hexora_status_badge.dart';
import 'package:hexora/presentation/shared/widgets/hexora_popup_menu.dart';
import 'package:hexora/presentation/shared/widgets/financial/hexora_financial_table.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_line.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/invoicing/invoice_lines_api.dart';
import 'package:hexora/services/shared/content_disposition.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/delivery_status_badge.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';

class InvoiceListItem extends StatefulWidget {
  final Invoice invoice;
  final GroupClient client;
  final VoidCallback? onTap;
  final VoidCallback? onPreview;
  final VoidCallback? onDelete;
  final VoidCallback? onEdit;
  final VoidCallback? onIssue;
  final VoidCallback? onLinkInvoice;
  final VoidCallback? onInspectRecurrence;
  final bool warning;
  final String? warningLabel;
  final bool monthWarning;
  final String? monthWarningLabel;
  final String? monthWarningTooltip;
  final String? dateWarningTooltip;
  final String? financialMismatchTooltip;
  final bool selected;
  final bool mobile;
  final Set<HexoraFinancialColumn> visibleFinancialColumns;

  /// Hide the client name when the list is already scoped to one client;
  /// the invoice number becomes the row title instead.
  final bool showClient;

  const InvoiceListItem({
    super.key,
    required this.invoice,
    required this.client,
    this.onTap,
    this.onPreview,
    this.onDelete,
    this.onEdit,
    this.onIssue,
    this.onLinkInvoice,
    this.onInspectRecurrence,
    this.warning = false,
    this.warningLabel,
    this.monthWarning = false,
    this.monthWarningLabel,
    this.monthWarningTooltip,
    this.dateWarningTooltip,
    this.financialMismatchTooltip,
    this.selected = false,
    this.mobile = false,
    this.showClient = true,
    this.visibleFinancialColumns = const {
      HexoraFinancialColumn.date,
      HexoraFinancialColumn.taxableBase,
      HexoraFinancialColumn.vat,
      HexoraFinancialColumn.total,
    },
  });

  @override
  State<InvoiceListItem> createState() => _InvoiceListItemState();
}

class _InvoiceListItemState extends State<InvoiceListItem> {
  final _linesApi = InvoiceLinesApi();

  bool _loadingMeta = false;
  bool _downloadingPdf = false;
  bool _savingInternalNotes = false;
  String? _internalNotes;

  Future<void> _downloadPdf() async {
    if (_downloadingPdf) return;
    setState(() => _downloadingPdf = true);
    try {
      final r = await InvoicesApi().downloadPdf(widget.invoice.id);
      final name = widget.invoice.invoiceNumber.trim().isNotEmpty
          ? widget.invoice.invoiceNumber.trim()
          : widget.invoice.id.trim();
      await launchFileDownload(
        r.bodyBytes,
        fileName: downloadFileNameFromHeaders(
          r.headers,
          fallback: name.endsWith('.pdf') ? name : 'invoice-$name.pdf',
        ),
        mimeType: 'application/pdf',
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(e.toString())));
    } finally {
      if (mounted) setState(() => _downloadingPdf = false);
    }
  }

  int? _lineCount;
  num? _subtotal;
  num? _taxTotal;
  num? _total;
  num? _discountAmount;
  num? _discountPercent;
  List<String> _conceptDescriptions = const [];

  @override
  void initState() {
    super.initState();
    _internalNotes = widget.invoice.internalNotes;
    _seedFromInvoice();
    _maybeFetchMeta();
  }

  @override
  void didUpdateWidget(covariant InvoiceListItem oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.invoice.id != widget.invoice.id ||
        oldWidget.invoice.internalNotes != widget.invoice.internalNotes) {
      _internalNotes = widget.invoice.internalNotes;
    }
    if (oldWidget.invoice.id != widget.invoice.id ||
        oldWidget.invoice.lines.length != widget.invoice.lines.length ||
        oldWidget.invoice.blocks.length != widget.invoice.blocks.length ||
        oldWidget.invoice.subtotal != widget.invoice.subtotal ||
        oldWidget.invoice.taxTotal != widget.invoice.taxTotal ||
        oldWidget.invoice.total != widget.invoice.total) {
      _seedFromInvoice();
      _maybeFetchMeta();
    }
  }

  Future<void> _editInternalNotes() async {
    if (_savingInternalNotes) return;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final existing = (_internalNotes ?? '').trim();
    final controller = TextEditingController(text: existing);
    final submitted = await showDialog<String?>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isEs ? 'Nota interna' : 'Internal note'),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: TextField(
            controller: controller,
            autofocus: true,
            minLines: 3,
            maxLines: 7,
            maxLength: 1000,
            decoration: InputDecoration(
              hintText: isEs
                  ? 'Visible solo para el equipo de tu negocio'
                  : 'Visible only to your business team',
              helperText: isEs
                  ? 'No se incluye en el PDF ni se comparte con el cliente.'
                  : 'Not included in the PDF or shared with the client.',
              helperMaxLines: 2,
              border: const OutlineInputBorder(),
            ),
          ),
        ),
        actions: [
          if (existing.isNotEmpty)
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(''),
              child: Text(
                isEs ? 'Eliminar' : 'Remove',
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text(isEs ? 'Cancelar' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () =>
                Navigator.of(dialogContext).pop(controller.text.trim()),
            child: Text(isEs ? 'Guardar' : 'Save'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (submitted == null || !mounted) return;
    if (submitted.isEmpty && existing.isNotEmpty) {
      final confirmed = await showDialog<bool>(
            context: context,
            builder: (dialogContext) => AlertDialog(
              title:
                  Text(isEs ? 'Eliminar nota interna' : 'Remove internal note'),
              content: Text(isEs
                  ? 'La nota se eliminará de esta factura.'
                  : 'The note will be removed from this invoice.'),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(dialogContext).pop(false),
                  child: Text(isEs ? 'Cancelar' : 'Cancel'),
                ),
                FilledButton(
                  onPressed: () => Navigator.of(dialogContext).pop(true),
                  child: Text(isEs ? 'Eliminar' : 'Remove'),
                ),
              ],
            ),
          ) ??
          false;
      if (!confirmed || !mounted) return;
    }

    setState(() => _savingInternalNotes = true);
    try {
      final saved = await InvoicesApi().updateInternalNotes(
        widget.invoice.id,
        submitted.isEmpty ? null : submitted,
      );
      if (!mounted) return;
      setState(() => _internalNotes = saved);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(isEs
              ? 'No se pudo guardar la nota interna.'
              : 'Could not save the internal note.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _savingInternalNotes = false);
    }
  }

  void _seedFromInvoice([Invoice? source]) {
    final inv = source ?? widget.invoice;
    _discountAmount = inv.discountAmount;
    _discountPercent = inv.discountPercent;
    if (inv.lines.isNotEmpty) {
      _applyLineTotals(inv.lines, invoice: inv);
      return;
    }

    final billableBlocks = inv.blocks
        .where((block) =>
            block.type.trim().toLowerCase() == InvoiceBlockType.item ||
            block.isBillable == true)
        .toList(growable: false);
    if (billableBlocks.isNotEmpty) {
      _lineCount = billableBlocks.length;
      _conceptDescriptions = billableBlocks
          .map((block) =>
              (block.description ?? block.title ?? block.text ?? '').trim())
          .where((description) => description.isNotEmpty)
          .toList(growable: false);
      final calculatedSubtotal = billableBlocks.fold<num>(0, (sum, block) {
        final raw = (block.qty ?? 1) * (block.unitPrice ?? 0);
        final discount = (block.discountRate ?? 0).clamp(0, 100);
        return sum + (block.lineSubtotal ?? raw * (1 - discount / 100));
      });
      final calculatedTax = billableBlocks.fold<num>(0, (sum, block) {
        final raw = (block.qty ?? 1) * (block.unitPrice ?? 0);
        final discount = (block.discountRate ?? 0).clamp(0, 100);
        final subtotal = block.lineSubtotal ?? raw * (1 - discount / 100);
        return sum + (block.lineTax ?? subtotal * ((block.taxRate ?? 0) / 100));
      });
      _subtotal = inv.subtotal ?? calculatedSubtotal;
      _taxTotal = inv.taxTotal ?? calculatedTax;
      _total = inv.total ?? calculatedSubtotal + calculatedTax;
      return;
    }

    _lineCount = null;
    _subtotal = inv.subtotal;
    _taxTotal = inv.taxTotal;
    _total = inv.total;
    _conceptDescriptions = const [];
  }

  void _applyLineTotals(List<InvoiceLine> lines, {required Invoice invoice}) {
    num subtotalFor(InvoiceLine line) {
      final raw = line.quantity * line.unitPrice;
      final discount = line.discountRate.clamp(0, 100);
      return line.lineSubtotal ?? raw * (1 - discount / 100);
    }

    num taxFor(InvoiceLine line) =>
        line.lineTax ?? subtotalFor(line) * (line.taxRate / 100);

    final calculatedSubtotal =
        lines.fold<num>(0, (sum, line) => sum + subtotalFor(line));
    final calculatedTax = lines.fold<num>(0, (sum, line) => sum + taxFor(line));
    _lineCount = lines.length;
    _conceptDescriptions = lines
        .map((line) => line.description.trim())
        .where((description) => description.isNotEmpty)
        .toList(growable: false);
    _subtotal = invoice.subtotal ?? calculatedSubtotal;
    _taxTotal = invoice.taxTotal ?? calculatedTax;
    _total = invoice.total ?? calculatedSubtotal + calculatedTax;
  }

  Future<void> _maybeFetchMeta() async {
    if (!mounted || _loadingMeta || widget.mobile) return;
    if (widget.invoice.id.trim().isEmpty) return;
    if (widget.invoice.lines.isNotEmpty) return;
    if (_lineCount != null) return;

    setState(() => _loadingMeta = true);
    try {
      var source = widget.invoice;
      var lines = await _linesApi.list(widget.invoice.id);
      if (lines.isEmpty) {
        try {
          source = await InvoicesApi().getById(widget.invoice.id);
          lines = source.lines;
        } catch (_) {
          // Keep the list endpoint result when the detailed draft is unavailable.
        }
      }
      if (!mounted) return;
      setState(() {
        if (lines.isNotEmpty) {
          _applyLineTotals(lines, invoice: source);
        } else {
          _seedFromInvoice(source);
        }
        _discountAmount = source.discountAmount;
        _discountPercent = source.discountPercent;
      });
    } catch (_) {
      if (!mounted) return;
    } finally {
      if (mounted) setState(() => _loadingMeta = false);
    }
  }

  Widget _buildMobileCard(AppLocalizations l, AppTypography t, ColorScheme cs,
      String total, String date) {
    final inv = widget.invoice;
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final paymentStatus = (inv.paymentStatus ?? '').trim().toLowerCase();
    final paymentLabel = switch (paymentStatus) {
      'paid' => isEs ? 'Pagada' : 'Paid',
      'partial' => isEs ? 'Parcial' : 'Partial',
      'overdue' => isEs ? 'Vencida' : 'Overdue',
      _ => isEs ? 'Pendiente' : 'Pending',
    };
    final paymentColor = switch (paymentStatus) {
      'paid' => Theme.of(context).brightness == Brightness.light
          ? const Color(0xFF2E7D32)
          : const Color(0xFF81C784),
      'partial' => cs.tertiary,
      'overdue' => cs.error,
      _ => cs.onSurfaceVariant,
    };
    final paymentIcon = switch (paymentStatus) {
      'paid' => Icons.check_circle_outline_rounded,
      'partial' => Icons.timelapse_rounded,
      'overdue' => Icons.warning_amber_rounded,
      _ => Icons.schedule_rounded,
    };
    final menu = HexoraPopupMenuButton<String>(
      tooltip: isEs ? 'Más acciones' : 'More actions',
      onSelected: (value) {
        if (value == 'edit') widget.onEdit?.call();
        if (value == 'internal_notes') _editInternalNotes();
        if (value == 'download') _downloadPdf();
        if (value == 'issue') widget.onIssue?.call();
        if (value == 'link_invoice') widget.onLinkInvoice?.call();
        if (value == 'delete') widget.onDelete?.call();
      },
      itemBuilder: (_) => [
        if (widget.onEdit != null)
          HexoraPopupMenuActionItem<String>(
            value: 'edit',
            icon: Icons.edit_outlined,
            label: l.edit,
          ),
        HexoraPopupMenuActionItem<String>(
          value: 'internal_notes',
          enabled: !_savingInternalNotes,
          icon: Icons.lock_outline_rounded,
          label: (_internalNotes ?? '').trim().isEmpty
              ? (isEs ? 'Añadir nota interna' : 'Add internal note')
              : (isEs ? 'Editar nota interna' : 'Edit internal note'),
        ),
        HexoraPopupMenuActionItem<String>(
          value: 'download',
          enabled: !_downloadingPdf,
          icon: Icons.download_rounded,
          label: isEs ? 'Descargar PDF' : 'Download PDF',
        ),
        if (widget.onIssue != null)
          HexoraPopupMenuActionItem<String>(
            value: 'issue',
            icon: Icons.fact_check_outlined,
            label: l.invoiceIssueCta,
            tone: HexoraPopupMenuTone.primary,
          ),
        if (widget.onLinkInvoice != null)
          HexoraPopupMenuActionItem<String>(
            value: 'link_invoice',
            icon: Icons.link_rounded,
            label: isEs ? 'Vincular factura' : 'Link invoice',
          ),
        if (widget.onDelete != null) const HexoraPopupMenuDivider(),
        if (widget.onDelete != null)
          HexoraPopupMenuActionItem<String>(
            value: 'delete',
            icon: Icons.delete_outline_rounded,
            label: l.remove,
            tone: HexoraPopupMenuTone.destructive,
          ),
      ],
    );
    return Material(
      color: widget.selected
          ? cs.primary.withValues(alpha: .08)
          : Colors.transparent,
      child: InkWell(
        onTap: widget.onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 58),
          padding: const EdgeInsetsDirectional.fromSTEB(12, 6, 4, 6),
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: cs.outlineVariant.withValues(alpha: .35),
              ),
              left: widget.selected
                  ? BorderSide(color: cs.primary, width: 3)
                  : BorderSide.none,
            ),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Row(
                      children: [
                        Flexible(
                          child: Text(
                            inv.displayNumber(draftLabel: l.statusDraft),
                            maxLines: 1,
                            style: t.bodyMedium.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        if (date.isNotEmpty) ...[
                          const SizedBox(width: 7),
                          Text(
                            date,
                            style: t.caption.copyWith(
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 116),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerEnd,
                      child: Text(
                        total,
                        maxLines: 1,
                        style: t.bodyMedium.copyWith(
                          fontWeight: FontWeight.w800,
                          fontFeatures: HexoraTypography.numericFeatures,
                        ),
                      ),
                    ),
                  ),
                  menu,
                ],
              ),
              const SizedBox(height: 3),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      widget.client.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
                    ),
                  ),
                  DeliveryStatusBadge(
                    groupId: inv.groupId,
                    status: inv.deliveryStatus,
                    channel: inv.deliveryChannel,
                    sentAt: inv.sentAt,
                    deliveryError: inv.deliveryError,
                    feminine: true,
                    compact: true,
                  ),
                  const SizedBox(width: 6),
                  Tooltip(
                    message: paymentLabel,
                    child: Icon(
                      paymentIcon,
                      size: 16,
                      color: paymentColor,
                    ),
                  ),
                  const SizedBox(width: 10),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final isLight = Theme.of(context).brightness == Brightness.light;

    final date = widget.invoice.issueDate ??
        widget.invoice.registeredAt ??
        widget.invoice.occurrenceDate;
    final dateLabel = date == null
        ? ''
        : DateFormat.yMMMd(l.localeName).format(date.toLocal());

    // ignore: unused_local_variable
    final linesCountLabel =
        _lineCount?.toString() ?? (_loadingMeta ? '…' : '-');
    final money = NumberFormat.currency(locale: l.localeName, symbol: '€');

    final backendTotalLabel = (widget.invoice.totalFormatted ?? '').trim();
    final totalLabel = _total != null
        ? money.format(_total)
        : (backendTotalLabel.isNotEmpty ? backendTotalLabel : '');

    if (widget.mobile) {
      return _buildMobileCard(l, t, cs, totalLabel, dateLabel);
    }

    final settlement = widget.invoice.finalSettlement;
    final settlementDeduction = (settlement?.deductedTotal ?? 0).toDouble();
    final discountByAmount = (_discountAmount ?? 0).toDouble();
    final discountByPercent = discountByAmount <= 0 &&
            (_discountPercent ?? 0) > 0
        ? ((_subtotal ?? 0).toDouble() * (_discountPercent!.toDouble() / 100))
        : 0.0;
    final isIssued =
        (widget.invoice.status ?? '').toLowerCase().contains('issue');
    final isLinked = widget.invoice.isLinkedResolved;
    final invoiceType = (widget.invoice.invoiceType ?? '').trim().toLowerCase();
    // ignore: unused_local_variable
    final showInvoiceType = invoiceType == 'advance' || invoiceType == 'final';
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final showsAdvanceDeduction =
        invoiceType == 'final' && settlementDeduction > 0;
    final effectiveDiscount = showsAdvanceDeduction
        ? settlementDeduction
        : (discountByAmount > 0 ? discountByAmount : discountByPercent);
    final hasDiscount = effectiveDiscount > 0;
    final discountLabel = showsAdvanceDeduction
        ? (() {
            final n = (settlement?.advanceInvoiceNumber ?? '').trim();
            final b = isEs ? 'Anticipo' : 'Advance';
            return n.isEmpty ? b : '$b ${settlement!.advanceInvoiceNumber}';
          })()
        : (isEs ? 'Descuento' : 'Discount');
    final issuerName = widget.invoice.issuedByDisplayName;
    final issuedAt = widget.invoice.issuedAtResolved;
    final issuedAtLabel = issuedAt == null
        ? null
        : DateFormat.yMMMd(l.localeName).add_Hm().format(issuedAt.toLocal());
    final issuedByValue =
        issuerName ?? (isEs ? 'Emisor no registrado' : 'Issuer not recorded');
    final issuedByTooltip = [
      isEs ? 'Emitida por $issuedByValue' : 'Issued by $issuedByValue',
      if (issuedAtLabel != null) issuedAtLabel,
    ].join(' · ');

    final rawStatus = (widget.invoice.status ?? '').trim().toLowerCase();
    final isCancelled = rawStatus.contains('cancel');
    final isRectified = rawStatus.contains('rectif');
    final documentStatusLabel = isCancelled
        ? (isEs ? 'Anulada' : 'Cancelled')
        : isRectified
            ? (isEs ? 'Rectificativa' : 'Rectified')
            : isIssued
                ? l.statusIssued
                : l.statusDraft;
    final documentStatus = isCancelled
        ? HexoraDocumentStatus.cancelled
        : isRectified
            ? HexoraDocumentStatus.rectified
            : isIssued
                ? HexoraDocumentStatus.issued
                : HexoraDocumentStatus.draft;
    final backendLinkStatusLabel =
        (widget.invoice.linkStatusLabel ?? '').trim();
    // ignore: unused_local_variable
    final linkTooltip = backendLinkStatusLabel.isNotEmpty
        ? backendLinkStatusLabel
        : (isLinked
            ? (isEs
                ? 'Conciliada con un movimiento bancario'
                : 'Reconciled with a bank transaction')
            : (isEs
                ? 'Sin conciliar con movimientos bancarios'
                : 'Not reconciled with a bank transaction'));

    final warning = widget.warning;
    final isRecurring =
        (widget.invoice.recurringSeriesId?.trim().isNotEmpty ?? false) ||
            widget.invoice.occurrenceDate != null;
    final monthWarning = widget.monthWarning && !isRecurring;
    final amber = isLight ? const Color(0xFF9A5B00) : const Color(0xFFFFC247);

    // Subtotal/IVA tooltip string
    // ignore: unused_local_variable
    String? breakdownTooltip;
    if (_subtotal != null || _taxTotal != null) {
      final parts = <String>[];
      if (_subtotal != null) parts.add('Sub: ${money.format(_subtotal)}');
      if (hasDiscount) {
        parts.add('$discountLabel: -${money.format(effectiveDiscount)}');
      }
      if (_taxTotal != null) parts.add('IVA: ${money.format(_taxTotal)}');
      breakdownTooltip = parts.join('  ·  ');
    }

    String warningText(String? text) => (text ?? '').trim().isNotEmpty
        ? text!.trim()
        : (isEs ? 'Requiere atención' : 'Requires attention');
    final numberLabel = widget.invoice.displayNumber(draftLabel: l.statusDraft);
    final paymentStatus =
        (widget.invoice.paymentStatus ?? '').trim().toLowerCase();
    final paymentLabel = switch (paymentStatus) {
      'paid' => isEs ? 'Pagada' : 'Paid',
      'partial' => isEs ? 'Parcial' : 'Partial',
      'overdue' => isEs ? 'Vencida' : 'Overdue',
      'unpaid' => isEs ? 'No pagada' : 'Unpaid',
      _ => isEs ? 'Sin información' : 'No information',
    };
    final paymentColor = switch (paymentStatus) {
      'paid' => isLight ? const Color(0xFF2E7D32) : const Color(0xFF81C784),
      'partial' => amber,
      'overdue' => cs.error,
      'unpaid' => cs.onSurfaceVariant,
      _ => cs.onSurfaceVariant,
    };
    Widget delivery({required bool compact}) => DeliveryStatusBadge(
          groupId: widget.invoice.groupId,
          status: widget.invoice.deliveryStatus,
          channel: widget.invoice.deliveryChannel,
          sentAt: widget.invoice.sentAt,
          deliveryError: widget.invoice.deliveryError,
          feminine: true,
          compact: compact,
        );
    final concept =
        _conceptDescriptions.isEmpty || _conceptDescriptions.first.isEmpty
            ? null
            : Tooltip(
                message: _conceptDescriptions
                    .where((description) => description.isNotEmpty)
                    .join('\n'),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: Text(
                        _conceptDescriptions.first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: t.bodySmall.copyWith(
                          fontSize: 11.5,
                          color: cs.onSurfaceVariant,
                        ),
                      ),
                    ),
                    if (_conceptDescriptions.length > 1) ...[
                      const SizedBox(width: 4),
                      Text(
                        '+${_conceptDescriptions.length - 1}',
                        style: t.caption.copyWith(
                          color: cs.onSurfaceVariant,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ],
                ),
              );
    final notes = (widget.invoice.notes ?? '').trim();
    final notesCell = notes.isEmpty
        ? null
        : Tooltip(
            message: notes,
            child: Text(
              notes,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.bodySmall.copyWith(
                fontSize: 11.5,
                color: cs.onSurfaceVariant,
              ),
            ),
          );
    final warningTooltip = [
      if (warning) warningText(widget.warningLabel),
      if (monthWarning)
        warningText(widget.monthWarningTooltip ?? widget.monthWarningLabel),
      if ((widget.financialMismatchTooltip ?? '').trim().isNotEmpty)
        widget.financialMismatchTooltip!.trim(),
    ].join('\n');
    return LayoutBuilder(builder: (context, constraints) {
      final iconOnlyStatuses = constraints.maxWidth < 980;
      final compactPaymentIcon = switch (paymentStatus) {
        'paid' => Icons.check_circle_outline_rounded,
        'partial' => Icons.timelapse_rounded,
        'overdue' => Icons.warning_amber_rounded,
        _ => Icons.schedule_rounded,
      };
      return CompactDocumentRow(
        title: numberLabel,
        titleTrailing: !isRecurring &&
                warningTooltip.isEmpty &&
                !widget.invoice.isDuplicate
            ? null
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isRecurring)
                    Tooltip(
                      key: const ValueKey('invoice-recurrence-indicator'),
                      message: isEs
                          ? 'Factura creada desde una recurrencia'
                          : 'Invoice created from a recurrence',
                      child: Icon(Icons.repeat_rounded,
                          size: 16, color: cs.primary),
                    ),
                  if (isRecurring &&
                      (warningTooltip.isNotEmpty || widget.invoice.isDuplicate))
                    const SizedBox(width: 4),
                  if (warningTooltip.isNotEmpty || widget.invoice.isDuplicate)
                    warningTooltip.isEmpty
                        ? Tooltip(
                            message: isEs
                                ? 'Factura duplicada'
                                : 'Duplicate invoice',
                            child: Icon(Icons.content_copy_rounded,
                                size: 15, color: amber),
                          )
                        : Tooltip(
                            message: warningTooltip,
                            child: Icon(Icons.warning_amber_rounded,
                                size: 16, color: warning ? cs.error : amber),
                          ),
                ],
              ),
        metadata: widget.showClient ? widget.client.name : '',
        amount: totalLabel,
        date: date,
        dateWarningTooltip: widget.dateWarningTooltip,
        payment: Tooltip(
          message: paymentStatus.isEmpty
              ? (isEs
                  ? 'No hay información de pago confirmada'
                  : 'No confirmed payment information')
              : paymentLabel,
          child: iconOnlyStatuses
              ? Icon(compactPaymentIcon, size: 17, color: paymentColor)
              : HexoraStatusBadge(
                  label: paymentLabel,
                  color: paymentColor,
                ),
        ),
        taxableBase: _subtotal,
        vat: _taxTotal,
        visibleFinancialColumns: widget.visibleFinancialColumns,
        invoiceColumnOrder: true,
        preferWideClient: true,
        fullColumnsMinWidth: 1360,
        rowMinHeight: 46,
        selected: widget.selected,
        onTap: widget.onTap,
        previewLabel: isEs ? 'Vista previa' : 'Preview',
        quickActionSlots: 0,
        quickActions: const [],
        status: Row(mainAxisSize: MainAxisSize.min, children: [
          Flexible(
            child: Tooltip(
              message: isIssued
                  ? '$documentStatusLabel\n$issuedByTooltip'
                  : documentStatusLabel,
              child: iconOnlyStatuses
                  ? Icon(
                      documentStatus.icon,
                      size: 17,
                      color: documentStatus.color(context),
                    )
                  : HexoraStatusBadge.document(
                      context,
                      status: documentStatus,
                      label: documentStatusLabel,
                    ),
            ),
          ),
          const SizedBox(width: 4),
        ]),
        delivery: delivery(compact: iconOnlyStatuses),
        concept: concept,
        notes: notesCell,
        showDeliveryColumn: true,
        compactSplitLayout: true,
        hideActionsInSplitView: true,
        compactTitle: widget.invoice.invoiceNumber.trim().isEmpty
            ? (isEs ? 'Factura' : 'Invoice')
            : null,
        separatorWidth: 0,
        actions: [
          if (widget.onPreview != null)
            CompactDocumentAction(
              isEs ? 'Vista previa' : 'Preview',
              widget.onPreview,
              icon: Icons.visibility_outlined,
              opensPreviewDrawer: true,
            ),
          if (widget.onEdit != null)
            CompactDocumentAction(
              l.edit,
              widget.onEdit,
              icon: Icons.edit_outlined,
            ),
          CompactDocumentAction(
            (_internalNotes ?? '').trim().isEmpty
                ? (isEs ? 'Añadir nota interna' : 'Add internal note')
                : (isEs ? 'Editar nota interna' : 'Edit internal note'),
            _savingInternalNotes ? null : _editInternalNotes,
            icon: Icons.lock_outline_rounded,
          ),
          CompactDocumentAction(
            isEs ? 'Descargar PDF' : 'Download PDF',
            _downloadingPdf ? null : _downloadPdf,
            icon: Icons.download_rounded,
          ),
          if (widget.onIssue != null)
            CompactDocumentAction(
              l.invoiceIssueCta,
              widget.onIssue,
              primary: true,
              icon: Icons.fact_check_outlined,
            ),
          if (widget.onLinkInvoice != null)
            CompactDocumentAction(
              isEs ? 'Vincular factura' : 'Link invoice',
              widget.onLinkInvoice,
              icon: Icons.link_rounded,
            ),
          if (widget.onInspectRecurrence != null)
            CompactDocumentAction(isEs ? 'Ver recurrencia' : 'Recurrence',
                widget.onInspectRecurrence),
          if (widget.onDelete != null)
            CompactDocumentAction(l.delete, widget.onDelete,
                destructive: true, icon: Icons.delete_outline_rounded),
        ],
        details: null,
        /* details: !_detailsExpanded
          ? null
          : Align(
              alignment: AlignmentDirectional.centerStart,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                      [
                        '${l.invoiceLinesTitle}: $linesCountLabel',
                        if (dateLabel.isNotEmpty) dateLabel,
                        if (isIssued) issuedByTooltip,
                        if (showInvoiceType) invoiceType,
                        if (breakdownTooltip != null) breakdownTooltip,
                        linkTooltip,
                        if (widget.warningLabel != null) widget.warningLabel!,
                        if (widget.monthWarningTooltip != null)
                          widget.monthWarningTooltip!,
                      ].join(' · '),
                      style: t.bodySmall),
                  const SizedBox(height: 8),
                  _InvoiceDeliveryTracking(invoice: widget.invoice),
                ],
              )), */
      );
    });
  }
}

// ignore: unused_element
class _InvoiceDeliveryTracking extends StatelessWidget {
  const _InvoiceDeliveryTracking({required this.invoice});

  final Invoice invoice;

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final isLight = Theme.of(context).brightness == Brightness.light;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final status = normalizedDeliveryStatus(invoice.deliveryStatus);
    final isDelivered = status == 'delivered';
    final isSent = status == 'sent' || isDelivered;
    final isFailed = status == 'failed';
    final sentAtLabel = invoice.sentAt == null
        ? null
        : DateFormat.yMMMd(Localizations.localeOf(context).toString())
            .add_Hm()
            .format(invoice.sentAt!.toLocal());
    final channel = (invoice.deliveryChannel ?? '').trim().isEmpty
        ? null
        : deliveryChannelLabel(invoice.deliveryChannel);
    final sentDetail = [sentAtLabel, channel]
        .whereType<String>()
        .where((value) => value.isNotEmpty)
        .join(' · ');
    final success = isLight ? const Color(0xFF2E7D32) : const Color(0xFF81C784);

    Widget statusItem({
      required IconData icon,
      required String label,
      required Color color,
      String? detail,
    }) {
      return Row(
        children: [
          Icon(icon, size: 16, color: color),
          const SizedBox(width: 6),
          Text(label,
              style: t.caption
                  .copyWith(color: color, fontWeight: FontWeight.w600)),
          if ((detail ?? '').isNotEmpty) ...[
            const SizedBox(width: 6),
            Flexible(
              child: Text(detail!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: t.bodySmall.copyWith(color: cs.onSurfaceVariant)),
            ),
          ],
        ],
      );
    }

    return DecoratedBox(
      decoration: BoxDecoration(
        color: cs.surfaceContainerLow,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(isEs ? 'Seguimiento de entrega' : 'Delivery tracking',
                style: t.caption.copyWith(fontWeight: FontWeight.w600)),
            const SizedBox(height: 6),
            if (isFailed)
              statusItem(
                icon: Icons.send_outlined,
                label: isEs ? 'Error de envío' : 'Delivery failed',
                color: cs.error,
                detail: invoice.deliveryError,
              )
            else if (!isSent)
              statusItem(
                icon: Icons.send_outlined,
                label: isEs ? 'No enviada' : 'Not sent',
                color: cs.onSurfaceVariant,
              )
            else ...[
              statusItem(
                icon: Icons.send_rounded,
                label: isEs ? 'Enviada' : 'Sent',
                color: cs.primary,
                detail: sentDetail,
              ),
              if (isDelivered) ...[
                const SizedBox(height: 6),
                statusItem(
                  icon: Icons.done_all_rounded,
                  label: isEs ? 'Entregada' : 'Delivered',
                  color: success,
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}
