import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/activity_analytics_dashboard.dart';

class InsightsInlinePanel extends StatelessWidget {
  const InsightsInlinePanel({super.key, required this.group});

  final Group group;

  @override
  Widget build(BuildContext context) =>
      ActivityAnalyticsDashboard(group: group);
}
