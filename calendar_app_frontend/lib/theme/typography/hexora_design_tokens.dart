import 'dart:ui' show FontFeature;

import 'package:flutter/widgets.dart' show IconData;
import 'package:flutter/material.dart' show Icons;

abstract final class HexoraTypography {
  static const fontFamily = 'Inter';
  static const numericFeatures = [FontFeature.tabularFigures()];
  static const double pageTitle = 18;
  static const double sectionTitle = 14;
  static const double body = 13;
  static const double label = 12;
  static const double caption = 11;
}

/// App-wide semantic icon scale.
///
/// Feature widgets should use the semantic role that matches their context
/// instead of introducing one-off sizes. State colors (success, warning,
/// destructive, selected) remain the responsibility of the widget/theme.
abstract final class HexoraIconTokens {
  /// Dense controls, button glyphs and inline metadata.
  static const double compact = 16;

  /// Default application, navigation, table and document icon.
  static const double standard = 18;

  /// Prominent actions that still sit inside a normal control.
  static const double prominent = 20;

  /// App-bar navigation and actions.
  static const double appBar = 22;

  /// Standalone visual icons, before entering illustration/empty-state scale.
  static const double large = 24;
}

abstract final class HexoraDimensions {
  static const double space = 4;
  static const double toolbar = 52;

  /// Legacy button height — kept for back-compat; prefer the typed sizes below.
  static const double button = 34;

  /// Typed button heights — use these in new code and in HexoraButton.
  static const double buttonStandard = 34;
  static const double buttonCompact = 30;
  static const double buttonLarge = 38;

  /// Icon size inside buttons.
  static const double buttonIconSize = HexoraIconTokens.compact;

  /// Gap between a button icon and its label.
  static const double buttonIconGap = 6;

  static const double touchTarget = 48;
  static const double radius = 8;
  static const double calendarPanel = 304;
  static const double calendarDayHeight = 48;
  static const double calendarDayHeader = 48;
}

abstract final class HexoraTableTokens {
  static const double rowMinHeight = 52;
  static const double compactRowMinHeight = rowMinHeight;
  static const double headingHeight = 36;
  static const double pagePadding = 16;
  static const double cellPadding = 12;
  static const double rowPadding = 4;
  static const double gap = 8;
  static const double icon = HexoraIconTokens.standard;
  static const double actionColumn = 104;
  static const double searchWidth = 280;
  static const double separatorOpacity = .18;
  static const double separatorWidth = .5;
  static const double badgeHorizontalPadding = 6;
  static const double badgeVerticalPadding = 2;
}

abstract final class HexoraDocumentTokens {
  static const double rowHeight = 60;
  static const double statusColumn = 132;
  static const double amountColumn = 144;
  static const double icon = HexoraIconTokens.standard;
  static const double statusIconSlot = 18;
  static const double monthHeadingHeight = 28;
  static const double tabsHeight = 36;
  static const double filterHeight = 34;
}

/// Shared mobile top bar metrics, used by the mobile theme and by
/// `HexoraMobileAppBar` so every screen gets the same bar.
const double kHexoraMobileToolbarHeight = 56;
const double kHexoraMobileTitleSize = 18;
const IconData kHexoraMobileBackIcon = Icons.arrow_back_ios_new_rounded;
const double kHexoraMobileBackIconSize = 20;
