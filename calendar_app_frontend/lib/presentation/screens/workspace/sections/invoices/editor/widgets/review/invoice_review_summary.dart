import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/shared/widgets/documents/hexora_status_badge.dart';
import 'package:intl/intl.dart';

/// Formats an amount with the locale's currency conventions, so Spanish shows
/// `5.709,87 €` and English `€5,709.87` rather than `EUR 5.709,87`.
String formatInvoiceMoney(num value, {required String locale, String? currency}) {
  final code = (currency == null || currency.trim().isEmpty)
      ? 'EUR'
      : currency.trim().toUpperCase();
  return NumberFormat.simpleCurrency(locale: locale, name: code)
      .format(value)
      .trim();
}

/// `2`, `1,5`, `21` — no trailing zeros for whole quantities and rates.
String _formatNumber(num value, String locale) =>
    (NumberFormat.decimalPattern(locale)..maximumFractionDigits = 2)
        .format(value);

/// One billable line as shown in the review summary.
class InvoiceReviewLine {
  const InvoiceReviewLine({
    required this.title,
    this.detail,
    required this.quantity,
    required this.unitPrice,
    required this.taxRate,
    required this.total,
  });

  /// The work concept (concept title), never a secondary description when a
  /// concept exists.
  final String title;

  /// Supporting description or concept items, shown muted under the title.
  final String? detail;
  final num quantity;
  final num unitPrice;
  final num taxRate;
  final num total;
}

/// Everything the review step shows besides the PDF.
class InvoiceReviewData {
  const InvoiceReviewData({
    required this.clientName,
    required this.isDraft,
    required this.invoiceNumber,
    required this.invoiceDate,
    required this.dueDate,
    required this.currency,
    required this.lines,
    required this.grossSubtotal,
    required this.discount,
    required this.taxableBase,
    required this.tax,
    required this.total,
    this.note,
    this.emptyMessage,
  });

  final String clientName;
  final bool isDraft;

  /// Null while a draft has no number yet.
  final String? invoiceNumber;
  final DateTime? invoiceDate;
  final DateTime? dueDate;
  final String currency;
  final List<InvoiceReviewLine> lines;
  final num grossSubtotal;
  final num discount;
  final num taxableBase;
  final num tax;
  final num total;

  /// Why the draft cannot be completed yet, if anything blocks it.
  final String? note;

  /// Shown instead of the line list when there are no billable lines.
  final String? emptyMessage;
}

/// Status badge for the review header and summary.
class InvoiceReviewStatusBadge extends StatelessWidget {
  const InvoiceReviewStatusBadge({super.key, required this.isDraft});

  final bool isDraft;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return HexoraStatusBadge.document(
      context,
      status: isDraft ? HexoraDocumentStatus.draft : HexoraDocumentStatus.issued,
      label: isDraft ? l.invoiceReviewStatusDraft : l.invoiceReviewStatusIssued,
    );
  }
}

/// Invoice summary in three sections: document, items and totals. Only the
/// final total carries strong emphasis.
class InvoiceReviewSummary extends StatelessWidget {
  const InvoiceReviewSummary({
    super.key,
    required this.data,
    this.scrollController,
    this.padding = const EdgeInsets.fromLTRB(4, 4, 8, 16),
    this.showHeader = true,
  });

  final InvoiceReviewData data;
  final ScrollController? scrollController;
  final EdgeInsetsGeometry padding;

  /// The customer and status line. Hidden where a compact header above the
  /// tabs already shows them.
  final bool showHeader;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final text = theme.textTheme;
    final locale = l.localeName;
    String money(num v) =>
        formatInvoiceMoney(v, locale: locale, currency: data.currency);
    const tabular = [FontFeature.tabularFigures()];
    final muted = text.bodySmall?.copyWith(color: cs.onSurfaceVariant);
    final dateFormat = DateFormat.yMMMd(locale);

    Widget sectionTitle(String label, {String? trailing}) => Padding(
          padding: const EdgeInsets.only(top: 18, bottom: 6),
          child: Row(children: [
            Expanded(
              child: Text(
                label.toUpperCase(),
                style: text.labelSmall?.copyWith(
                  color: cs.onSurfaceVariant,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.6,
                ),
              ),
            ),
            if (trailing != null)
              Text(trailing,
                  style: text.labelSmall?.copyWith(color: cs.onSurfaceVariant)),
          ]),
        );

