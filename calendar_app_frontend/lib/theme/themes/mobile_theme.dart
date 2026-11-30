import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/typography/typography_extension.dart';

/// Native mobile theme. Desktop and web keep their existing themes.
class MobileTheme {
  MobileTheme._();

  static bool isActive(BuildContext context) =>
      Theme.of(context).extension<MobileStatusColors>() != null;

  static ThemeData build(ThemeData base) {
    final dark = base.brightness == Brightness.dark;
    final background = dark ? AppDarkColors.background : AppColors.background;
    final card = dark ? AppDarkColors.surface : const Color(0xFFFFFFFF);
    final raised =
        dark ? AppDarkColors.surfaceHover : AppColors.inputBackground;
    final border = dark ? AppDarkColors.border : AppColors.inputBorder;
    final text = dark ? AppDarkColors.textPrimary : const Color(0xFF182230);
    final secondaryText =
        dark ? AppDarkColors.textSecondary : const Color(0xFF526173);
    final primary = dark ? AppDarkColors.primary : AppColors.primary;
    final onPrimary = dark ? AppDarkColors.background : const Color(0xFFFFFFFF);
    final selected =
        dark ? AppDarkColors.surfaceHover : AppColors.selectedControl;
    final onSelected =
        dark ? AppDarkColors.primaryLight : const Color(0xFF124F91);
    final error = Color(dark ? 0xFFFFB4AB : 0xFFB3261E);
    final cs = ColorScheme.fromSeed(
      seedColor: primary,
      brightness: base.brightness,
    ).copyWith(
      primary: primary,
      onPrimary: onPrimary,
      primaryContainer: selected,
      onPrimaryContainer: onSelected,
      secondary: primary,
      onSecondary: onPrimary,
      secondaryContainer: selected,
      onSecondaryContainer: onSelected,
      tertiary: Color(dark ? 0xFFF2C078 : 0xFF815500),
      onTertiary: Color(dark ? 0xFF392600 : 0xFFFFFFFF),
      tertiaryContainer: Color(dark ? 0xFF3B2D18 : 0xFFFFEBC2),
      onTertiaryContainer: Color(dark ? 0xFFF2C078 : 0xFF654200),
      surface: background,
      onSurface: text,
      onSurfaceVariant: secondaryText,
      surfaceDim: background,
      surfaceBright: raised,
      surfaceContainerLowest: background,
      surfaceContainerLow: card,
      surfaceContainer: card,
      surfaceContainerHigh: raised,
      surfaceContainerHighest: raised,
      outline: Color(dark ? 0xFF738398 : 0xFF738093),
      outlineVariant: border,
      surfaceTint: Colors.transparent,
      error: error,
      onError: Color(dark ? 0xFF601410 : 0xFFFFFFFF),
      errorContainer: Color(dark ? 0xFF46221F : 0xFFFCE4E1),
      onErrorContainer: error,
    );
    final textTheme = base.textTheme.apply(bodyColor: text, displayColor: text);
    final typography = base.extension<AppTypography>()!;
    final shape =
        RoundedRectangleBorder(borderRadius: BorderRadius.circular(16));
    final buttonShape =
        RoundedRectangleBorder(borderRadius: BorderRadius.circular(12));
    final inputBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(12),
      borderSide: BorderSide(color: border),
    );
    final buttonText = textTheme.labelLarge?.copyWith(
      fontSize: 13,
      fontWeight: FontWeight.w500,
    );

