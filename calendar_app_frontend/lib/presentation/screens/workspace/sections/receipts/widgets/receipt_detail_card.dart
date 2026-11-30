import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_detail_tabs.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'dart:typed_data';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/billing_profile.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/models/receipt/receipt_line.dart';
import 'package:hexora/presentation/shared/widgets/documents/pdf_inline_preview.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_workspace_chrome.dart';
import 'package:hexora/presentation/shared/widgets/feedback/error_message.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/delivery_status_badge.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';

class ReceiptDetailCard extends StatefulWidget {
  final Receipt receipt;
  final GroupClient client;
  final BillingProfile? billingProfile;

  final VoidCallback onEdit;
  final VoidCallback onPreviewPdf;
  final VoidCallback onDownloadPdf;
  final VoidCallback onIssue;
  final VoidCallback onDeleteDraft;
  final VoidCallback onImportJson;
  final VoidCallback? onMarkSent;
  final VoidCallback? onMarkUnsent;
  final Future<Uint8List?> Function() onLoadInlinePdf;
  final bool previewInteractive;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;
  final VoidCallback? onClose;
  final VoidCallback? onExpand;
  final bool isExpanded;

  final bool fullPage;

  const ReceiptDetailCard({
    super.key,
    this.fullPage = false,
    required this.receipt,
    required this.client,
    required this.billingProfile,
    required this.onEdit,
    required this.onPreviewPdf,
    required this.onDownloadPdf,
    required this.onIssue,
    required this.onDeleteDraft,
    required this.onImportJson,
    this.onMarkSent,
    this.onMarkUnsent,
    required this.onLoadInlinePdf,
    this.previewInteractive = true,
    this.onPrevious,
    this.onNext,
    this.onClose,
    this.onExpand,
    this.isExpanded = false,
  });

  @override
  State<ReceiptDetailCard> createState() => _ReceiptDetailCardState();
}

class _ReceiptDetailCardState extends State<ReceiptDetailCard> {
  bool _loadingPreview = false;
  Uint8List? _previewBytes;
  String? _previewError;

  bool _hasEmailAccess() => canManagePremiumFeatureForGroupId(
        context,
        widget.receipt.groupId,
        PremiumFeature.email,
      );

  @override
  void initState() {
    super.initState();
    if (!widget.fullPage) _loadInlinePreview();
  }

