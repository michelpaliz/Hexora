import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:provider/provider.dart';

/// Opens the single business-scoped Plans and Premium destination.
///
/// Inside a business workspace this activates its existing Chrome-style tab.
/// From Home or a standalone settings route it enters that business workspace
/// with the same destination requested, preserving restored workspace tabs.
Future<void> openPremiumPlans(
  BuildContext context, {
  required Group group,
  bool showFeatures = false,
}) async {
  final dashboard = context.read<GroupDashboardState?>();
  if (dashboard != null && dashboard.group.id == group.id) {
    dashboard.openPremiumPlans(showFeatures: showFeatures);
    return;
  }

  final groupDomain = context.read<GroupDomain?>();
  if (groupDomain != null) groupDomain.currentGroup = group;
  await Navigator.of(context).pushNamed(
    AppRoutes.groupDashboard,
    arguments: <String, Object>{
      'group': group,
      'initialSection': Sections.premiumPlans,
      'initialPremiumFeatures': showFeatures,
    },
  );
}