    Widget infoRow(String label, String value, {Key? key}) => Padding(
          key: key,
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: muted),
              const SizedBox(width: 12),
              Expanded(
                child: Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: Text(
                    value,
                    textAlign: TextAlign.end,
                    style: text.bodySmall?.copyWith(fontFeatures: tabular),
                  ),
                ),
              ),
            ],
          ),
        );

    Widget amountRow(String label, num value, {Key? key}) => Padding(
          key: key,
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Row(children: [
            Expanded(child: Text(label, style: muted)),
            Text(
              money(value),
              style: text.bodySmall?.copyWith(fontFeatures: tabular),
            ),
          ]),
        );

    final divider =
        Divider(height: 1, color: cs.outlineVariant.withValues(alpha: 0.45));

    return ListView(
      key: const ValueKey('invoice-review-summary'),
      controller: scrollController,
      padding: padding,
      children: [
        if (showHeader)
          Row(children: [
            Expanded(
              child: Text(
                data.clientName,
                key: const ValueKey('invoice-review-client'),
                style: text.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            const SizedBox(width: 8),
            InvoiceReviewStatusBadge(isDraft: data.isDraft),
          ]),
        sectionTitle(l.invoiceReviewDocumentSection),
        infoRow(
          l.invoiceNumberLabel,
          data.invoiceNumber ?? l.invoiceReviewPendingNumber,
        ),
        if (data.invoiceDate != null)
          infoRow(l.invoiceDateLabel, dateFormat.format(data.invoiceDate!)),
        if (data.dueDate != null)
          infoRow(l.invoiceDueDateLabel, dateFormat.format(data.dueDate!)),
        infoRow(l.currencyLabel, data.currency.toUpperCase()),
        sectionTitle(
          l.invoiceReviewLinesSection,
          trailing: data.lines.isEmpty ? null : '${data.lines.length}',
        ),
        if (data.lines.isEmpty)
          Text(data.emptyMessage ?? '', style: muted)
        else
          for (var i = 0; i < data.lines.length; i++) ...[
            if (i > 0) divider,
            _LineRow(
              key: ValueKey('invoice-review-line-$i'),
              line: data.lines[i],
              money: money,
              quantity: _formatNumber(data.lines[i].quantity, locale),
              taxLabel: l.invoiceReviewLineTax(
                _formatNumber(data.lines[i].taxRate, locale),
              ),
            ),
          ],
        sectionTitle(l.invoiceReviewTotalsSection),
        if (data.discount > 0) ...[
          amountRow(l.invoiceReviewGrossSubtotal, data.grossSubtotal),
          amountRow(l.invoiceReviewDiscount, -data.discount),
        ],
        amountRow(l.invoiceReviewTaxableBase, data.taxableBase,
            key: const ValueKey('invoice-review-base')),
        amountRow(l.invoiceTaxLabel, data.tax,
            key: const ValueKey('invoice-review-tax')),
        const SizedBox(height: 6),
        divider,
        const SizedBox(height: 8),
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                l.invoiceTotalLabel,
                style: text.titleSmall?.copyWith(fontWeight: FontWeight.w600),
              ),
            ),
            Text(
              money(data.total),
              key: const ValueKey('invoice-review-total'),
              style: text.titleLarge?.copyWith(
                fontWeight: FontWeight.w700,
                color: cs.primary,
                fontFeatures: tabular,
              ),
            ),
          ],
        ),
        if (data.note != null && data.note!.isNotEmpty) ...[
          const SizedBox(height: 12),
          Text(data.note!, style: muted),
        ],
      ],
    );
  }
}

class _LineRow extends StatelessWidget {
  const _LineRow({
    super.key,
    required this.line,
    required this.money,
    required this.quantity,
    required this.taxLabel,
  });

  final InvoiceReviewLine line;
  final String Function(num) money;
  final String quantity;
  final String taxLabel;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    const tabular = [FontFeature.tabularFigures()];
    final muted = text.bodySmall?.copyWith(color: cs.onSurfaceVariant);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  line.title,
                  style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                if (line.detail != null && line.detail!.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 1),
                    child: Text(
                      line.detail!,
                      style: muted,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                const SizedBox(height: 2),
                Text(
                  '$quantity × ${money(line.unitPrice)} · $taxLabel',
                  style: muted?.copyWith(fontFeatures: tabular),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Text(
            money(line.total),
            style: text.bodyMedium?.copyWith(fontFeatures: tabular),
          ),
        ],
      ),
    );
  }
}