  @override
  void didUpdateWidget(covariant ReceiptDetailCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.receipt.id != widget.receipt.id) {
      _previewBytes = null;
      _previewError = null;
      _loadInlinePreview();
    }
  }

  Future<void> _loadInlinePreview() async {
    final receiptId = widget.receipt.id;
    setState(() {
      _loadingPreview = true;
      _previewError = null;
    });
    try {
      final bytes = await widget.onLoadInlinePdf();
      if (!mounted || widget.receipt.id != receiptId) return;
      setState(() => _previewBytes = bytes);
    } catch (e) {
      if (!mounted || widget.receipt.id != receiptId) return;
      setState(() => _previewError = describeError(context, e).message);
    } finally {
      if (mounted && widget.receipt.id == receiptId) {
        setState(() => _loadingPreview = false);
      }
    }
  }

  void _openDetailsSheet() {
    showModalBottomSheet<void>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: .82,
        minChildSize: .4,
        maxChildSize: .96,
        builder: (_, scrollCtrl) =>
            _buildDetailsContent(scrollCtrl: scrollCtrl),
      ),
    );
  }

  Widget _buildDetailsContent({ScrollController? scrollCtrl}) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final isEs = l.localeName.toLowerCase().startsWith('es');

    final status = (widget.receipt.status ?? 'draft').toLowerCase();
    final isDraft = status.contains('draft') || status.isEmpty;
    final isIssued = status == 'issued';
    final deliveryStatus =
        normalizedDeliveryStatus(widget.receipt.deliveryStatus);

    final totalsTotal = widget.receipt.total ??
        widget.receipt.lines.fold<num>(
          0,
          (s, ln) => s + (ln.total ?? (ln.quantity * ln.unitPrice)),
        );
    final totalsSubtotal = widget.receipt.subtotal ?? totalsTotal;

    return ListView(
      controller: scrollCtrl,
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 40),
      children: [
        if (widget.fullPage)
          OutlinedButton.icon(
            onPressed: widget.onPreviewPdf,
            icon: const Icon(Icons.picture_as_pdf_outlined),
            label: Text(l.invoicePreviewCta),
          ),
        if (widget.fullPage)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 12),
            child: OutlinedButton.icon(
              onPressed: widget.onDownloadPdf,
              icon: const Icon(Icons.download_outlined),
              label: Text('${l.download} PDF'),
            ),
          ),
        // ── Sheet title ────────────────────────────────────────────────
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: cs.primary.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  Icons.receipt_long_outlined,
                  size: 18,
                  color: cs.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isEs ? 'Detalles del recibo' : 'Receipt details',
                      style: t.bodyLarge.copyWith(
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface,
                      ),
                    ),
                    Text(
                      widget.receipt.receiptNumber?.trim().isNotEmpty == true
                          ? widget.receipt.receiptNumber!.trim()
                          : l.receiptDraftNumberPlaceholder,
                      style: t.bodySmall.copyWith(
                        color: cs.onSurfaceVariant,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),

        // ── Actions ────────────────────────────────────────────────────
        if (isDraft)
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(
                onPressed: () {
                  if (!widget.fullPage) Navigator.of(context).pop();
                  widget.onEdit();
                },
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: Text(l.edit),
                style: OutlinedButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
              ),
              FilledButton.icon(
                onPressed: () {
                  if (!widget.fullPage) Navigator.of(context).pop();
                  widget.onIssue();
                },
                icon: const Icon(Icons.check_circle_outline, size: 18),
                label: Text(l.receiptIssueCta),
                style: FilledButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  if (!widget.fullPage) Navigator.of(context).pop();
                  widget.onImportJson();
                },
                icon: const Icon(Icons.data_object_outlined, size: 18),
                label: const Text('Import JSON'),
                style: OutlinedButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
              ),
              OutlinedButton.icon(
                onPressed: () {
                  if (!widget.fullPage) Navigator.of(context).pop();
                  widget.onDeleteDraft();
                },
                icon: Icon(Icons.delete_outline, size: 18, color: cs.error),
                label: Text(l.delete, style: TextStyle(color: cs.error)),
                style: OutlinedButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                  side: BorderSide(color: cs.error.withValues(alpha: 0.4)),
                ),
              ),
            ],
          )
        else if (!widget.fullPage)
          Row(
            children: [
              if (isIssued) ...[
                OutlinedButton.icon(
                  onPressed: () {
                    Navigator.of(context).pop();
                    widget.onEdit();
                  },
                  icon: const Icon(Icons.edit_outlined, size: 18),
                  label: Text(
                      isEs ? 'Editar recibo emitido' : 'Edit issued receipt'),
                  style: OutlinedButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                  ),
                ),
                const SizedBox(width: 8),
              ],
              FilledButton.tonalIcon(
                onPressed: () {
                  if (!widget.fullPage) Navigator.of(context).pop();
                  widget.onDownloadPdf();
                },
                icon: const Icon(Icons.download_outlined, size: 18),
                label: Text(l.download),
                style: FilledButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
              ),
            ],
          ),

        if (isIssued && _hasEmailAccess()) ...[
          const SizedBox(height: 16),
          _SheetSection(
            icon: Icons.send_outlined,
            title: 'Estado de envío',
            child: _ReceiptDeliveryDetails(receipt: widget.receipt),
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerLeft,
            child: deliveryStatus == 'sent'
                ? OutlinedButton.icon(
                    onPressed: widget.onMarkUnsent == null
                        ? null
                        : () {
                            if (!widget.fullPage) Navigator.of(context).pop();
                            widget.onMarkUnsent!();
                          },
                    icon: const Icon(Icons.mark_email_unread_outlined),
                    label: const Text('Marcar como no enviado'),
                  )
                : FilledButton.tonalIcon(
                    onPressed: widget.onMarkSent == null
                        ? null
                        : () {
                            if (!widget.fullPage) Navigator.of(context).pop();
                            widget.onMarkSent!();
                          },
                    icon: const Icon(Icons.mark_email_read_outlined),
                    label: const Text('Marcar como enviado'),
                  ),
          ),
        ],

        // ── Notes ──────────────────────────────────────────────────────
        if ((widget.receipt.notes ?? '').trim().isNotEmpty) ...[
          const SizedBox(height: 16),
          _SheetSection(
            icon: Icons.notes_outlined,
            title: l.invoiceNotesLabel,
            child: Text(
              widget.receipt.notes!.trim(),
              style: t.bodyMedium.copyWith(color: cs.onSurface),
            ),
          ),
        ],

        // ── Lines ──────────────────────────────────────────────────────
        const SizedBox(height: 16),
        _SheetSection(
          icon: Icons.format_list_numbered_outlined,
          title: l.receiptLinesTitle,
          child: _LinesTable(lines: widget.receipt.lines),
        ),

        // ── Totals ─────────────────────────────────────────────────────
        const SizedBox(height: 16),
        _Totals(subtotal: totalsSubtotal, total: totalsTotal),
      ],
    );
  }

  // ── PDF area ────────────────────────────────────────────────────────────────

  Widget _buildPdfArea(ColorScheme cs, AppLocalizations l) {
    if (_loadingPreview) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 28,
              height: 28,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                color: cs.primary,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              l.localeName.startsWith('es')
                  ? 'Generando vista previa…'
                  : 'Generating preview…',
              style: TextStyle(color: cs.onSurfaceVariant, fontSize: 12),
            ),
          ],
        ),
      );
    }

    if (_previewBytes != null) {
      return LayoutBuilder(
        builder: (_, constraints) {
          final h =
              constraints.maxHeight.isFinite ? constraints.maxHeight : 400.0;
          return PdfInlinePreview(
            bytes: _previewBytes!,
            height: h,
            interactive: widget.previewInteractive,
          );
        },
      );
    }

    if ((_previewError ?? '').trim().isNotEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: cs.errorContainer.withValues(alpha: 0.4),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  Icons.picture_as_pdf_outlined,
                  color: cs.error,
                  size: 24,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                l.localeName.startsWith('es')
                    ? 'Error al cargar el PDF'
                    : 'Failed to load PDF',
                style: TextStyle(
                  color: cs.onSurface,
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                _previewError!,
                style: TextStyle(color: cs.error, fontSize: 11),
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: _loadInlinePreview,
                icon: const Icon(Icons.refresh_rounded, size: 16),
                label: Text(l.tryAgain),
                style: OutlinedButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.picture_as_pdf_outlined,
            size: 40,
            color: cs.onSurfaceVariant.withValues(alpha: 0.4),
          ),
          const SizedBox(height: 8),
          Text(
            l.localeName.startsWith('es') ? 'Sin vista previa' : 'No preview',
            style: TextStyle(color: cs.onSurfaceVariant, fontSize: 13),
          ),
        ],
      ),
    );
  }

  // ── Footer bar ──────────────────────────────────────────────────────────────

  Widget _buildFooterBar(
      BuildContext context, ColorScheme cs, AppLocalizations l, bool isEs) {
    return SizedBox(
      height: 48,
      child: Row(
        children: [
          // Details – primary CTA (expands)
          Expanded(
            child: FilledButton.icon(
              onPressed: _openDetailsSheet,
              icon: const Icon(Icons.receipt_long_outlined, size: 16),
              label: Text(isEs ? 'Ver detalles' : 'Details'),
              style: FilledButton.styleFrom(
                backgroundColor: cs.primaryContainer,
                foregroundColor: cs.onPrimaryContainer,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(HexoraDimensions.radius),
                ),
                elevation: 0,
              ),
            ),
          ),
          const SizedBox(width: 6),

          // Download
          _FooterIconBtn(
            icon: Icons.download_outlined,
            tooltip: '${l.download} PDF',
            color: cs.onSurfaceVariant,
            onTap: widget.onDownloadPdf,
          ),
          const SizedBox(width: 2),

          // Full-screen preview
          _FooterIconBtn(
            icon: Icons.open_in_full_rounded,
            tooltip: l.preview,
            color: cs.onSurfaceVariant,
            onTap: widget.onPreviewPdf,
          ),
        ],
      ),
    );
  }

  // ── Build ───────────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    if (widget.fullPage) return _buildDetailsContent();
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final isEs = l.localeName.toLowerCase().startsWith('es');

    final status = (widget.receipt.status ?? 'draft').toLowerCase();
    final issued = status.contains('issue');
    final statusLabel = issued ? l.statusIssued : l.statusDraft;
    final statusColor = issued ? cs.primary : cs.tertiary;
    final statusIcon =
        issued ? Icons.task_alt_outlined : Icons.edit_note_outlined;

    final number = widget.receipt.receiptNumber?.trim().isNotEmpty == true
        ? widget.receipt.receiptNumber!.trim()
        : l.receiptDraftNumberPlaceholder;

    final totalsTotal = widget.receipt.total ??
        widget.receipt.lines.fold<num>(
          0,
          (s, ln) => s + (ln.total ?? (ln.quantity * ln.unitPrice)),
        );

    final fmt = DateFormat.yMMMd(l.localeName);
    final issueLabel = widget.receipt.issueDate == null
        ? null
        : fmt.format(widget.receipt.issueDate!.toLocal());

    final moneyFmt =
        NumberFormat.currency(locale: l.localeName, symbol: 'EUR ');

    return ColoredBox(
      color: Theme.of(context).canvasColor,
      child: LayoutBuilder(
        builder: (context, constraints) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              HexoraDocumentDetailHeader(
                compact: true,
                statusInline: true,
                title: number,
                clientName: widget.client.name,
                statusLabel: statusLabel,
                statusColor: statusColor,
                statusIcon: statusIcon,
                dateLabel: issueLabel ?? '',
                onPrevious: widget.onPrevious,
                onNext: widget.onNext,
                onClose: widget.onClose,
                onExpand: widget.onExpand,
                isExpanded: widget.isExpanded,
                moreActions: PopupMenuButton<String>(
                  tooltip: isEs ? 'Más acciones' : 'More actions',
                  icon: const Icon(Icons.more_horiz_rounded, size: 18),
                  onSelected: (action) {
                    switch (action) {
                      case 'edit':
                        widget.onEdit();
                      case 'issue':
                        widget.onIssue();
                      case 'download':
                        widget.onDownloadPdf();
                      case 'delete':
                        widget.onDeleteDraft();
                    }
                  },
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      value: 'edit',
                      child: Text(
                        issued
                            ? (isEs
                                ? 'Editar recibo emitido'
                                : 'Edit issued receipt')
                            : l.edit,
                      ),
                    ),
                    if (!issued)
                      PopupMenuItem(
                        value: 'issue',
                        child: Text(l.receiptIssueCta),
                      ),
                    PopupMenuItem(
                      value: 'download',
                      child: Text('${l.download} PDF'),
                    ),
                    if (!issued)
                      PopupMenuItem(value: 'delete', child: Text(l.delete)),
                  ],
                ),
              ),
              // ── Header ──────────────────────────────────────────────────
              if (widget.fullPage)
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 6, 12, 0),
                  child: Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: cs.surfaceContainerHighest.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Row(
                      children: [
                        // Status icon box
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color: statusColor.withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(statusIcon, size: 18, color: statusColor),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      number,
                                      style: t.bodyLarge.copyWith(
                                        fontWeight: FontWeight.w900,
                                        color: cs.onSurface,
                                      ),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    moneyFmt.format(totalsTotal),
                                    style: t.bodyLarge.copyWith(
                                      fontWeight: FontWeight.w900,
                                      color: cs.onSurface,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 5),
                              Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                children: [
                                  _HeaderChip(
                                    icon: Icons.person_outline,
                                    label: widget.client.name,
                                  ),
                                  if (issueLabel != null)
                                    _HeaderChip(
                                      icon: Icons.event_outlined,
                                      label: issueLabel,
                                    ),
                                  _HeaderChip(
                                    icon: Icons.format_list_numbered,
                                    label:
                                        '${l.receiptLinesTitle}: ${widget.receipt.lines.length}',
                                  ),
                                  _StatusChip(
                                    issued: issued,
                                    label: statusLabel,
                                  ),
                                  if (issued)
                                    DeliveryStatusBadge(
                                      groupId: widget.receipt.groupId,
                                      status: widget.receipt.deliveryStatus,
                                      channel: widget.receipt.deliveryChannel,
                                      sentAt: widget.receipt.sentAt,
                                      deliveryError:
                                          widget.receipt.deliveryError,
                                    ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

              Expanded(
                child: DocumentDetailTabs(
                  key: ValueKey(widget.receipt.id),
                  dataLabel: isEs ? 'Datos del recibo' : 'Receipt details',
                  linesLabel: isEs ? 'Líneas del recibo' : 'Receipt lines',
                  data: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      DocumentSummaryRow(
                          label: isEs ? 'Total recibo' : 'Receipt total',
                          value: moneyFmt.format(totalsTotal),
                          icon: Icons.receipt_long_outlined),
                      DocumentSummaryRow(
                          label: isEs ? 'Cliente' : 'Customer',
                          value: widget.client.name,
                          icon: Icons.person_outline),
                      DocumentSummaryRow(
                          label: isEs ? 'Fecha del recibo' : 'Receipt date',
                          value: issueLabel ?? '—',
                          icon: Icons.calendar_today_outlined),
                      DocumentSummaryRow(
                          label: isEs ? 'Estado' : 'Status',
                          value: statusLabel),
                      if (_hasEmailAccess())
                        DocumentSummaryRow(
                            label: isEs ? 'Envío' : 'Sending',
                            value: deliveryStatusLabelForLocale(
                                widget.receipt.deliveryStatus,
                                isSpanish: isEs,
                                feminine: true),
                            icon: Icons.mail_outline),
                      if ((widget.receipt.notes ?? '').trim().isNotEmpty)
                        DocumentSummaryRow(
                            label: l.invoiceNotesLabel,
                            value: widget.receipt.notes!,
                            icon: Icons.notes_outlined),
                    ],
                  ),
                  lines: ListView(padding: const EdgeInsets.all(16), children: [
                    for (final line in widget.receipt.lines)
                      DocumentSummaryRow(
                          label:
                              '${line.description}\n${line.quantityWithUnit()} × ${moneyFmt.format(line.unitPrice)}',
                          value: moneyFmt.format(
                              line.total ?? line.quantity * line.unitPrice)),
                    const SizedBox(height: 12),
                    _Totals(
                        subtotal: widget.receipt.subtotal ?? totalsTotal,
                        total: totalsTotal),
                  ]),
                  preview: Column(children: [
                    Expanded(
                        child: Padding(
                            padding: const EdgeInsets.all(12),
                            child: _buildPdfArea(cs, l))),
                    _buildFooterBar(context, cs, l, isEs),
                  ]),
                  history:
                      ListView(padding: const EdgeInsets.all(16), children: [
                    if (widget.receipt.registeredAt != null)
                      DocumentSummaryRow(
                          label: isEs ? 'Registrado' : 'Registered',
                          value: fmt
                              .format(widget.receipt.registeredAt!.toLocal())),
                    if (issued && issueLabel != null)
                      DocumentSummaryRow(
                          label: isEs ? 'Emitido' : 'Issued',
                          value: issueLabel),
                    if (_hasEmailAccess())
                      _ReceiptDeliveryDetails(receipt: widget.receipt),
                    if (widget.receipt.registeredAt == null && !issued)
                      Text(isEs
                          ? 'No hay actividad registrada.'
                          : 'No recorded activity.'),
                  ]),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

// ── Footer icon button ─────────────────────────────────────────────────────────

class _ReceiptDeliveryDetails extends StatelessWidget {
  const _ReceiptDeliveryDetails({required this.receipt});

  final Receipt receipt;

  @override
  Widget build(BuildContext context) {
    final locale = Localizations.localeOf(context).toString();
    final sentAtLabel = receipt.sentAt == null
        ? '-'
        : DateFormat.yMMMd(locale).add_Hm().format(receipt.sentAt!.toLocal());
    final sender = (receipt.sentBy ?? '').trim();
    final error = (receipt.deliveryError ?? '').trim();
    final normalized = normalizedDeliveryStatus(receipt.deliveryStatus);

    Widget row(String label, String value, {Color? valueColor}) => Padding(
          padding: const EdgeInsets.only(bottom: 7),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 110,
                child: Text(
                  label,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                ),
              ),
              Expanded(
                child: Text(
                  value,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: valueColor,
                      ),
                ),
              ),
            ],
          ),
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DeliveryStatusBadge(
          groupId: receipt.groupId,
          status: receipt.deliveryStatus,
          channel: receipt.deliveryChannel,
          sentAt: receipt.sentAt,
          deliveryError: receipt.deliveryError,
        ),
        const SizedBox(height: 12),
        row('Estado', deliveryStatusLabel(receipt.deliveryStatus)),
        row('Canal', deliveryChannelLabel(receipt.deliveryChannel)),
        row('Fecha de envío', sentAtLabel),
        if (sender.isNotEmpty) row('Enviado por', sender),
        if (normalized == 'failed' && error.isNotEmpty)
          row(
            'Error',
            error,
            valueColor: Theme.of(context).colorScheme.error,
          ),
      ],
    );
  }
}

