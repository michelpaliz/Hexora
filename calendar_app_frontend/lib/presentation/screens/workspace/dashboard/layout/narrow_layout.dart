import 'package:hexora/presentation/screens/agenda/agenda_screen.dart';
import 'package:hexora/presentation/screens/home/dashboard_preview/dashboard_preview_screen.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/layout/group_dashboard_content.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/group_dashboard_right_panel.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/enable_banking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/expenses/gastos_module_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/presupuestos_module_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/quick_notes/quick_notes_board_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/mail/mail_console_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/maps/client_map_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/telegram/telegram_section_screen.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_screen.dart';
import 'package:hexora/presentation/shared/widgets/hexora_menu_content_transition.dart';

import '../navigation/dashboard_sections.dart';
import '../state/group_dashboard_state.dart';

class NarrowLayout extends StatelessWidget {
  final GroupDashboardState state;
  const NarrowLayout({super.key, required this.state});

  @override
  Widget build(BuildContext context) {
    // Avoid rendering permission-dependent navigation/content while the
    // dashboard session is still being resolved on a cold entry.
    if (state.isLoading) {
      return ColoredBox(
        color: state.backdrop,
        child: const Center(child: CircularProgressIndicator()),
      );
    }
    Widget child;
    switch (state.activeSection) {
      case Sections.home:
        child = DashboardPreviewScreen(
          embedded: true,
          onOpenSection: state.openSection,
          onOpenBillingProfile: () =>
              state.openInvoicesWorkspace(initialMenu: 'billing_profile'),
          onOpenPremiumPlans: state.openPremiumPlans,
          onAskHexora: state.canSeeAdmin ? state.askHexoraFromHome : null,
          onOpenAssistant:
              state.canSeeAdmin ? () => state.openSection(Sections.chat) : null,
        );
        break;
      case Sections.agenda:
        child = AgendaScreen(
          groupId: state.group.id,
          embedded: true,
          onOpenCalendar: () => state.openSection(Sections.calendar),
        );
        break;
      case Sections.invoices:
        child = GroupInvoicesScreen(
          key: ValueKey(
            'group-invoices-${state.group.id}-${state.invoicesNavigationRevision}',
          ),
          group: state.group,
          embedded: true,
          initialMenu: state.invoicesInitialMenu,
          initialInvoiceId: state.invoicesInitialInvoiceId,
          initialReceiptId: state.invoicesInitialReceiptId,
          initialBudgetId: state.invoicesInitialBudgetId,
        );
        break;
      case Sections.budgets:
        child = PresupuestosModuleScreen(
          group: state.group,
          embedded: true,
        );
        break;
      case Sections.expenses:
        child = GastosModuleScreen(
          group: state.group,
          embedded: true,
        );
        break;
      case Sections.enableBanking:
        child = EnableBankingScreen(
          group: state.group,
          embedded: true,
        );
        break;
      case Sections.emails:
        child = MailConsoleScreen(
          group: state.group,
          embedded: true,
        );
        break;
      case Sections.premiumPlans:
        child = PremiumPlansScreen(
          group: state.group,
          embedded: true,
          onOpenFeature: state.openSection,
        );
        break;
      case Sections.telegram:
        child = const TelegramSectionScreen();
        break;
      case Sections.maps:
        child = ClientMapScreen(
          group: state.group,
          embedded: true,
          canEdit: state.canSeeAdmin,
        );
        break;
      case Sections.quickNotes:
        child = QuickNotesBoardScreen(group: state.group, embedded: true);
        break;
      case Sections.chat:
      case Sections.businessChat:
      case Sections.notifications:
      case Sections.settings:
      case Sections.members:
      case Sections.services:
      case Sections.insights:
      case Sections.workers:
      case Sections.undone:
      case Sections.profile:
      case Sections.editGroup:
        child = GroupDashboardRightPanel(
          activeAnchor: state.activeSection,
          counts: state.counts,
          group: state.group,
          user: state.user,
          role: state.role,
          fetchReadSas: state.fetchReadSas,
          usersInGroup: const [],
          onOpenCalendar: () => state.openSection(Sections.calendar),
          onOpenNotifications: () => state.openSection(Sections.notifications),
          onOpenSettings: () => state.openSection(Sections.settings),
        );
        break;
      default:
        child = state.dashboardBody;
    }

    return GroupDashboardContent(
      panelBg: state.backdrop,
      child: HexoraMenuContentTransition.module(
        transitionKey: state.activeSection,
        child: KeyedSubtree(
          key: ValueKey(
            'mobile-workspace-${state.group.id}-${state.activeSection}',
          ),
          child: child,
        ),
      ),
    );
  }
}
