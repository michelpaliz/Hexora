import 'package:flutter/material.dart';

/// Shared responsive presentation primitives for user and business
/// notifications. These widgets intentionally contain no repository, scope,
/// permission, or read-state logic; their hosts remain the source of truth.
abstract final class HexoraNotificationTokens {
  static const double cardRadius = 12;
  static const double iconSize = 18;
  static const double iconBoxSize = 34;
  static const double maxContentWidth = 960;

  static EdgeInsets pagePadding(double width) => EdgeInsets.symmetric(
        horizontal: width < 600 ? 12 : 20,
        vertical: width < 600 ? 6 : 10,
      );
}

class HexoraNotificationCard extends StatefulWidget {
  const HexoraNotificationCard({
    super.key,
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.description,
    required this.timestamp,
    this.unread = false,
    this.selected = false,
    this.onTap,
    this.metadata = const [],
    this.actions = const [],
    this.trailing,
    this.compact = false,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String description;
  final String timestamp;
  final bool unread;
  final bool selected;
  final VoidCallback? onTap;
  final List<Widget> metadata;
  final List<Widget> actions;
  final Widget? trailing;
  final bool compact;

  @override
  State<HexoraNotificationCard> createState() => _HexoraNotificationCardState();
}

class _HexoraNotificationCardState extends State<HexoraNotificationCard> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final width = MediaQuery.sizeOf(context).width;
    final narrow = width < 600;
    final padding = widget.compact || narrow
        ? const EdgeInsets.all(12)
        : const EdgeInsets.fromLTRB(14, 12, 14, 12);
    final borderColor = widget.selected
        ? cs.primary.withValues(alpha: .55)
        : widget.unread
            ? cs.primary.withValues(alpha: .24)
            : cs.outlineVariant.withValues(alpha: .55);
    final background = widget.selected
        ? cs.primaryContainer.withValues(alpha: .28)
        : widget.unread
            ? cs.primary.withValues(alpha: .035)
            : _hovered
                ? cs.surfaceContainerHighest.withValues(alpha: .45)
                : cs.surface;

    final timestamp = Text.rich(
      TextSpan(text: widget.timestamp),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
    );
    final timeAndTrailing = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        timestamp,
        if (widget.trailing != null) ...[
          const SizedBox(width: 6),
          widget.trailing!,
        ],
      ],
    );

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(
            maxWidth: HexoraNotificationTokens.maxContentWidth),
        child: Padding(
          padding:
              EdgeInsets.symmetric(horizontal: narrow ? 12 : 16, vertical: 4),
          child: MouseRegion(
            onEnter: (_) => setState(() => _hovered = true),
            onExit: (_) => setState(() => _hovered = false),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              decoration: BoxDecoration(
                color: background,
                borderRadius:
                    BorderRadius.circular(HexoraNotificationTokens.cardRadius),
                border: Border.all(
                    color: borderColor, width: widget.selected ? 1.3 : 1),
              ),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: widget.onTap,
                child: Padding(
                  padding: padding,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: HexoraNotificationTokens.iconBoxSize,
                        height: HexoraNotificationTokens.iconBoxSize,
                        decoration: BoxDecoration(
                          color: widget.iconColor.withValues(alpha: .11),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(widget.icon,
                            size: HexoraNotificationTokens.iconSize,
                            color: widget.iconColor),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: Text(widget.title,
                                      maxLines: narrow ? 2 : 1,
                                      overflow: TextOverflow.ellipsis,
                                      style:
                                          theme.textTheme.titleSmall?.copyWith(
                                        fontWeight: widget.unread
                                            ? FontWeight.w700
                                            : FontWeight.w600,
                                      )),
                                ),
                                if (widget.unread) ...[
                                  const SizedBox(width: 8),
                                  Semantics(
                                    label: Localizations.localeOf(context)
                                                .languageCode ==
                                            'es'
                                        ? 'Sin leer'
                                        : 'Unread',
                                    child: Container(
                                      width: 7,
                                      height: 7,
                                      margin: const EdgeInsets.only(top: 6),
                                      decoration: BoxDecoration(
                                          color: cs.primary,
                                          shape: BoxShape.circle),
                                    ),
                                  ),
                                ],
                                if (!narrow) ...[
                                  const SizedBox(width: 10),
                                  timeAndTrailing,
                                ],
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(widget.description,
                                maxLines: narrow ? 3 : 2,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.bodyMedium
                                    ?.copyWith(color: cs.onSurfaceVariant)),
                            if (widget.metadata.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  children: widget.metadata),
                            ],
                            if (narrow || widget.actions.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  if (narrow) ...[
                                    Expanded(child: timestamp),
                                    if (widget.trailing != null) ...[
                                      const SizedBox(width: 6),
                                      widget.trailing!,
                                    ],
                                  ],
                                  if (widget.actions.isNotEmpty) ...[
                                    if (!narrow) const Spacer(),
                                    if (narrow) const SizedBox(width: 4),
                                    Flexible(
                                      child: Wrap(
                                        alignment: WrapAlignment.end,
                                        spacing: 4,
                                        runSpacing: 4,
                                        children: widget.actions,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class HexoraNotificationTabs extends StatelessWidget
    implements PreferredSizeWidget {
  const HexoraNotificationTabs({
    super.key,
    required this.tabs,
    this.controller,
  });

  final List<Widget> tabs;
  final TabController? controller;

  @override
  Size get preferredSize => const Size.fromHeight(48);

  @override
  Widget build(BuildContext context) => Material(
        color: Colors.transparent,
        child: TabBar(
          controller: controller,
          tabAlignment: TabAlignment.start,
          padding: const EdgeInsets.symmetric(horizontal: 12),
          labelPadding: const EdgeInsets.symmetric(horizontal: 12),
          isScrollable: true,
          dividerColor: Colors.transparent,
          indicatorSize: TabBarIndicatorSize.tab,
          indicator: BoxDecoration(
            color: Theme.of(context).colorScheme.primaryContainer,
            borderRadius: BorderRadius.circular(10),
          ),
          labelColor: Theme.of(context).colorScheme.onPrimaryContainer,
          unselectedLabelColor: Theme.of(context).colorScheme.onSurfaceVariant,
          labelStyle: Theme.of(context)
              .textTheme
              .labelLarge
              ?.copyWith(fontWeight: FontWeight.w700),
          tabs: tabs,
        ),
      );
}

class HexoraNotificationGroupHeader extends StatelessWidget {
  const HexoraNotificationGroupHeader({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(
              maxWidth: HexoraNotificationTokens.maxContentWidth),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(label.toUpperCase(),
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                        fontWeight: FontWeight.w700,
                        letterSpacing: .7,
                      )),
            ),
          ),
        ),
      );
}

enum HexoraNotificationStateKind { loading, empty, error }

class HexoraNotificationState extends StatelessWidget {
  const HexoraNotificationState({
    super.key,
    required this.kind,
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final HexoraNotificationStateKind kind;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final icon = switch (kind) {
      HexoraNotificationStateKind.loading => Icons.notifications_outlined,
      HexoraNotificationStateKind.empty => Icons.notifications_none_rounded,
      HexoraNotificationStateKind.error => Icons.error_outline_rounded,
    };
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (kind == HexoraNotificationStateKind.loading)
              const SizedBox.square(
                  dimension: 32, child: CircularProgressIndicator())
            else
              Icon(icon, size: 40, color: cs.onSurfaceVariant),
            const SizedBox(height: 12),
            Text(message,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyLarge),
            if (onAction != null && actionLabel != null) ...[
              const SizedBox(height: 14),
              TextButton.icon(
                  onPressed: onAction,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}
