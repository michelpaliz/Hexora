import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';

/// Banking retains its surface toggle while using the application palette.
class StatementsTableTheme {
  const StatementsTableTheme({
    required this.headerBg,
    required this.headerText,
    required this.rowBg,
    required this.rowBgAlt,
    required this.rowHover,
    required this.rowSelected,
    required this.rowActive,
    required this.border,
    required this.textPrimary,
    required this.textSecondary,
    required this.amountPositive,
    required this.amountNegative,
    required this.chipBg,
    required this.chipText,
  });
  final Color headerBg,
      headerText,
      rowBg,
      rowBgAlt,
      rowHover,
      rowSelected,
      rowActive;
  final Color border,
      textPrimary,
      textSecondary,
      amountPositive,
      amountNegative;
  final Color chipBg, chipText;

  factory StatementsTableTheme.light(ColorScheme cs) =>
      StatementsTableTheme._fromScheme(cs, elevated: false);
  factory StatementsTableTheme.softDark(ColorScheme cs) =>
      StatementsTableTheme._fromScheme(cs, elevated: true);

  factory StatementsTableTheme._fromScheme(ColorScheme cs,
      {required bool elevated}) {
    final surfaces = WorkspaceSurfaces.fromScheme(cs);
    return StatementsTableTheme(
      headerBg: surfaces.functional,
      headerText: cs.onSurfaceVariant,
      rowBg: surfaces.inactiveRow,
      rowBgAlt: surfaces.inactiveRow,
      rowHover: surfaces.hover,
      rowSelected: surfaces.selectedRow,
      rowActive: surfaces.selectedRow,
      border: cs.outlineVariant
          .withValues(alpha: HexoraTableTokens.separatorOpacity),
      textPrimary: cs.onSurface,
      textSecondary: cs.onSurfaceVariant,
      amountPositive: cs.primary,
      amountNegative: cs.error,
      chipBg: cs.surfaceContainerHighest,
      chipText: cs.onSurfaceVariant,
    );
  }
}
