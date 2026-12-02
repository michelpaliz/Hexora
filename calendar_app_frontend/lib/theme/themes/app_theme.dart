// lib/theme/themes/app_theme.dart
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'mobile_theme.dart';
import 'navigation_theme.dart';
import 'workspace_surface_theme.dart';
import 'package:hexora/theme/themes/dark_theme.dart';
import 'package:hexora/theme/themes/light_theme.dart';
import 'package:hexora/theme/themes/neutral_light_theme.dart';
import 'package:hexora/theme/theme_provider.dart';

class AppTheme {
  static ThemeData _surfaces(ThemeData base, {bool touch = false}) =>
      applyWorkspaceSurfaceTheme(
          applyNavigationComponentTheme(base, touch: touch));
  static ThemeData get light => forPlatform(Brightness.light);
  static ThemeData get blueLight => forPlatform(
        Brightness.light,
        lightVariant: LightThemeVariant.blue,
      );
  static ThemeData get dark => forPlatform(Brightness.dark);

  static final ThemeData _desktopLight = _surfaces(neutralLightTheme);
  static final ThemeData _desktopBlueLight = _surfaces(lightTheme);
  static final ThemeData _desktopDark = _surfaces(darkTheme);
  static final ThemeData _mobileLight = _surfaces(
    MobileTheme.build(neutralLightTheme),
    touch: true,
  );
  static final ThemeData _mobileBlueLight =
      _surfaces(MobileTheme.build(lightTheme), touch: true);
  static final ThemeData _mobileDark =
      _surfaces(MobileTheme.build(darkTheme), touch: true);

  static ThemeData forPlatform(
    Brightness brightness, {
    TargetPlatform? platform,
    bool isWeb = kIsWeb,
    LightThemeVariant lightVariant = LightThemeVariant.neutral,
  }) {
    final target = platform ?? defaultTargetPlatform;
    final mobile = !isWeb &&
        (target == TargetPlatform.android || target == TargetPlatform.iOS);
    if (brightness == Brightness.dark) {
      return mobile ? _mobileDark : _desktopDark;
    }
    if (lightVariant == LightThemeVariant.blue) {
      return mobile ? _mobileBlueLight : _desktopBlueLight;
    }
    return mobile ? _mobileLight : _desktopLight;
  }

  /// Applies the native mobile component system to responsive web/desktop
  /// layouts that are currently rendering at a phone-sized viewport.
  static ThemeData forMobileViewport(ThemeData base) {
    if (base.extension<MobileStatusColors>() != null) return base;
    return _surfaces(
      MobileTheme.build(base),
      touch: true,
    );
  }

  // Optional: choose from Brightness
  static ThemeData fromBrightness(Brightness b) =>
      b == Brightness.dark ? dark : light;
}
