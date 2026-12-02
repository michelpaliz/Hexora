import 'package:flutter/material.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/presentation/shared/widgets/avatars/avatar_utils.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:provider/provider.dart';

/// Semantic surfaces shared by AI, document and human conversations.
/// Resolve against the host theme, never a navigation-only theme.
abstract final class HexoraChatStyle {
  static const radius = 16.0;
  static TextStyle message(BuildContext context) =>
      (Theme.of(context).textTheme.bodyMedium ?? const TextStyle())
          .copyWith(height: 1.45);
  static Color canvas(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark
          ? Theme.of(context).scaffoldBackgroundColor
          : AppColors.workspaceCanvas;

  static Color functional(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark
          ? Theme.of(context).colorScheme.surfaceContainerLow
          : AppColors.surface;

  static Color outgoing(BuildContext context) => Color.alphaBlend(
        Theme.of(context).colorScheme.primary.withValues(alpha: .10),
        canvas(context),
      );

  static Color hover(BuildContext context) => Color.alphaBlend(
        Theme.of(context).colorScheme.primary.withValues(alpha: .06),
        canvas(context),
      );

  static BoxDecoration composer(BuildContext context, {bool focused = false}) {
    final cs = Theme.of(context).colorScheme;
    return BoxDecoration(
      color: functional(context),
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(
        color: focused ? cs.primary : cs.outlineVariant.withValues(alpha: .65),
        width: focused ? 1.4 : 1,
      ),
    );
  }
}

/// Presentation only: callers retain controllers, sending and capabilities.
class HexoraChatComposerSurface extends StatelessWidget {
  const HexoraChatComposerSurface({
    super.key,
    required this.child,
    this.focused = false,
    this.padding = const EdgeInsets.all(8),
    this.margin = EdgeInsets.zero,
  });
  final Widget child;
  final bool focused;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;

  @override
  Widget build(BuildContext context) => Container(
        margin: margin,
        padding: padding,
        decoration: HexoraChatStyle.composer(context, focused: focused),
        child: child,
      );
}

class HexoraAIAvatar extends StatelessWidget {
  const HexoraAIAvatar({super.key, this.size = 28});
  final double size;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final label = Localizations.localeOf(context).languageCode == 'es'
        ? 'Asistente IA'
        : 'AI assistant';
    return Tooltip(
      message: label,
      child: Semantics(
        image: true,
        label: label,
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: HexoraChatStyle.outgoing(context),
            shape: BoxShape.circle,
            border: Border.all(color: cs.primary.withValues(alpha: .18)),
          ),
          alignment: Alignment.center,
          child: Icon(Icons.auto_awesome_rounded,
              size: size * .54, color: cs.primary),
        ),
      ),
    );
  }
}

class HexoraChatUserAvatar extends StatelessWidget {
  const HexoraChatUserAvatar({super.key});

  @override
  Widget build(BuildContext context) {
    final label =
        Localizations.localeOf(context).languageCode == 'es' ? 'Tú' : 'You';
    return Tooltip(
        message: label,
        child: Semantics(
          image: true,
          label: label,
          child: AvatarUtils.profileAvatar(
              context, context.watch<UserDomain?>()?.user?.photoUrl,
              radius: 13),
        ));
  }
}

class HexoraChatLoading extends StatelessWidget {
  const HexoraChatLoading({super.key});

  @override
  Widget build(BuildContext context) {
    final label = Localizations.localeOf(context).languageCode == 'es'
        ? 'Preparando respuesta…'
        : 'Preparing response…';
    return Semantics(
      liveRegion: true,
      label: label,
      child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            const HexoraAIAvatar(),
            const SizedBox(width: 8),
            if (!MediaQuery.disableAnimationsOf(context)) ...[
              const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2)),
              const SizedBox(width: 8),
            ],
            Flexible(
                child:
                    Text(label, style: Theme.of(context).textTheme.bodySmall)),
          ])),
    );
  }
}

class HexoraChatContextChip extends StatelessWidget {
  const HexoraChatContextChip({super.key, required this.label});
  final String label;

  @override
  Widget build(BuildContext context) => Tooltip(
      message: label,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
            color: HexoraChatStyle.outgoing(context),
            borderRadius: BorderRadius.circular(8)),
        child: Text(label, style: Theme.of(context).textTheme.labelSmall),
      ));
}

class HexoraChatHeader extends StatelessWidget {
  const HexoraChatHeader(
      {super.key,
      required this.title,
      this.subtitle,
      this.leading,
      this.actions = const []});
  final String title;
  final String? subtitle;
  final Widget? leading;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Row(children: [
          if (leading != null) ...[leading!, const SizedBox(width: 8)],
          Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                Text(title,
                    style: Theme.of(context).textTheme.titleSmall,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis),
                if (subtitle != null)
                  Text(subtitle!,
                      style: Theme.of(context).textTheme.bodySmall,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis),
              ])),
          ...actions,
        ]),
      );
}

/// A pending proposal's content and actions stay owned by its feature.
class HexoraProposalSurface extends StatelessWidget {
  const HexoraProposalSurface({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: HexoraChatStyle.functional(context),
          borderRadius: BorderRadius.circular(12),
          border:
              Border.all(color: Theme.of(context).colorScheme.outlineVariant),
        ),
        child: Padding(padding: const EdgeInsets.all(12), child: child),
      );
}
