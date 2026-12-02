import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';

/// Continuous list surface with consistent selection, focus and hover states.
/// The minimum height grows naturally for wrapped content and larger text.
class HexoraListRow extends StatefulWidget {
  const HexoraListRow(
      {super.key,
      required this.child,
      this.selected = false,
      this.onTap,
      this.minHeight = HexoraTableTokens.rowMinHeight,
      this.verticalPadding = HexoraTableTokens.rowPadding,
      this.separatorWidth = HexoraTableTokens.separatorWidth,
      this.margin = EdgeInsets.zero,
      this.borderRadius = 0,
      this.outlined = false,
      this.selectedBackgroundColor,
      this.selectedBorderColor,
      this.selectedIndicatorWidth = 2,
      this.selectedEdgeColor});
  final double separatorWidth;
  final double minHeight;
  final double verticalPadding;
  final Widget child;
  final bool selected;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry margin;
  final double borderRadius;
  final bool outlined;

  /// Optional selected surface override for master-detail lists.
  final Color? selectedBackgroundColor;

  /// Optional border shown around the selected row.
  final Color? selectedBorderColor;

  /// Width of the leading selection indicator.
  final double selectedIndicatorWidth;

  /// Optional hairline drawn on the top and bottom edges of the selected row.
  /// Painted as a foreground so selection never shifts the layout.
  final Color? selectedEdgeColor;

  @override
  State<HexoraListRow> createState() => _HexoraListRowState();
}

class _HexoraListRowState extends State<HexoraListRow> {
  /// Focus ring only for keyboard navigation. A mouse click also focuses the
  /// row; showing the ring then turned the selected row into a heavy block.
  bool _keyboardFocused = false;
  bool _pointerDown = false;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final surfaces = WorkspaceSurfaces.of(context);
    final ring = cs.primary.withValues(alpha: .6);
    final edged = widget.selected && widget.selectedEdgeColor != null;
    return Semantics(
      selected: widget.selected,
      child: Listener(
        onPointerDown: (_) => _pointerDown = true,
        onPointerUp: (_) => _pointerDown = false,
        onPointerCancel: (_) => _pointerDown = false,
        child: Container(
          margin: widget.margin,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(widget.borderRadius),
            border: widget.outlined ||
                    (widget.selected && widget.selectedBorderColor != null)
                ? Border.all(
                    color: widget.selected && widget.selectedBorderColor != null
                        ? widget.selectedBorderColor!
                        : cs.outlineVariant.withValues(alpha: .32),
                  )
                : null,
          ),
          child: Material(
            color: widget.selected
                ? (widget.selectedBackgroundColor ?? surfaces.selectedRow)
                : surfaces.inactiveRow,
            borderRadius: BorderRadius.circular(widget.borderRadius),
            clipBehavior: widget.borderRadius > 0 ? Clip.antiAlias : Clip.none,
            child: InkWell(
              onTap: widget.onTap,
              mouseCursor: widget.onTap == null
                  ? SystemMouseCursors.basic
                  : SystemMouseCursors.click,
              canRequestFocus: widget.onTap != null,
              onFocusChange: (focused) =>
                  setState(() => _keyboardFocused = focused && !_pointerDown),
              hoverColor: surfaces.hover,
              focusColor: _keyboardFocused
                  ? cs.primary.withValues(alpha: .12)
                  : Colors.transparent,
              child: Container(
                constraints: BoxConstraints(minHeight: widget.minHeight),
                padding: EdgeInsets.symmetric(
                    horizontal: HexoraTableTokens.cellPadding,
                    vertical: widget.verticalPadding),
                foregroundDecoration: BoxDecoration(
                  border: BorderDirectional(
                    start: BorderSide(
                        width:
                            widget.selected ? widget.selectedIndicatorWidth : 2,
                        color: widget.selected
                            ? cs.primary
                            : _keyboardFocused
                                ? ring
                                : Colors.transparent),
                    top: BorderSide(
                        width: 1,
                        color: _keyboardFocused
                            ? ring
                            : widget.selected
                                ? widget.selectedEdgeColor ?? Colors.transparent
                                : Colors.transparent),
                    end: BorderSide(
                        width: 1,
                        color: _keyboardFocused ? ring : Colors.transparent),
                    bottom: BorderSide(
                      width: edged ? 1 : widget.separatorWidth,
                      style: !edged && widget.separatorWidth <= 0
                          ? BorderStyle.none
                          : BorderStyle.solid,
                      color: _keyboardFocused
                          ? ring
                          : widget.selected && widget.selectedEdgeColor != null
                              ? widget.selectedEdgeColor!
                              : cs.outlineVariant.withValues(
                                  alpha: HexoraTableTokens.separatorOpacity),
                    ),
                  ),
                ),
                child: widget.child,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
