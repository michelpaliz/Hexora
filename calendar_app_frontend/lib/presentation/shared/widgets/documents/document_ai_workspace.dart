import 'package:flutter/material.dart';
import '../chat/hexora_chat_style.dart';

/// Common chat/draft navigation, independent of document models and operations.
class DocumentAiWorkspace extends StatelessWidget {
  const DocumentAiWorkspace(
      {super.key,
      required this.chat,
      required this.draft,
      required this.lineCount,
      this.tabController,
      this.collapsed = false,
      this.onExpand,
      this.unseenUpdate = false});
  final Widget chat;
  final Widget draft;
  final int lineCount;
  final TabController? tabController;
  final bool collapsed;
  final VoidCallback? onExpand;
  final bool unseenUpdate;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final es = Localizations.localeOf(context).languageCode == 'es';
    final conversation =
        ColoredBox(color: HexoraChatStyle.canvas(context), child: chat);
    final proposal = HexoraProposalSurface(child: draft);
    return LayoutBuilder(builder: (context, constraints) {
      if (constraints.maxWidth >= 980) {
        return Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Expanded(
              flex: lineCount > 0 && !collapsed ? 2 : 1, child: conversation),
          if (lineCount > 0) ...[
            VerticalDivider(
                width: 13,
                thickness: 1,
                color: cs.outlineVariant.withValues(alpha: .55)),
            if (collapsed)
              SizedBox(
                  width: 42,
                  child: Align(
                      alignment: Alignment.topCenter,
                      child: IconButton.filledTonal(
                          tooltip: es ? 'Mostrar borrador' : 'Show draft',
                          onPressed: onExpand,
                          icon: const Icon(Icons.chevron_left_rounded,
                              size: 19))))
            else
              Expanded(flex: 3, child: proposal),
          ],
        ]);
      }
      final content = Column(children: [
        SizedBox(
            height: 38,
            child: TabBar(
              controller: tabController,
              dividerColor: Colors.transparent,
              tabAlignment: TabAlignment.center,
              isScrollable: true,
              labelPadding: const EdgeInsets.symmetric(horizontal: 14),
              tabs: [
                Tab(
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.chat_bubble_outline_rounded, size: 17),
                  const SizedBox(width: 6),
                  Text(es ? 'Conversación' : 'Conversation'),
                ])),
                Tab(
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.receipt_long_outlined, size: 17),
                  const SizedBox(width: 6),
                  Text(es ? 'Borrador' : 'Draft'),
                  if (lineCount > 0) ...[
                    const SizedBox(width: 6),
                    Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 6, vertical: 1),
                        decoration: BoxDecoration(
                            color: unseenUpdate
                                ? cs.primary
                                : cs.surfaceContainerHighest,
                            borderRadius: BorderRadius.circular(999)),
                        child: Text('$lineCount',
                            style: Theme.of(context)
                                .textTheme
                                .labelSmall
                                ?.copyWith(
                                    color: unseenUpdate
                                        ? cs.onPrimary
                                        : cs.onSurfaceVariant,
                                    fontWeight: FontWeight.w800))),
                  ],
                ])),
              ],
            )),
        const SizedBox(height: 4),
        Expanded(
            child: TabBarView(
                controller: tabController, children: [conversation, proposal])),
      ]);
      return tabController == null
          ? DefaultTabController(length: 2, child: content)
          : content;
    });
  }
}
