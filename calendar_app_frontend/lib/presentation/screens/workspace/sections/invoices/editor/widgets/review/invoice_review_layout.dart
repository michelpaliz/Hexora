import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/shared/widgets/hexora_segmented_control.dart';

import 'invoice_review_summary.dart';

/// Content width (the space left by the workspace navigation and the wizard
/// steps, not the browser width) from which the review step changes layout.
const double kInvoiceReviewWideWidth = 1200;
const double kInvoiceReviewSplitWidth = 900;
const double kInvoiceReviewMobileWidth = 600;

/// Summary width bounds in the side-by-side layout.
const double kInvoiceReviewSummaryMinWidth = 240;
const double kInvoiceReviewSummaryMaxWidth = 440;

enum InvoiceReviewMode {
  /// Summary beside the PDF (collapsible, resizable).
  split,

  /// "Vista PDF" and "Resumen" tabs.
  tabs,

  /// Tabs under a compact header with the customer, status and total.
  mobile,
}

InvoiceReviewMode invoiceReviewModeFor(double width) {
  if (width >= kInvoiceReviewSplitWidth) return InvoiceReviewMode.split;
  if (width >= kInvoiceReviewMobileWidth) return InvoiceReviewMode.tabs;
  return InvoiceReviewMode.mobile;
}

/// Default summary share of the content width: about 30% on large screens
/// and less on laptops, where the PDF needs the room.
double invoiceReviewDefaultSummaryWidth(double width) =>
    (width * (width >= kInvoiceReviewWideWidth ? 0.30 : 0.27))
        .clamp(kInvoiceReviewSummaryMinWidth, kInvoiceReviewSummaryMaxWidth)
        .toDouble();

/// What the PDF panel needs from the layout: an optional toolbar control
/// (restore the hidden summary) and the maximize state.
class InvoiceReviewPreviewChrome {
  const InvoiceReviewPreviewChrome({
    this.leading,
    required this.maximized,
    required this.onToggleMaximized,
  });

  final Widget? leading;
  final bool maximized;
  final VoidCallback onToggleMaximized;
}

enum _ReviewTab { pdf, summary }

/// Final invoice review: the PDF gets most of the space and the summary
/// adapts to the available content width instead of shrinking with it.
///
/// * 900 px and wider: summary beside the PDF (about 30/70 from 1200 px),
///   resizable with a divider and fully collapsible.
/// * 600–900 px: "Vista PDF" / "Resumen" tabs, PDF first.
/// * Below 600 px: the same tabs under a compact customer, status and total
///   header.
///
/// The maximize action gives the PDF the whole step area. Hidden panels keep
/// their state (summary scroll position, PDF page and zoom) and reserve no
/// width.
class InvoiceReviewLayout extends StatefulWidget {
  const InvoiceReviewLayout({
    super.key,
    required this.data,
    required this.previewBuilder,
    this.active = true,
  });

  final InvoiceReviewData data;
  final Widget Function(BuildContext context, InvoiceReviewPreviewChrome chrome)
      previewBuilder;

  /// Whether the review step is the visible wizard step. Entering it again
  /// selects the PDF tab.
  final bool active;

  @override
  State<InvoiceReviewLayout> createState() => _InvoiceReviewLayoutState();
}

class _InvoiceReviewLayoutState extends State<InvoiceReviewLayout> {
  final ScrollController _summaryScroll = ScrollController();
  final GlobalKey _previewKey = GlobalKey();
  bool _summaryVisible = true;
  bool _maximized = false;
  double? _summaryWidth;
  _ReviewTab _tab = _ReviewTab.pdf;

  @override
  void didUpdateWidget(covariant InvoiceReviewLayout oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _tab = _ReviewTab.pdf;
  }

  @override
  void dispose() {
    _summaryScroll.dispose();
    super.dispose();
  }

  void _toggleMaximized() => setState(() => _maximized = !_maximized);

  void _setSummaryVisible(bool visible) =>
      setState(() => _summaryVisible = visible);

