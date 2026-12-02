import 'package:flutter/material.dart';
import 'package:hexora/theme/colors/app_colors.dart';

/// Semantic surfaces shared by every platform and workspace level.
@immutable
class WorkspaceSurfaces extends ThemeExtension<WorkspaceSurfaces> {
  const WorkspaceSurfaces(
      {required this.canvas,
      required this.functional,
      required this.hover,
      required this.selectedTab,
      required this.indicator});

  factory WorkspaceSurfaces.fromScheme(ColorScheme scheme) {
    final dark = scheme.brightness == Brightness.dark;
    return WorkspaceSurfaces(
      canvas: dark ? AppDarkColors.background : AppColors.workspaceCanvas,
      functional: dark ? AppDarkColors.surface : AppColors.surface,
      hover: scheme.primary.withValues(alpha: dark ? .12 : .06),
      selectedTab: dark ? scheme.primaryContainer : AppColors.selectedControl,
      indicator: scheme.primary,
    );
  }

  static WorkspaceSurfaces of(BuildContext context) =>
      Theme.of(context).extension<WorkspaceSurfaces>() ??
      WorkspaceSurfaces.fromScheme(Theme.of(context).colorScheme);

  final Color canvas, functional, hover, selectedTab, indicator;
  Color get inactiveRow => Colors.transparent;
  Color get selectedRow => functional;
  Color get editing => functional;
  Color get summary => functional;

  Color rowColor(Set<WidgetState> states) {
    if (states.contains(WidgetState.selected)) return selectedRow;
    if (!states.contains(WidgetState.disabled) &&
        (states.contains(WidgetState.hovered) ||
            states.contains(WidgetState.focused))) {
      return hover;
    }
    return inactiveRow;
  }

  @override
  WorkspaceSurfaces copyWith(
          {Color? canvas,
          Color? functional,
          Color? hover,
          Color? selectedTab,
          Color? indicator}) =>
      WorkspaceSurfaces(
          canvas: canvas ?? this.canvas,
          functional: functional ?? this.functional,
          hover: hover ?? this.hover,
          selectedTab: selectedTab ?? this.selectedTab,
          indicator: indicator ?? this.indicator);

  @override
  WorkspaceSurfaces lerp(covariant WorkspaceSurfaces? other, double t) {
    if (other == null) return this;
    return WorkspaceSurfaces(
        canvas: Color.lerp(canvas, other.canvas, t)!,
        functional: Color.lerp(functional, other.functional, t)!,
        hover: Color.lerp(hover, other.hover, t)!,
        selectedTab: Color.lerp(selectedTab, other.selectedTab, t)!,
        indicator: Color.lerp(indicator, other.indicator, t)!);
  }
}

ThemeData applyWorkspaceSurfaceTheme(ThemeData base) {
  final surfaces = WorkspaceSurfaces.fromScheme(base.colorScheme);
  return base.copyWith(
    extensions: [
      ...base.extensions.values.where((e) => e is! WorkspaceSurfaces),
      surfaces
    ],
    scaffoldBackgroundColor: surfaces.canvas,
    canvasColor: surfaces.canvas,
    cardTheme: base.cardTheme.copyWith(
        color: surfaces.functional,
        elevation: 0,
        surfaceTintColor: Colors.transparent),
    dialogTheme: base.dialogTheme.copyWith(
        backgroundColor: surfaces.functional,
        surfaceTintColor: Colors.transparent),
    searchBarTheme: base.searchBarTheme.copyWith(
        backgroundColor: WidgetStatePropertyAll(surfaces.functional),
        elevation: const WidgetStatePropertyAll(0)),
    listTileTheme: base.listTileTheme.copyWith(
        tileColor: surfaces.inactiveRow,
        selectedTileColor: surfaces.selectedRow),
    dataTableTheme: base.dataTableTheme.copyWith(
        decoration: const BoxDecoration(color: Colors.transparent),
        headingRowColor: WidgetStatePropertyAll(surfaces.functional),
        dataRowColor: WidgetStateProperty.resolveWith(surfaces.rowColor)),
  );
}
