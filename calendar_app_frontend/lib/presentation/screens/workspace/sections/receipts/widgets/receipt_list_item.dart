import 'package:hexora/presentation/shared/widgets/documents/compact_document_row.dart';
import 'package:hexora/presentation/shared/widgets/documents/hexora_status_badge.dart';
import 'package:hexora/presentation/shared/widgets/documents/mobile_document_card.dart';
import 'package:hexora/presentation/shared/widgets/financial/hexora_financial_table.dart';
import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/delivery_status_badge.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';

class ReceiptListItem extends StatefulWidget {
  final Receipt receipt;
  final GroupClient client;
  final VoidCallback? onTap;
  final Future<void> Function()? onPreview;
  final VoidCallback? onEdit;
  final VoidCallback? onIssue;
  final VoidCallback? onDelete;
  final VoidCallback? onDownload;
  final VoidCallback? onMarkSent;
  final VoidCallback? onMarkUnsent;
  final bool selected;
  final Set<HexoraFinancialColumn> visibleFinancialColumns;

  const ReceiptListItem({
    super.key,
    required this.receipt,
    required this.client,
    this.selected = false,
    this.visibleFinancialColumns = const {
      HexoraFinancialColumn.date,
      HexoraFinancialColumn.taxableBase,
      HexoraFinancialColumn.total,
    },
    this.onTap,
    this.onPreview,
    this.onEdit,
    this.onIssue,
    this.onDelete,
    this.onDownload,
    this.onMarkSent,
    this.onMarkUnsent,
  });

  @override
  State<ReceiptListItem> createState() => _ReceiptListItemState();
}

class _ReceiptListItemState extends State<ReceiptListItem> {
  bool _previewing = false;
  bool _detailsExpanded = false;

  bool _hasEmailAccess() => canManagePremiumFeatureForGroupId(
        context,
        widget.receipt.groupId,
        PremiumFeature.email,
      );