  /// The PDF keeps one element across layout changes, so its page, zoom and
  /// loaded document survive switching modes, tabs and maximizing.
  Widget _preview(BuildContext context, {Widget? leading}) => KeyedSubtree(
        key: _previewKey,
        child: widget.previewBuilder(
          context,
          InvoiceReviewPreviewChrome(
            leading: _maximized ? null : leading,
            maximized: _maximized,
            onToggleMaximized: _toggleMaximized,
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (context, constraints) {
      final mode = invoiceReviewModeFor(constraints.maxWidth);
      return switch (mode) {
        InvoiceReviewMode.split => _buildSplit(context, constraints.maxWidth),
        InvoiceReviewMode.tabs => _buildTabs(context, mobile: false),
        InvoiceReviewMode.mobile => _buildTabs(context, mobile: true),
      };
    });
  }

  Widget _buildSplit(BuildContext context, double width) {
    final l = AppLocalizations.of(context)!;
    final showSummary = _summaryVisible && !_maximized;
    // Leave the PDF at least 55% of the width whatever the stored width.
    final maxSummary = (width * 0.45)
        .clamp(kInvoiceReviewSummaryMinWidth, kInvoiceReviewSummaryMaxWidth)
        .toDouble();
    final summaryWidth = (_summaryWidth ?? invoiceReviewDefaultSummaryWidth(width))
        .clamp(kInvoiceReviewSummaryMinWidth, maxSummary)
        .toDouble();

    return Row(
      key: const ValueKey('invoice-review-split'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showSummary) ...[
          SizedBox(
            key: const ValueKey('invoice-review-summary-panel'),
            width: summaryWidth,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  height: 40,
                  child: Row(children: [
                    Expanded(
                      child: Text(
                        l.invoiceReviewTitle,
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(fontWeight: FontWeight.w600),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    IconButton(
                      key: const ValueKey('invoice-review-hide-summary'),
                      tooltip: l.invoiceReviewHideSummary,
                      visualDensity: VisualDensity.compact,
                      iconSize: 18,
                      onPressed: () => _setSummaryVisible(false),
                      icon: const Icon(Icons.keyboard_double_arrow_left_rounded),
                    ),
                  ]),
                ),
                Expanded(
                  child: InvoiceReviewSummary(
                    data: widget.data,
                    scrollController: _summaryScroll,
                  ),
                ),
              ],
            ),
          ),
          _ResizeHandle(
            tooltip: l.invoiceReviewResizeSummary,
            onDrag: (dx) => setState(() {
              _summaryWidth = (summaryWidth + dx)
                  .clamp(kInvoiceReviewSummaryMinWidth, maxSummary)
                  .toDouble();
            }),
            onReset: () => setState(() => _summaryWidth = null),
          ),
        ],
        Expanded(
          child: _preview(
            context,
            leading: _summaryVisible
                ? null
                : IconButton(
                    key: const ValueKey('invoice-review-show-summary'),
                    tooltip: l.invoiceReviewShowSummary,
                    visualDensity: VisualDensity.compact,
                    iconSize: 18,
                    onPressed: () => _setSummaryVisible(true),
                    icon: const Icon(Icons.vertical_split_outlined),
                  ),
          ),
        ),
      ],
    );
  }

  Widget _buildTabs(BuildContext context, {required bool mobile}) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final data = widget.data;

    final tabs = HexoraSegmentedControl<_ReviewTab>(
      key: const ValueKey('invoice-review-tabs'),
      expandSegments: mobile,
      selected: _tab,
      onChanged: (tab) => setState(() => _tab = tab),
      segments: [
        HexoraSegment(
          key: const ValueKey('invoice-review-tab-pdf'),
          value: _ReviewTab.pdf,
          label: l.invoiceReviewPdfTab,
          icon: Icons.picture_as_pdf_outlined,
        ),
        HexoraSegment(
          key: const ValueKey('invoice-review-tab-summary'),
          value: _ReviewTab.summary,
          label: l.invoiceReviewSummaryTab(data.lines.length),
          icon: Icons.receipt_long_outlined,
        ),
      ],
    );

    final total = Text(
      formatInvoiceMoney(data.total,
          locale: l.localeName, currency: data.currency),
      key: const ValueKey('invoice-review-header-total'),
      style: theme.textTheme.titleMedium?.copyWith(
        fontWeight: FontWeight.w700,
        color: cs.primary,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
    );

    final header = mobile
        ? Padding(
            key: const ValueKey('invoice-review-mobile-header'),
            padding: const EdgeInsets.only(bottom: 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(children: [
                  Expanded(
                    child: Text(
                      data.clientName,
                      style: theme.textTheme.titleSmall
                          ?.copyWith(fontWeight: FontWeight.w600),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(width: 8),
                  InvoiceReviewStatusBadge(isDraft: data.isDraft),
                  const SizedBox(width: 12),
                  total,
                ]),
                const SizedBox(height: 8),
                tabs,
              ],
            ),
          )
        : Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(children: [
              tabs,
              const SizedBox(width: 12),
              const Spacer(),
              total,
            ]),
          );

    return Column(
      key: ValueKey(mobile ? 'invoice-review-mobile' : 'invoice-review-tabs-layout'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!_maximized) header,
        Expanded(
          // Both panels stay mounted so switching tabs keeps the PDF page,
          // zoom and the summary scroll position.
          child: IndexedStack(
            index: _maximized || _tab == _ReviewTab.pdf ? 0 : 1,
            sizing: StackFit.expand,
            children: [
              _preview(context),
              InvoiceReviewSummary(
                data: data,
                scrollController: _summaryScroll,
                showHeader: !mobile,
                padding: const EdgeInsets.fromLTRB(4, 0, 4, 16),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ResizeHandle extends StatefulWidget {
  const _ResizeHandle({
    required this.tooltip,
    required this.onDrag,
    required this.onReset,
  });

  final String tooltip;
  final ValueChanged<double> onDrag;
  final VoidCallback onReset;

  @override
  State<_ResizeHandle> createState() => _ResizeHandleState();
}

class _ResizeHandleState extends State<_ResizeHandle> {
  bool _hover = false;
  bool _active = false;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final highlight = _hover || _active;
    return Tooltip(
      message: widget.tooltip,
      waitDuration: const Duration(milliseconds: 600),
      child: MouseRegion(
        cursor: SystemMouseCursors.resizeColumn,
        onEnter: (_) => setState(() => _hover = true),
        onExit: (_) => setState(() => _hover = false),
        child: GestureDetector(
          key: const ValueKey('invoice-review-resize'),
          behavior: HitTestBehavior.opaque,
          dragStartBehavior: DragStartBehavior.down,
          onDoubleTap: widget.onReset,
          onHorizontalDragStart: (_) => setState(() => _active = true),
          onHorizontalDragUpdate: (d) => widget.onDrag(d.delta.dx),
          onHorizontalDragEnd: (_) => setState(() => _active = false),
          onHorizontalDragCancel: () => setState(() => _active = false),
          child: SizedBox(
            width: 16,
            child: Center(
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 120),
                width: highlight ? 3 : 1,
                margin: const EdgeInsets.symmetric(vertical: 8),
                decoration: BoxDecoration(
                  color: highlight
                      ? cs.primary.withValues(alpha: 0.7)
                      : cs.outlineVariant.withValues(alpha: 0.35),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
