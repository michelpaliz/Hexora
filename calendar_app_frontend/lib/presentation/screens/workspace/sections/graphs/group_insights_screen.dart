import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/activity_analytics_dashboard.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/theme/colors/app_colors.dart';

class GroupInsightsScreen extends StatelessWidget {
  const GroupInsightsScreen({super.key, required this.group});

  final Group group;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: theme.brightness == Brightness.dark
          ? theme.scaffoldBackgroundColor
          : AppColors.workspaceCanvas,
      appBar: SectionAppBar(
        title: AppLocalizations.of(context)!.activityAnalyticsTitle,
      ),
      body: ActivityAnalyticsDashboard(
        group: group,
        showPageHeader: false,
      ),
    );
  }
}
