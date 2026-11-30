import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/insights_chat_enums.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/widgets/insights_assistant_sidebar.dart';
import 'package:hexora/theme/colors/app_colors.dart';

/// Keeps the AI assistant's workspace navigation visible while premium access
/// is unavailable. The request surface replaces only the assistant content.
class InsightsChatRestrictedWorkspace extends StatefulWidget {
  const InsightsChatRestrictedWorkspace({
    super.key,
    required this.requestContent,
  });

  final Widget requestContent;

  @override
  State<InsightsChatRestrictedWorkspace> createState() =>
      _InsightsChatRestrictedWorkspaceState();
}

class _InsightsChatRestrictedWorkspaceState
    extends State<InsightsChatRestrictedWorkspace> {
  bool _collapsed = false;

  @override
  Widget build(BuildContext context) {
    final isSpanish = Localizations.localeOf(context).languageCode == 'es';
    final theme = Theme.of(context);
    final background = theme.brightness == Brightness.dark
        ? theme.scaffoldBackgroundColor
        : AppColors.workspaceCanvas;
    final chrome = WorkspaceTabChromeScope.maybeOf(context);
    final requestPane = chrome == null
        ? widget.requestContent
        : WorkspaceChromeFrame(
            tabBar: chrome.active ? chrome.tabBarBuilder(context) : null,
            bodyPadding: const EdgeInsets.only(top: 10, bottom: 12),
            child: widget.requestContent,
          );

    return ColoredBox(
      key: const ValueKey('restricted-ai-chat-workspace'),
      color: background,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final showAssistantMenu = constraints.maxWidth >= 1180;
          if (!showAssistantMenu) return requestPane;
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              InsightsAssistantSidebar(
                isSpanish: isSpanish,
                collapsed: _collapsed,
                days: 30,
                mode: InsightsResponseMode.auto,
                sending: false,
                enabled: false,
                onToggleCollapsed: () =>
                    setState(() => _collapsed = !_collapsed),
                onNewConversation: _noop,
                onCurrentConversation: _noop,
                onHistory: _noop,
                onResetConversation: _noop,
                onContext: _noop,
                onModeChanged: _noopMode,
                onVisitGuide: _noop,
                onInformation: _noop,
              ),
              Expanded(child: requestPane),
            ],
          );
        },
      ),
    );
  }

  static void _noop() {}

  static void _noopMode(InsightsResponseMode _) {}
}