  Future<void> _runPreview() async {
    final onPreview = widget.onPreview;
    if (onPreview == null || _previewing) return;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    setState(() => _previewing = true);
    final notice = ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        duration: const Duration(minutes: 1),
        content: Row(
          children: [
            const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: Colors.white,
              ),
            ),
            const SizedBox(width: 12),
            Text(
              isEs
                  ? 'Preparando vista previa del PDF...'
                  : 'Preparing PDF preview...',
            ),
          ],
        ),
      ),
    );
    try {
      await onPreview();
    } finally {
      notice.close();
      if (mounted) setState(() => _previewing = false);
    }
  }

  void _showMobileActions(
    BuildContext context,
    AppLocalizations l,
    ColorScheme cs,
    AppTypography t,
    String number,
    String dateLabel,
    String totalLabel,
    bool issued,
    IconData iconData,
    Color iconColor,
    Color iconBg,
  ) {
    final deliveryStatus = normalizedDeliveryStatus(
      widget.receipt.deliveryStatus,
    );
    final emailPremium = _hasEmailAccess();
    showModalBottomSheet<void>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      useRootNavigator: true,
      backgroundColor: cs.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetCtx) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Handle
              Container(
                margin: const EdgeInsets.only(top: 10, bottom: 6),
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: cs.outlineVariant.withValues(alpha: 0.5),
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
              // Receipt header
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: iconBg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(iconData, color: iconColor, size: 18),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.client.name,
                            style: t.bodyMedium.copyWith(
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          Text(
                            '$number · $dateLabel',
                            style: t.bodySmall.copyWith(
                              color: cs.onSurfaceVariant,
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      totalLabel,
                      style: t.bodyMedium.copyWith(
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface,
                      ),
                    ),
                  ],
                ),
              ),
              Divider(
                  height: 1, color: cs.outlineVariant.withValues(alpha: 0.35)),
              if (widget.onPreview != null)
                ListTile(
                  enabled: !_previewing,
                  leading: _previewing
                      ? SizedBox(
                          width: 22,
                          height: 22,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: cs.primary,
                          ),
                        )
                      : Icon(Icons.preview_outlined, color: cs.primary),
                  title: Text(
                    _previewing
                        ? (l.localeName.toLowerCase().startsWith('es')
                            ? 'Preparando vista previa...'
                            : 'Preparing preview...')
                        : l.preview,
                  ),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    _runPreview();
                  },
                ),
              if (widget.onEdit != null)
                ListTile(
                  leading: Icon(Icons.edit_outlined, color: cs.primary),
                  title: Text(l.edit),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onEdit!();
                  },
                ),
              if (widget.onDownload != null)
                ListTile(
                  leading:
                      Icon(Icons.download_outlined, color: cs.onSurfaceVariant),
                  title: Text(l.download),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onDownload!();
                  },
                ),
              if (issued &&
                  emailPremium &&
                  deliveryStatus != 'sent' &&
                  widget.onMarkSent != null)
                ListTile(
                  leading:
                      Icon(Icons.mark_email_read_outlined, color: cs.primary),
                  title: const Text('Marcar como enviado'),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onMarkSent!();
                  },
                ),
              if (issued &&
                  emailPremium &&
                  deliveryStatus == 'sent' &&
                  widget.onMarkUnsent != null)
                ListTile(
                  leading: Icon(Icons.mark_email_unread_outlined,
                      color: cs.onSurfaceVariant),
                  title: const Text('Marcar como no enviado'),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onMarkUnsent!();
                  },
                ),
              if (widget.onIssue != null)
                ListTile(
                  leading: Icon(Icons.publish_outlined, color: cs.tertiary),
                  title: Text(
                    l.receiptIssueCta,
                    style: TextStyle(color: cs.tertiary),
                  ),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onIssue!();
                  },
                ),
              if (widget.onDelete != null) ...[
                Divider(
                    height: 1,
                    color: cs.outlineVariant.withValues(alpha: 0.25)),
                ListTile(
                  leading: Icon(Icons.delete_outline, color: cs.error),
                  title: Text(l.delete, style: TextStyle(color: cs.error)),
                  onTap: () {
                    Navigator.of(sheetCtx).pop();
                    widget.onDelete!();
                  },
                ),
              ],
              const SizedBox(height: 8),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final l = AppLocalizations.of(context)!;

    // Same date the list groups, filters and sorts by: the issue date, with
    // the registration date only as a fallback for drafts.
    final date = widget.receipt.issueDate ?? widget.receipt.registeredAt;
    final dateLabel = date != null
        ? DateFormat.yMMMd(l.localeName).add_Hm().format(date.toLocal())
        : l.receiptDateUnknown;
    final shortDateLabel = date != null
        ? DateFormat.yMMMd(l.localeName).format(date.toLocal())
        : l.receiptDateUnknown;

    final total = widget.receipt.total ??
        widget.receipt.lines.fold<num>(
          0,
          (sum, line) =>
              sum + ((line.total ?? (line.quantity * line.unitPrice))),
        );
    final money = NumberFormat.currency(locale: l.localeName, symbol: '€');
    final totalLabel = money.format(total);
    final isEs = l.localeName.toLowerCase().startsWith('es');

    final number = (widget.receipt.receiptNumber?.trim().isNotEmpty == true)
        ? widget.receipt.receiptNumber!.trim()
        : l.receiptDraftNumberPlaceholder;

    final status = (widget.receipt.status ?? 'draft').toLowerCase();
    final issued = status.contains('issue');
    final deliveryStatus = normalizedDeliveryStatus(
      widget.receipt.deliveryStatus,
    );
    // Receipts are masculine in Spanish ("Emitido"), unlike invoices.
    final statusLabel = issued
        ? (isEs ? 'Emitido' : l.statusIssued)
        : (isEs ? 'Borrador' : l.statusDraft);
    final emailPremium = _hasEmailAccess();
    final canMarkSent = issued && emailPremium && deliveryStatus != 'sent';
    final canMarkUnsent = issued && emailPremium && deliveryStatus == 'sent';

    final iconBg = issued
        ? cs.primary.withValues(alpha: 0.10)
        : cs.tertiary.withValues(alpha: 0.10);
    final iconColor = issued ? cs.primary : cs.tertiary;
    final iconData =
        issued ? Icons.task_alt_outlined : Icons.description_outlined;

    if (MediaQuery.sizeOf(context).width < 650) {
      return MobileDocumentCard(
        title: widget.client.name,
        amount: totalLabel,
        metadata: '$number · $shortDateLabel',
        isDraft: !issued,
        statusLabel: statusLabel,
        onTap: widget.onTap,
        badges: [
          DeliveryStatusBadge(
            groupId: widget.receipt.groupId,
            status: widget.receipt.deliveryStatus,
            channel: widget.receipt.deliveryChannel,
            sentAt: widget.receipt.sentAt,
            deliveryError: widget.receipt.deliveryError,
          ),
        ],
        trailing: IconButton(
            icon: const Icon(Icons.more_vert),
            tooltip: Localizations.localeOf(context).languageCode == 'es'
                ? 'Acciones'
                : 'Actions',
            onPressed: () => _showMobileActions(context, l, cs, t, number,
                dateLabel, totalLabel, issued, iconData, iconColor, iconBg)),
      );
    }

    final concepts = widget.receipt.lines
        .map((line) => line.description.trim())
        .where((text) => text.isNotEmpty)
        .toList(growable: false);
    final concept = concepts.isEmpty
        ? null
        : Tooltip(
            message: concepts.join('\n'),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    concepts.first,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: t.bodySmall.copyWith(
                      fontSize: 11.5,
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ),
                if (concepts.length > 1) ...[
                  const SizedBox(width: 4),
                  Text(
                    '+${concepts.length - 1}',
                    style: t.caption.copyWith(
                      color: cs.onSurfaceVariant,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ],
            ),
          );
    final notes = (widget.receipt.notes ?? '').trim();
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
    final documentStatus =
        issued ? HexoraDocumentStatus.issued : HexoraDocumentStatus.draft;

    return LayoutBuilder(builder: (context, constraints) {
      // Same rule as the invoice table: narrow rows show status icons with
      // tooltips so the badges never spill into neighbouring columns.
      final iconOnlyStatuses = constraints.maxWidth < 980;
      return CompactDocumentRow(
        title: number,
        metadata: widget.client.name,
        amount: totalLabel,
        date: date,
        taxableBase: widget.receipt.subtotal,
        visibleFinancialColumns: widget.visibleFinancialColumns,
        icon: Icons.receipt_long_outlined,
        selected: widget.selected,
        onTap: widget.onTap,
        previewLabel: l.preview,
        quickActionSlots: 0,
        quickActions: const [],
        status: Tooltip(
          message: statusLabel,
          child: iconOnlyStatuses
              ? Icon(
                  documentStatus.icon,
                  key: const ValueKey('receipt-status-icon'),
                  size: 17,
                  color: documentStatus.color(context),
                )
              : HexoraStatusBadge.document(
                  context,
                  status: documentStatus,
                  label: statusLabel,
                ),
        ),
        showDeliveryColumn: true,
        delivery: DeliveryStatusBadge(
          groupId: widget.receipt.groupId,
          status: widget.receipt.deliveryStatus,
          channel: widget.receipt.deliveryChannel,
          sentAt: widget.receipt.sentAt,
          deliveryError: widget.receipt.deliveryError,
          compact: iconOnlyStatuses,
        ),
        concept: concept,
        notes: notesCell,
        invoiceColumnOrder: true,
        preferWideClient: true,
        fullColumnsMinWidth: 1360,
        rowMinHeight: 46,
        compactSplitLayout: true,
        hideActionsInSplitView: true,
        separatorWidth: 0,
        details: !_detailsExpanded
            ? null
            : Align(
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                    '$number · $dateLabel · ${l.invoiceLinesTitle}: ${widget.receipt.lines.length}',
                    style: t.bodySmall)),
        actions: [
          if (widget.onPreview != null)
            CompactDocumentAction(l.preview, _runPreview,
                icon: Icons.visibility_outlined, opensPreviewDrawer: true),
          if (widget.onEdit != null)
            CompactDocumentAction(l.edit, widget.onEdit,
                icon: Icons.edit_outlined),
          if (widget.onDownload != null)
            CompactDocumentAction(l.download, widget.onDownload,
                icon: Icons.download_rounded),
          CompactDocumentAction(
              _detailsExpanded
                  ? l.clientDetailsCollapseTooltip
                  : l.clientDetailsExpandTooltip,
              () => setState(() => _detailsExpanded = !_detailsExpanded),
              icon: _detailsExpanded
                  ? Icons.unfold_less_rounded
                  : Icons.unfold_more_rounded),
          if (canMarkSent && widget.onMarkSent != null)
            CompactDocumentAction('Marcar como enviado', widget.onMarkSent,
                icon: Icons.mark_email_read_outlined),
          if (canMarkUnsent && widget.onMarkUnsent != null)
            CompactDocumentAction('Marcar como no enviado', widget.onMarkUnsent,
                icon: Icons.mark_email_unread_outlined),
          if (widget.onIssue != null)
            CompactDocumentAction(l.receiptIssueCta, widget.onIssue,
                primary: true, icon: Icons.fact_check_outlined),
          if (widget.onDelete != null)
            CompactDocumentAction(l.delete, widget.onDelete, destructive: true),
        ],
      );
    });
  }
}
