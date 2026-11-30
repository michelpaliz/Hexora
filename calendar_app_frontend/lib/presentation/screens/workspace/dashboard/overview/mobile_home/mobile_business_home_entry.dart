import 'package:flutter/material.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/widgets/home_calendar_preview.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/presentation/screens/workspace/sections/private_documents/private_document_vault_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/undone_events/group_undone_events_section.dart';

import 'mobile_business_home.dart';
import 'mobile_business_info_page.dart';

/// Connects the unified mobile Home to the existing dashboard state, routes
/// and permission-checked navigation actions.
Widget buildMobileBusinessHome(
  BuildContext context,
  GroupDashboardState state,
) {
  final group = state.group;
  final user = state.user!;
  final role = state.role!;
  final name = user.name.trim().isNotEmpty ? user.name : user.userName;

  void pushPage(WidgetBuilder builder) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: builder));

  final actions = MobileHomeActions(
    openSection: state.openSection,
    openInvoicesMenu: (menu) => state.openInvoicesWorkspace(initialMenu: menu),
    openInvoice: (id) => state.openInvoicesWorkspace(
      initialMenu: 'invoices_issued',
      initialInvoiceId: id,
    ),
    openQuickNotes: () => Navigator.of(context)
        .pushNamed(AppRoutes.groupQuickNotes, arguments: group),
    openBusinessInfo: () => pushPage(
      (routeContext) => MobileBusinessInfoPage(
        group: state.group,
        user: user,
        role: role,
        fetchReadSas: state.fetchReadSas,
        onOpenProfile: () {
          Navigator.of(routeContext).pop();
          state.openSection(Sections.profile);
        },
        onGroupChanged: state.updateGroup,
      ),
    ),
    openBillingProfile: () =>
        state.openInvoicesWorkspace(initialMenu: 'billing_profile'),
    openPremiumPlans: state.openPremiumPlans,
    openDocuments: () => pushPage(
      (_) => PrivateDocumentVaultScreen(group: state.group),
    ),
    askHexora: (text) => state.askHexoraFromHome(text, const []),
    openAssistant: () => state.selectSection(Sections.chat),
  );

  return MobileBusinessHome(
    key: ValueKey('mobile-business-home-${group.id}'),
    group: group,
    userName: name,
    actions: actions,
    agendaBuilder: (context) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        HomeCalendarPreview(
          key: ValueKey('mobile-home-calendar-${group.id}'),
          groupId: group.id,
          role: role,
          currentUserId: user.id,
          compact: true,
          onOpenCalendar: () => state.openSection(Sections.calendar),
        ),
        const SizedBox(height: 6),
        Divider(
          height: 1,
          color: Theme.of(context).colorScheme.outlineVariant.withValues(
                alpha: .45,
              ),
        ),
        GroupUndoneEventsSection(
          group: group,
          user: user,
          role: role,
          compact: true,
          onSeeAll: () => state.openSection(Sections.undone),
        ),
      ],
    ),
  );
}
