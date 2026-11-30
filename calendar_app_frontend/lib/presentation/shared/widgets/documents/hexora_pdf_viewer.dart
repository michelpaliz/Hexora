import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:pdfrx/pdfrx.dart';

/// How the document is scaled inside the viewer.
enum HexoraPdfFit { width, page, manual }

/// Toolbar width below which secondary actions move into an overflow menu.
const double kHexoraPdfToolbarCompactWidth = 600;

/// In-app PDF viewer with a compact Hexora toolbar.
///
/// The document is rendered by pdfrx on every platform, so page, zoom and
/// fit state are known and the toolbar follows the design system instead of
/// a browser's native PDF chrome. The document fits the panel width by
/// default and refits whenever the panel is resized (window, sidebars,
/// collapsible panels, orientation) until the user zooms manually; the fit
/// buttons return to automatic fitting. The bytes are never regenerated.
class HexoraPdfViewer extends StatefulWidget {
  const HexoraPdfViewer({
    super.key,
    required this.bytes,
    this.leading,
    this.onRefresh,
    this.onDownload,
    this.onPrint,
    this.maximized = false,
    this.onToggleMaximized,
    this.backgroundColor,
  });

  final Uint8List bytes;

  /// Optional control placed at the start of the toolbar (for example a
  /// button that shows or hides an adjacent panel).
  final Widget? leading;

  final VoidCallback? onRefresh;
  final VoidCallback? onDownload;
  final VoidCallback? onPrint;

  final bool maximized;
  final VoidCallback? onToggleMaximized;

  /// Colour behind the pages. Defaults to a tone just below the workspace
  /// canvas so white pages stand out.
  final Color? backgroundColor;

  @override
  State<HexoraPdfViewer> createState() => HexoraPdfViewerState();
}

@visibleForTesting
class HexoraPdfViewerState extends State<HexoraPdfViewer> {
  final PdfViewerController _controller = PdfViewerController();
  HexoraPdfFit _fit = HexoraPdfFit.width;
  int? _page;
  int _pageCount = 0;
  double? _zoom;
  double? _interactionStartZoom;
  Timer? _refitTimer;

  static const double _pageMargin = 12;

