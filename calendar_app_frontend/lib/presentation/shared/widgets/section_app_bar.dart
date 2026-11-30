import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/mobile_theme.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';

/// Hexora's shared mobile top bar. Use it for every mobile screen and module
/// instead of styling an [AppBar] locally.
///
/// On phones it sits on the page canvas (no shadow, tint or border) so the
/// bar and the content read as one surface: 56 dp tall, left-aligned 18/600
/// title, the standard back arrow and right-aligned compact actions. Desktop
/// keeps the theme's existing bar.
class HexoraMobileAppBar extends StatelessWidget
    implements PreferredSizeWidget {
  const HexoraMobileAppBar({
    super.key,
    this.title = '',
    this.titleWidget,
    this.subtitle,
    this.actions,
    this.bottom,
    this.onBack,
    this.leading,
    this.showBack = true,
    this.backgroundColor,
    this.desktopBackgroundColor,
  });

  final String title;

  /// Replaces [title] and [subtitle] when a screen needs a custom title.
  final Widget? titleWidget;

  /// Optional second line, such as the business name.
  final String? subtitle;
  final List<Widget>? actions;

  /// Secondary tabs rendered directly below the bar.
  final PreferredSizeWidget? bottom;
  final VoidCallback? onBack;
  final Widget? leading;

  /// Set to false for root screens that should not show a back arrow.
  final bool showBack;
  final Color? backgroundColor;

  /// Keeps a screen's existing desktop bar colour while phones use the
  /// shared canvas.
  final Color? desktopBackgroundColor;

  @override
  Size get preferredSize => Size.fromHeight(
      kHexoraMobileToolbarHeight + (bottom?.preferredSize.height ?? 0));

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final mobile = MobileTheme.isActive(context);
    final background = backgroundColor ??
        (mobile
            ? theme.scaffoldBackgroundColor
            : desktopBackgroundColor ??
                theme.appBarTheme.backgroundColor ??
                cs.surfaceContainerLow);
    final foreground = cs.onSurface;
    final canGoBack =
        showBack && (onBack != null || Navigator.of(context).canPop());
    final titleStyle = (theme.appBarTheme.titleTextStyle ??
            theme.textTheme.titleLarge ??
            const TextStyle())
        .copyWith(
      fontSize: kHexoraMobileTitleSize,
      fontWeight: FontWeight.w600,
      color: foreground,
      height: 1.2,
    );
    final sub = subtitle?.trim();
    return AppBar(
      toolbarHeight: kHexoraMobileToolbarHeight,
      centerTitle: false,
      titleSpacing: (leading != null || canGoBack) ? 4 : 16,
      backgroundColor: background,
      foregroundColor: foreground,
      surfaceTintColor: Colors.transparent,
      shadowColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      shape: const Border(),
      iconTheme:
          IconThemeData(color: foreground, size: HexoraIconTokens.appBar),
      actionsIconTheme:
          IconThemeData(color: foreground, size: HexoraIconTokens.appBar),
      automaticallyImplyLeading: false,
      leading: leading ??
          (canGoBack
              ? HexoraBackButton(
                  onPressed: onBack ?? () => Navigator.of(context).maybePop())
              : null),
      title: titleWidget ??
          (sub == null || sub.isEmpty
              ? Text(title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: titleStyle)
              : Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: titleStyle),
                    Text(
                      sub,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                )),
      actions: actions,
      actionsPadding: const EdgeInsets.only(right: 4),
      bottom: bottom,
    );
  }
}

/// The standard Hexora back arrow for top bars.
class HexoraBackButton extends StatelessWidget {
  const HexoraBackButton({super.key, this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return ActionIconTheme(
      data: ActionIconThemeData(
        backButtonIconBuilder: (_) => const Icon(
          kHexoraMobileBackIcon,
          size: kHexoraMobileBackIconSize,
        ),
      ),
      child: BackButton(
        key: const ValueKey('hexora-app-bar-back'),
        onPressed: onPressed ?? () => Navigator.of(context).maybePop(),
      ),
    );
  }
}

/// Compact primary-blue "+" action for top bars where a text button would
/// not fit. Keeps a 48 dp touch target and a descriptive tooltip.
class HexoraMobileCreateAction extends StatelessWidget {
  const HexoraMobileCreateAction({
    super.key,
    required this.tooltip,
    required this.onPressed,
    this.icon = Icons.add_rounded,
  });

  final String tooltip;
  final VoidCallback? onPressed;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    // 40 dp visual button inside a 48 dp hit area, so taps on its margin
    // still create.
    return Tooltip(
      message: tooltip,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onPressed,
        excludeFromSemantics: true,
        child: SizedBox.square(
          dimension: 48,
          child: Center(
            child: IconButton.filled(
              onPressed: onPressed,
              icon: Icon(icon, size: 22),
              style: IconButton.styleFrom(
                fixedSize: const Size(40, 40),
                minimumSize: const Size(40, 40),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12)),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Backwards-compatible name used throughout existing section screens.
class SectionAppBar extends HexoraMobileAppBar {
  const SectionAppBar({
    super.key,
    required super.title,
    super.actions,
    super.bottom,
    super.onBack,
    super.leading,
    super.subtitle,
    super.titleWidget,
    super.showBack,
  });
}

class HexoraHeaderAction extends StatelessWidget {
  const HexoraHeaderAction({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.selected = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      icon: Icon(icon, size: 20),
      color: selected ? cs.primary : cs.onSurfaceVariant,
      style: IconButton.styleFrom(
        minimumSize: const Size.square(48),
        backgroundColor:
            selected ? cs.primaryContainer.withValues(alpha: .7) : null,
      ),
    );
  }
}

class HexoraSectionHeader extends StatelessWidget {
  const HexoraSectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
    this.padding = const EdgeInsets.fromLTRB(16, 16, 16, 8),
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: padding,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (subtitle != null && subtitle!.trim().isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (trailing != null) ...[
            const SizedBox(width: 12),
            trailing!,
          ],
        ],
      ),
    );
  }
}

/// Top bar colour for screens that still build a custom [AppBar] title:
/// the shared page canvas on phones, [desktop] (or the theme) elsewhere.
Color hexoraTopBarColor(BuildContext context, {Color? desktop}) {
  final theme = Theme.of(context);
  if (MobileTheme.isActive(context)) return theme.scaffoldBackgroundColor;
  return desktop ??
      theme.appBarTheme.backgroundColor ??
      theme.colorScheme.surfaceContainerLow;
}