    return base.copyWith(
      colorScheme: cs,
      primaryColor: primary,
      scaffoldBackgroundColor: background,
      canvasColor: background,
      cardColor: card,
      dividerColor: border,
      disabledColor: secondaryText.withValues(alpha: 0.38),
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      iconTheme: IconThemeData(
        color: secondaryText,
        size: HexoraIconTokens.standard,
      ),
      primaryIconTheme: IconThemeData(
        color: onPrimary,
        size: HexoraIconTokens.standard,
      ),
      textTheme: textTheme.copyWith(
        titleLarge: textTheme.titleLarge
            ?.copyWith(fontSize: 18, fontWeight: FontWeight.w600),
        bodyLarge:
            textTheme.bodyLarge?.copyWith(fontSize: HexoraTypography.body),
        bodyMedium: textTheme.bodyMedium?.copyWith(fontSize: 13),
        bodySmall:
            textTheme.bodySmall?.copyWith(fontSize: 12, color: secondaryText),
        labelLarge: buttonText,
      ),
      extensions: [
        ...base.extensions.values.where((e) => e is! AppTypography),
        typography.copyWith(
          displayLarge: typography.displayLarge.copyWith(color: text),
          displayMedium: typography.displayMedium.copyWith(color: text),
          titleLarge: typography.titleLarge.copyWith(color: text, fontSize: 18),
          bodyLarge: typography.bodyLarge
              .copyWith(color: text, fontSize: HexoraTypography.body),
          bodyMedium: typography.bodyMedium.copyWith(color: text, fontSize: 13),
          bodySmall:
              typography.bodySmall.copyWith(color: secondaryText, fontSize: 12),
          caption:
              typography.caption.copyWith(color: secondaryText, fontSize: 12),
          buttonText: typography.buttonText.copyWith(fontSize: 13),
          accentHeading: typography.accentHeading.copyWith(color: primary),
          accentText: typography.accentText.copyWith(color: primary),
        ),
        MobileStatusColors(
          success: Color(dark ? 0xFF83D5A5 : 0xFF216E45),
          warning: cs.tertiary,
        ),
      ],
      // One back arrow everywhere on mobile, including plain AppBars.
      actionIconTheme: ActionIconThemeData(
        backButtonIconBuilder: (_) => const Icon(
          kHexoraMobileBackIcon,
          size: kHexoraMobileBackIconSize,
        ),
      ),
      // Mobile top bars share the page canvas so the bar and the content read
      // as one surface. See HexoraMobileAppBar for the shared component.
      appBarTheme: AppBarTheme(
        toolbarHeight: 56,
        titleSpacing: 16,
        backgroundColor: background,
        foregroundColor: text,
        surfaceTintColor: Colors.transparent,
        shadowColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        shape: const Border(),
        centerTitle: false,
        actionsPadding: const EdgeInsets.only(right: 4),
        titleTextStyle: textTheme.titleLarge
            ?.copyWith(fontSize: 18, fontWeight: FontWeight.w600),
        iconTheme: IconThemeData(color: text, size: HexoraIconTokens.appBar),
        actionsIconTheme: IconThemeData(
          color: secondaryText,
          size: HexoraIconTokens.appBar,
        ),
        systemOverlayStyle:
            (dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark)
                .copyWith(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: background,
          systemNavigationBarIconBrightness:
              dark ? Brightness.light : Brightness.dark,
        ),
      ),
      cardTheme: CardThemeData(
          color: card,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          shape: shape),
      dividerTheme: DividerThemeData(color: border, thickness: 1, space: 1),
      elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
        backgroundColor: primary,
        foregroundColor: onPrimary,
        minimumSize: const Size(48, 48),
        elevation: 0,
        shape: buttonShape,
        textStyle: buttonText,
      )),
      filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
        minimumSize: const Size(48, 48),
        shape: buttonShape,
        textStyle: buttonText,
      )),
      outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
        foregroundColor: primary,
        side: BorderSide(color: cs.outline),
        minimumSize: const Size(48, 48),
        shape: buttonShape,
        textStyle: buttonText,
      )),
      textButtonTheme: TextButtonThemeData(
          style: TextButton.styleFrom(
        foregroundColor: primary,
        minimumSize: const Size(48, 48),
        textStyle: buttonText,
      )),
      iconButtonTheme: IconButtonThemeData(
          style: IconButton.styleFrom(
        minimumSize: const Size(48, 48),
        foregroundColor: secondaryText,
        iconSize: HexoraIconTokens.prominent,
      )),
      chipTheme: ChipThemeData(
        backgroundColor: card,
        selectedColor: selected,
        secondarySelectedColor: selected,
        checkmarkColor: onSelected,
        // RawChip resolves stateful colors, not stateful TextStyles.
        labelStyle: TextStyle(
          fontFamily: textTheme.bodyMedium?.fontFamily,
          fontSize: HexoraTypography.body,
          color: WidgetStateColor.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? secondaryText.withValues(alpha: 0.38)
                  : states.contains(WidgetState.selected)
                      ? onSelected
                      : secondaryText),
        ),
        secondaryLabelStyle:
            TextStyle(color: onSelected, fontSize: HexoraTypography.body),
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: dark ? card : AppColors.inputBackground,
        contentPadding: const EdgeInsets.all(16),
        border: inputBorder,
        enabledBorder: inputBorder,
        focusedBorder: inputBorder.copyWith(
            borderSide: BorderSide(
                color: dark ? primary : AppColors.inputFocus, width: 2)),
        errorBorder: inputBorder.copyWith(borderSide: BorderSide(color: error)),
        focusedErrorBorder: inputBorder.copyWith(
            borderSide: BorderSide(color: error, width: 2)),
        hintStyle: TextStyle(color: secondaryText),
        labelStyle: textTheme.labelMedium?.copyWith(color: secondaryText),
      ),
      tabBarTheme: TabBarThemeData(
        labelColor: primary,
        unselectedLabelColor: secondaryText,
        indicator: UnderlineTabIndicator(
          borderSide: BorderSide(color: primary, width: 2),
        ),
        indicatorSize: TabBarIndicatorSize.tab,
        dividerColor: border,
        labelStyle: textTheme.labelLarge?.copyWith(
          fontSize: 13,
          fontWeight: FontWeight.w700,
        ),
        unselectedLabelStyle: textTheme.labelLarge?.copyWith(
          fontSize: 13,
          fontWeight: FontWeight.w500,
        ),
        labelPadding: const EdgeInsets.symmetric(horizontal: 16),
        overlayColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.pressed) ||
                  states.contains(WidgetState.hovered)
              ? primary.withValues(alpha: .06)
              : null,
        ),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: ButtonStyle(
          minimumSize: const WidgetStatePropertyAll(Size(48, 40)),
          padding: const WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          ),
          elevation: const WidgetStatePropertyAll(0),
          side: WidgetStatePropertyAll(BorderSide(color: border)),
          shape: WidgetStatePropertyAll(
            RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
          backgroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? selected
                : Colors.transparent,
          ),
          foregroundColor: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.selected)
                ? onSelected
                : secondaryText,
          ),
          textStyle: WidgetStatePropertyAll(
            textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
          ),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: card,
        surfaceTintColor: Colors.transparent,
        indicatorColor: selected,
        iconTheme: WidgetStateProperty.resolveWith((states) => IconThemeData(
              color: states.contains(WidgetState.selected)
                  ? onSelected
                  : secondaryText,
            )),
      ),
      bottomNavigationBarTheme: BottomNavigationBarThemeData(
        backgroundColor: card,
        selectedItemColor: primary,
        unselectedItemColor: secondaryText,
        elevation: 0,
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: primary,
        foregroundColor: onPrimary,
        elevation: 0,
        shape: shape,
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: raised,
        modalBackgroundColor: raised,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: raised,
        surfaceTintColor: Colors.transparent,
        shape: shape,
        insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
        titleTextStyle: textTheme.titleLarge?.copyWith(
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: text,
        ),
        contentTextStyle: textTheme.bodyMedium?.copyWith(color: secondaryText),
        actionsPadding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
      ),
      popupMenuTheme: PopupMenuThemeData(
          color: raised,
          surfaceTintColor: Colors.transparent,
          shape: buttonShape),
      listTileTheme: ListTileThemeData(
        textColor: text,
        iconColor: secondaryText,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      ),
    );
  }
}

@immutable
class MobileStatusColors extends ThemeExtension<MobileStatusColors> {
  const MobileStatusColors({required this.success, required this.warning});
  final Color success;
  final Color warning;

  @override
  MobileStatusColors copyWith({Color? success, Color? warning}) =>
      MobileStatusColors(
          success: success ?? this.success, warning: warning ?? this.warning);

  @override
  MobileStatusColors lerp(covariant MobileStatusColors? other, double t) =>
      other == null
          ? this
          : MobileStatusColors(
              success: Color.lerp(success, other.success, t)!,
              warning: Color.lerp(warning, other.warning, t)!);
}