  @visibleForTesting
  HexoraPdfFit get fit => _fit;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onMatrixChanged);
  }

  @override
  void didUpdateWidget(covariant HexoraPdfViewer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.bytes, widget.bytes)) {
      // A regenerated document starts again from the automatic fit.
      _fit = HexoraPdfFit.width;
      _page = null;
      _pageCount = 0;
      _zoom = null;
    }
  }

  @override
  void dispose() {
    _refitTimer?.cancel();
    _controller.removeListener(_onMatrixChanged);
    super.dispose();
  }

  void _onMatrixChanged() {
    if (!mounted || !_controller.isReady) return;
    final zoom = _controller.currentZoom;
    if (_zoom == null || (zoom * 100).round() != (_zoom! * 100).round()) {
      setState(() => _zoom = zoom);
    }
  }

  void _onReady(PdfDocument document, PdfViewerController controller) {
    if (!mounted) return;
    setState(() {
      _pageCount = document.pages.length;
      _page = controller.pageNumber ?? 1;
      _zoom = controller.currentZoom;
    });
    if (_fit != HexoraPdfFit.width) _scheduleRefit(Duration.zero);
  }

  void _onViewSizeChanged(
    Size viewSize,
    Size? oldViewSize,
    PdfViewerController controller,
  ) {
    if (oldViewSize == null || _fit == HexoraPdfFit.manual) return;
    // pdfrx adjusts the matrix asynchronously after a resize; refit after it.
    _scheduleRefit(const Duration(milliseconds: 80));
  }

  void _scheduleRefit(Duration delay) {
    _refitTimer?.cancel();
    _refitTimer = Timer(delay, () {
      if (mounted) _applyFit(animate: false);
    });
  }

  Future<void> _applyFit({bool animate = true}) async {
    if (!_controller.isReady || _fit == HexoraPdfFit.manual) return;
    final page = _controller.pageNumber ?? _page ?? 1;
    final matrix = _fit == HexoraPdfFit.width
        ? _controller.calcMatrixFitWidthForPage(pageNumber: page)
        : _controller.calcMatrixForFit(pageNumber: page);
    if (matrix == null) return;
    await _controller.goTo(
      matrix,
      duration: animate ? const Duration(milliseconds: 160) : Duration.zero,
    );
  }

  void _setFit(HexoraPdfFit fit) {
    setState(() => _fit = fit);
    _applyFit();
  }

  Future<void> _zoomBy(bool zoomIn) async {
    if (!_controller.isReady) return;
    setState(() => _fit = HexoraPdfFit.manual);
    if (zoomIn) {
      await _controller.zoomUp();
    } else {
      await _controller.zoomDown();
    }
  }

  Future<void> _goToPage(int page) async {
    if (!_controller.isReady || page < 1 || page > _pageCount) return;
    setState(() => _page = page);
    if (_fit == HexoraPdfFit.manual) {
      await _controller.goToPage(pageNumber: page);
    } else {
      final matrix = _fit == HexoraPdfFit.width
          ? _controller.calcMatrixFitWidthForPage(pageNumber: page)
          : _controller.calcMatrixForFit(pageNumber: page);
      if (matrix != null) await _controller.goTo(matrix);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final background = widget.backgroundColor ??
        Color.alphaBlend(
          cs.onSurface.withValues(
            alpha: cs.brightness == Brightness.dark ? 0.06 : 0.05,
          ),
          cs.brightness == Brightness.dark
              ? Theme.of(context).scaffoldBackgroundColor
              : AppColors.workspaceCanvas,
        );

    return Column(
      key: const ValueKey('hexora-pdf-viewer'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Toolbar(
          leading: widget.leading,
          page: _page,
          pageCount: _pageCount,
          zoom: _zoom,
          fit: _fit,
          maximized: widget.maximized,
          onPrevious: (_page ?? 1) > 1 ? () => _goToPage(_page! - 1) : null,
          onNext: _page != null && _page! < _pageCount
              ? () => _goToPage(_page! + 1)
              : null,
          onZoomIn: _pageCount > 0 ? () => _zoomBy(true) : null,
          onZoomOut: _pageCount > 0 ? () => _zoomBy(false) : null,
          onFitWidth:
              _pageCount > 0 ? () => _setFit(HexoraPdfFit.width) : null,
          onFitPage: _pageCount > 0 ? () => _setFit(HexoraPdfFit.page) : null,
          onRefresh: widget.onRefresh,
          onDownload: widget.onDownload,
          onPrint: widget.onPrint,
          onToggleMaximized: widget.onToggleMaximized,
        ),
        const SizedBox(height: 6),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: ColoredBox(
              color: background,
              child: PdfViewer.data(
                widget.bytes,
                // A replacement document must not reuse the previous cache.
                sourceName: 'preview-${identityHashCode(widget.bytes)}.pdf',
                key: ObjectKey(widget.bytes),
                controller: _controller,
                params: PdfViewerParams(
                  backgroundColor: background,
                  margin: _pageMargin,
                  onViewerReady: _onReady,
                  onViewSizeChanged: _onViewSizeChanged,
                  onPageChanged: (page) {
                    if (mounted && page != null && page != _page) {
                      setState(() => _page = page);
                    }
                  },
                  // Pinch and trackpad zoom select a manual zoom level that
                  // later resizes respect until a fit button is used.
                  onInteractionStart: (_) =>
                      _interactionStartZoom = _controller.currentZoom,
                  onInteractionEnd: (_) {
                    final start = _interactionStartZoom;
                    _interactionStartZoom = null;
                    if (start == null || !_controller.isReady) return;
                    final changed =
                        (_controller.currentZoom - start).abs() / start > 0.01;
                    if (changed && _fit != HexoraPdfFit.manual && mounted) {
                      setState(() => _fit = HexoraPdfFit.manual);
                    }
                  },
                  loadingBannerBuilder: (_, __, ___) => const Center(
                    child: CircularProgressIndicator(),
                  ),
                  errorBannerBuilder: (context, error, stack, document) =>
                      Center(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Text(
                        l.invoicePdfPreviewFailedSnack,
                        textAlign: TextAlign.center,
                        style: TextStyle(color: cs.onSurface),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Toolbar extends StatelessWidget {
  const _Toolbar({
    required this.leading,
    required this.page,
    required this.pageCount,
    required this.zoom,
    required this.fit,
    required this.maximized,
    required this.onPrevious,
    required this.onNext,
    required this.onZoomIn,
    required this.onZoomOut,
    required this.onFitWidth,
    required this.onFitPage,
    required this.onRefresh,
    required this.onDownload,
    required this.onPrint,
    required this.onToggleMaximized,
  });

  final Widget? leading;
  final int? page;
  final int pageCount;
  final double? zoom;
  final HexoraPdfFit fit;
  final bool maximized;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;
  final VoidCallback? onZoomIn;
  final VoidCallback? onZoomOut;
  final VoidCallback? onFitWidth;
  final VoidCallback? onFitPage;
  final VoidCallback? onRefresh;
  final VoidCallback? onDownload;
  final VoidCallback? onPrint;
  final VoidCallback? onToggleMaximized;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final labelStyle = textTheme.labelMedium?.copyWith(
      color: cs.onSurfaceVariant,
      fontFeatures: const [FontFeature.tabularFigures()],
    );

    Widget tool(
      String key,
      IconData icon,
      String tooltip,
      VoidCallback? onPressed, {
      bool selected = false,
    }) {
      return IconButton(
        key: ValueKey(key),
        tooltip: tooltip,
        onPressed: onPressed,
        isSelected: selected,
        visualDensity: VisualDensity.compact,
        iconSize: 18,
        style: IconButton.styleFrom(
          foregroundColor: cs.onSurfaceVariant,
          disabledForegroundColor: cs.onSurfaceVariant.withValues(alpha: 0.35),
          backgroundColor: selected
              ? Color.alphaBlend(cs.primary.withValues(alpha: 0.13), cs.surface)
              : null,
        ).copyWith(
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.disabled)
                ? cs.onSurfaceVariant.withValues(alpha: 0.35)
                : states.contains(WidgetState.selected)
                    ? cs.primary
                    : cs.onSurfaceVariant,
          ),
        ),
        icon: Icon(icon),
      );
    }

    final pageLabel = page == null || pageCount == 0
        ? '– / –'
        : '$page / $pageCount';
    final pageIndicator = Semantics(
      label: page == null || pageCount == 0
          ? null
          : l.pdfViewerPageIndicator(page!, pageCount),
      excludeSemantics: true,
      child: Text(
        pageLabel,
        key: const ValueKey('pdf-viewer-page'),
        style: labelStyle,
      ),
    );
    final zoomLabel = Text(
      zoom == null ? '' : '${(zoom! * 100).round()}%',
      key: const ValueKey('pdf-viewer-zoom'),
      style: labelStyle,
    );

    final maximize = onToggleMaximized == null
        ? null
        : tool(
            'pdf-viewer-maximize',
            maximized
                ? Icons.close_fullscreen_rounded
                : Icons.open_in_full_rounded,
            maximized ? l.pdfViewerRestore : l.pdfViewerMaximize,
            onToggleMaximized,
          );

    return LayoutBuilder(builder: (context, constraints) {
      final compact = constraints.maxWidth < kHexoraPdfToolbarCompactWidth;

      final overflowItems = <_OverflowAction>[
        if (compact) ...[
          _OverflowAction('fit-width', Icons.width_wide_outlined,
              l.pdfViewerFitWidth, onFitWidth, fit == HexoraPdfFit.width),
          _OverflowAction('fit-page', Icons.fit_screen_outlined,
              l.pdfViewerFitPage, onFitPage, fit == HexoraPdfFit.page),
          if (onRefresh != null)
            _OverflowAction('refresh', Icons.refresh_rounded, l.refreshAction,
                onRefresh, false),
          if (onDownload != null)
            _OverflowAction('download', Icons.download_rounded,
                l.invoicePdfDownloadCta, onDownload, false),
          if (onPrint != null)
            _OverflowAction('print', Icons.print_outlined, l.pdfViewerPrint,
                onPrint, false),
        ],
      ];

      return SizedBox(
        height: 40,
        child: Row(
          children: [
            if (leading != null) ...[leading!, const SizedBox(width: 4)],
            tool('pdf-viewer-previous', Icons.chevron_left_rounded,
                l.pdfViewerPreviousPage, onPrevious),
            pageIndicator,
            tool('pdf-viewer-next', Icons.chevron_right_rounded,
                l.pdfViewerNextPage, onNext),
            const SizedBox(width: 6),
            tool('pdf-viewer-zoom-out', Icons.remove_rounded,
                l.pdfViewerZoomOut, onZoomOut),
            if (!compact) zoomLabel,
            tool('pdf-viewer-zoom-in', Icons.add_rounded, l.pdfViewerZoomIn,
                onZoomIn),
            if (!compact) ...[
              const SizedBox(width: 4),
              tool('pdf-viewer-fit-width', Icons.width_wide_outlined,
                  l.pdfViewerFitWidth, onFitWidth,
                  selected: fit == HexoraPdfFit.width),
              tool('pdf-viewer-fit-page', Icons.fit_screen_outlined,
                  l.pdfViewerFitPage, onFitPage,
                  selected: fit == HexoraPdfFit.page),
            ],
            const Spacer(),
            if (!compact) ...[
              if (onRefresh != null)
                tool('pdf-viewer-refresh', Icons.refresh_rounded,
                    l.refreshAction, onRefresh),
              if (onDownload != null)
                tool('pdf-viewer-download', Icons.download_rounded,
                    l.invoicePdfDownloadCta, onDownload),
              if (onPrint != null)
                tool('pdf-viewer-print', Icons.print_outlined,
                    l.pdfViewerPrint, onPrint),
            ],
            if (maximize != null) maximize,
            if (overflowItems.isNotEmpty)
              PopupMenuButton<_OverflowAction>(
                key: const ValueKey('pdf-viewer-more'),
                tooltip: l.moreActions,
                icon: Icon(Icons.more_vert_rounded,
                    size: 18, color: cs.onSurfaceVariant),
                onSelected: (action) => action.onPressed?.call(),
                itemBuilder: (context) => [
                  for (final action in overflowItems)
                    CheckedPopupMenuItem<_OverflowAction>(
                      key: ValueKey('pdf-viewer-menu-${action.id}'),
                      value: action,
                      enabled: action.onPressed != null,
                      checked: action.checked,
                      child: Row(children: [
                        Icon(action.icon, size: 18),
                        const SizedBox(width: 10),
                        Flexible(child: Text(action.label)),
                      ]),
                    ),
                ],
              ),
          ],
        ),
      );
    });
  }
}

class _OverflowAction {
  const _OverflowAction(
      this.id, this.icon, this.label, this.onPressed, this.checked);
  final String id;
  final IconData icon;
  final String label;
  final VoidCallback? onPressed;
  final bool checked;
}