class _FooterIconBtn extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String tooltip;
  final VoidCallback? onTap;

  const _FooterIconBtn({
    required this.icon,
    required this.color,
    required this.tooltip,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: IconButton(
        onPressed: onTap,
        icon: Icon(icon, size: 18),
        color: onTap == null ? color.withValues(alpha: 0.4) : color,
        padding: EdgeInsets.zero,
        constraints: const BoxConstraints.tightFor(width: 40, height: 40),
      ),
    );
  }
}

// ── Sheet section wrapper ──────────────────────────────────────────────────────

class _SheetSection extends StatelessWidget {
  final IconData icon;
  final String title;
  final Widget child;

  const _SheetSection({
    required this.icon,
    required this.title,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            child: Row(
              children: [
                Icon(icon, size: 14, color: cs.onSurfaceVariant),
                const SizedBox(width: 8),
                Expanded(
                    child: Text(
                  title,
                  style: AppTypography.of(context).bodySmall.copyWith(
                        fontWeight: FontWeight.w700,
                        color: cs.onSurfaceVariant,
                      ),
                )),
              ],
            ),
          ),
          Divider(height: 1, color: cs.outlineVariant.withValues(alpha: 0.3)),
          Padding(padding: const EdgeInsets.all(12), child: child),
        ],
      ),
    );
  }
}

// ── Header chip ────────────────────────────────────────────────────────────────

class _HeaderChip extends StatelessWidget {
  final IconData icon;
  final String label;

  const _HeaderChip({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest.withValues(alpha: 0.28),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.30)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: cs.onSurfaceVariant),
          const SizedBox(width: 5),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 200),
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.bodySmall.copyWith(
                fontSize: 11,
                color: cs.onSurfaceVariant,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Status chip ────────────────────────────────────────────────────────────────

class _StatusChip extends StatelessWidget {
  final bool issued;
  final String label;
  const _StatusChip({required this.issued, required this.label});

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);

    final bg = issued
        ? cs.secondaryContainer
        : cs.surfaceContainerHighest.withValues(alpha: 0.4);
    final fg = issued ? cs.onSecondaryContainer : cs.onSurfaceVariant;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: cs.outlineVariant.withValues(alpha: issued ? 0.2 : 0.25),
        ),
      ),
      child: Text(
        label,
        style: t.bodySmall.copyWith(
          fontSize: 11,
          color: fg,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

// ── Lines table ────────────────────────────────────────────────────────────────

class _LinesTable extends StatelessWidget {
  final List<ReceiptLine> lines;
  const _LinesTable({required this.lines});

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final l = AppLocalizations.of(context)!;

    final headerStyle = t.bodySmall.copyWith(
      color: cs.onSurfaceVariant,
      fontWeight: FontWeight.w800,
    );

    if (lines.isEmpty) {
      return Align(
        alignment: Alignment.centerLeft,
        child: Text(
          l.receiptNoLinesYet,
          style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
        ),
      );
    }

    if (MediaQuery.sizeOf(context).width < 760) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        for (final line in lines)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(line.description.trim().isEmpty ? '—' : line.description),
              const SizedBox(height: 4),
              Text(
                  '${line.quantityWithUnit()} × ${line.unitPrice.toStringAsFixed(2)}'),
              Text(
                  '${l.receiptLineTotalLabel}: ${(line.total ?? line.quantity * line.unitPrice).toStringAsFixed(2)}',
                  style: const TextStyle(fontWeight: FontWeight.w700)),
            ]),
          ),
      ]);
    }
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest.withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            children: [
              Expanded(
                  flex: 3, child: Text(l.lineDescription, style: headerStyle)),
              Expanded(
                  child: Text(l.lineQuantity,
                      style: headerStyle, textAlign: TextAlign.right)),
              Expanded(
                  child: Text(l.lineUnitPrice,
                      style: headerStyle, textAlign: TextAlign.right)),
              Expanded(
                  child: Text(l.receiptLineTotalLabel,
                      style: headerStyle, textAlign: TextAlign.right)),
            ],
          ),
        ),
        const SizedBox(height: 10),
        ...lines.map((line) {
          final desc = line.description.trim();
          final qty = line.quantity;
          final unit = line.unitPrice;
          final total = line.total ?? (qty * unit);
          return Container(
            margin: const EdgeInsets.only(bottom: 6),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
            decoration: BoxDecoration(
              color: cs.surface,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: cs.outlineVariant.withValues(alpha: 0.2),
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  flex: 3,
                  child: Text(
                    desc.isEmpty ? '—' : desc,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: t.bodySmall.copyWith(
                      fontWeight: FontWeight.w800,
                      color: cs.onSurface,
                    ),
                  ),
                ),
                Expanded(
                  child: Text(
                    line.quantityWithUnit(),
                    style: t.bodySmall.copyWith(
                      color: cs.onSurfaceVariant,
                      fontWeight: FontWeight.w600,
                    ),
                    textAlign: TextAlign.right,
                  ),
                ),
                Expanded(
                  child: Text(
                    NumberFormat.compactCurrency(name: '').format(unit),
                    style: t.bodySmall.copyWith(
                      color: cs.onSurfaceVariant,
                      fontWeight: FontWeight.w600,
                    ),
                    textAlign: TextAlign.right,
                  ),
                ),
                Expanded(
                  child: Text(
                    NumberFormat.compactCurrency(name: '').format(total),
                    style: t.bodySmall.copyWith(
                      color: cs.onSurface,
                      fontWeight: FontWeight.w800,
                    ),
                    textAlign: TextAlign.right,
                  ),
                ),
              ],
            ),
          );
        }),
      ],
    );
  }
}

// ── Totals ─────────────────────────────────────────────────────────────────────

class _Totals extends StatelessWidget {
  final num subtotal;
  final num total;
  const _Totals({required this.subtotal, required this.total});

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final l = AppLocalizations.of(context)!;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.25)),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  l.receiptSubtotalLabel,
                  style: t.bodySmall.copyWith(
                    color: cs.onSurfaceVariant,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text(
                NumberFormat.simpleCurrency(name: '').format(subtotal),
                style: t.bodySmall.copyWith(
                  color: cs.onSurface,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  l.receiptTotalLabel,
                  style: t.bodyMedium.copyWith(
                    color: cs.onSurface,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Text(
                NumberFormat.simpleCurrency(name: '').format(total),
                style: t.titleLarge.copyWith(fontWeight: FontWeight.w900),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
