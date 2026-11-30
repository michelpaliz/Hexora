// routes.dart

import 'package:flutter/material.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/routes/group_route_recovery.dart';
import 'package:hexora/presentation/routes/calendar/group_calendar_loader.dart';
import 'package:hexora/presentation/screens/home/home_page/home_page.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/group_dashboard.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/header/header_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/enable_banking_callback_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/enable_banking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/statements/analytics/statements_analytics_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/expenses/gastos_module_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/group_insights_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/members/presentation/screen/group_members_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/notifications/group_notifications_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/services_clients_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/expenses/ocr/expense_ocr_reprocess_results_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/recurring_invoices_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/workers_hub_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/quick_notes/quick_notes_board_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/create_worker/form/create_worker_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/create_time_entry_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/worker_time_tracking_screen.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/create_edit/models/create_group_data.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/create_edit/models/edit_group_data.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/group-settings/group_settings.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/show-groups/group_profile/dialog_choosement/action/edit_group_arg.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/show-groups/group_screen/group_list_section.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_screen.dart';
import 'package:hexora/presentation/screens/events/screens/actions/edit_screen/screen/edit_event_screen.dart';
import 'package:hexora/presentation/screens/events/screens/event_screen/event_detail/event_detail_screen.dart';
import 'package:hexora/presentation/screens/auth/download_app/download_app_view.dart';
import 'package:hexora/presentation/screens/auth/forgot_password.dart';
import 'package:hexora/presentation/screens/auth/login/form/login_view.dart';
import 'package:hexora/presentation/screens/auth/reset_password/reset_password_screen.dart';
import 'package:hexora/presentation/screens/auth/register/ui/register_view.dart';
import 'package:hexora/presentation/screens/auth/verify_email/verify_email_view.dart';
import 'package:hexora/presentation/screens/auth/verify_email/verify_success_view.dart';
import 'package:hexora/presentation/screens/notifications/show-notifications/show_notifications.dart';
import 'package:hexora/presentation/screens/invitations/invitation_link_screen.dart';
import 'package:hexora/presentation/screens/agenda/agenda_screen.dart';
import 'package:hexora/presentation/screens/profile/edit/profile_edit_screen.dart';
import 'package:hexora/presentation/screens/profile/view/profile_view_screen.dart';
import 'package:hexora/presentation/screens/settings/screens/settings.dart';
import 'package:hexora/presentation/screens/preferences/user_preferences_screen.dart';
import 'package:hexora/presentation/screens/home/dashboard_preview/dashboard_preview_screen.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_screen.dart';
import 'package:hexora/presentation/screens/announcements/announcements_screen.dart';

final Map<String, WidgetBuilder> routes = {
  AppRoutes.settings: (context) => const Settings(),
  AppRoutes.preferences: (context) => const UserPreferencesScreen(),
  AppRoutes.dashboardPreview: (context) => const DashboardPreviewScreen(),
  AppRoutes.upgradePremium: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    return PremiumPlansScreen(group: group);
  },
  AppRoutes.announcements: (context) => const AnnouncementsScreen(),
  AppRoutes.loginRoute: (context) => const LoginView(),
  AppRoutes.registerRoute: (context) => const RegisterView(),
  AppRoutes.invitation: (context) => InvitationLinkScreen.fromRoute(context),
  AppRoutes.forgotPasswordRoute: (context) => const ForgotPasswordScreen(),
  AppRoutes.resetPasswordRoute: (context) => ResetPasswordScreen(
        initialToken: _routeToken(context),
      ),
  // Older reset emails use /password-recovery. Keep it as the forgot form
  // when opened directly, but show the reset form when a token is present.
  AppRoutes.passwordRecoveryRoute: (context) {
    final token = _routeToken(context);
    return token == null
        ? const ForgotPasswordScreen()
        : ResetPasswordScreen(initialToken: token);
  },
  AppRoutes.verifyEmailRoute: (context) => const VerifyEmailView(),
  AppRoutes.verifyEmailSuccessRoute: (context) =>
      const VerifyEmailSuccessView(),
  AppRoutes.downloadApp: (context) => const DownloadAppView(),
  AppRoutes.downloadAppShort: (context) => const DownloadAppView(),
  AppRoutes.enableBanking: (context) => EnableBankingScreen.fromRoute(context),
  AppRoutes.enableBankingCallback: (context) =>
      const EnableBankingCallbackScreen(),
  AppRoutes.statementsAnalytics: (context) => const StatementsAnalyticsScreen(),
  AppRoutes.groupDashboard: (context) {
    final arguments = ModalRoute.of(context)?.settings.arguments;
    final mappedGroup = arguments is Map ? arguments['group'] : null;
    final group = arguments is Group
        ? arguments
        : mappedGroup is Group
            ? mappedGroup
            : null;
    final onboardingRole = arguments is Map
        ? arguments['invitationOnboardingRole']?.toString()
        : null;
    final initialSection =
        arguments is Map ? arguments['initialSection']?.toString() : null;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupDashboard);
    return GroupDashboard(
      group: group,
      invitationOnboardingRole: onboardingRole,
      initialSection: initialSection,
      initialPremiumFeatures:
          arguments is Map && arguments['initialPremiumFeatures'] == true,
    );
  },

  AppRoutes.groupInsights: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupInsights);
    return GroupInsightsScreen(group: group);
  },
  AppRoutes.groupQuickNotes: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null) {
      return const GroupRouteRecovery(routeName: AppRoutes.groupQuickNotes);
    }
    return QuickNotesBoardScreen(group: group);
  },

  // AppRoutes.showGroups: (context) => GroupListSection(),

  AppRoutes.showGroups: (context) => const GroupListSection(fullPage: true),

  AppRoutes.editEvent: (context) {
    final event = ModalRoute.of(context)?.settings.arguments as Event?;
    return event != null
        ? EditEventScreen(event: event)
        : const MissingRouteDataScreen();
  },

  AppRoutes.createGroupData: (context) => const CreateGroupData(),
  AppRoutes.showNotifications: (context) {
    final user = ModalRoute.of(context)?.settings.arguments as User?;
    return user != null
        ? ShowNotifications(user: user)
        : const MissingRouteDataScreen();
  },
  AppRoutes.groupNotifications: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    return group != null
        ? GroupNotificationsScreen(group: group)
        : const GroupRouteRecovery(routeName: AppRoutes.groupNotifications);
  },
  AppRoutes.expenseOcrReprocessResults: (context) {
    final args = ModalRoute.of(context)?.settings.arguments;
    if (args is ExpenseOcrReprocessResultsArgs) {
      return ExpenseOcrReprocessResultsScreen(
        groupId: args.groupId,
        jobId: args.jobId,
      );
    }
    if (args is Map) {
      final groupId = (args['groupId'] ?? '').toString();
      final jobId = (args['jobId'] ?? '').toString();
      if (groupId.isEmpty || jobId.isEmpty)
        return const MissingRouteDataScreen();
      return ExpenseOcrReprocessResultsScreen(groupId: groupId, jobId: jobId);
    }
    return const MissingRouteDataScreen();
  },
  AppRoutes.groupCalendar: (context) {
    final args = ModalRoute.of(context)?.settings.arguments;
    return args == null
        ? const GroupRouteRecovery(routeName: AppRoutes.groupCalendar)
        : GroupCalendarLoader(args: args);
  },

  AppRoutes.addEvent: (context) {
    final group = ModalRoute.of(context)!.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.addEvent);
    return AddEventScreen(group: group);
  },
  AppRoutes.eventDetail: (context) {
    final event = ModalRoute.of(context)?.settings.arguments as Event?;
    return event != null
        ? EventDetailScreen(event: event)
        : const MissingRouteDataScreen();
  },
  AppRoutes.editGroupData: (context) {
    final args = ModalRoute.of(context)?.settings.arguments;
    if (args is! EditGroupArguments) return const MissingRouteDataScreen();
    return EditGroupData(group: args.group, users: args.users);
  },
  AppRoutes.homePage: (context) => const HomePage(),
  AppRoutes.groupSettings: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    return group != null
        ? GroupSettings(group: group)
        : const GroupRouteRecovery(routeName: AppRoutes.groupSettings);
  },
  AppRoutes.groupServicesClients: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(
          routeName: AppRoutes.groupServicesClients);
    return ServicesClientsScreen(group: group);
  },
  AppRoutes.groupIncome: (context) {
    final args = ModalRoute.of(context)?.settings.arguments;
    Group? group;
    String? initialMenu;
    String? initialInvoiceId;
    String? initialReceiptId;
    String? initialBudgetId;
    if (args is Group) {
      group = args;
    } else if (args is GroupInvoicesRouteArgs) {
      group = args.group;
      initialMenu = args.initialMenu;
      initialInvoiceId = args.initialInvoiceId;
      initialReceiptId = args.initialReceiptId;
      initialBudgetId = args.initialBudgetId;
    } else if (args is Map) {
      group = args['group'] as Group?;
      initialMenu = args['initialMenu']?.toString();
      initialInvoiceId = args['initialInvoiceId']?.toString();
      initialReceiptId = args['initialReceiptId']?.toString();
      initialBudgetId = args['initialBudgetId']?.toString();
    }
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupIncome);
    return GroupInvoicesScreen(
      group: group,
      initialMenu: initialMenu,
      initialInvoiceId: initialInvoiceId,
      initialReceiptId: initialReceiptId,
      initialBudgetId: initialBudgetId,
    );
  },
  AppRoutes.groupInvoices: (context) {
    final args = ModalRoute.of(context)?.settings.arguments;
    Group? group;
    String? initialMenu;
    String? initialInvoiceId;
    String? initialReceiptId;
    String? initialBudgetId;
    if (args is Group) {
      group = args;
    } else if (args is GroupInvoicesRouteArgs) {
      group = args.group;
      initialMenu = args.initialMenu;
      initialInvoiceId = args.initialInvoiceId;
      initialReceiptId = args.initialReceiptId;
      initialBudgetId = args.initialBudgetId;
    } else if (args is Map) {
      group = args['group'] as Group?;
      initialMenu = args['initialMenu']?.toString();
      initialInvoiceId = args['initialInvoiceId']?.toString();
      initialReceiptId = args['initialReceiptId']?.toString();
      initialBudgetId = args['initialBudgetId']?.toString();
    }
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupInvoices);
    return GroupInvoicesScreen(
      group: group,
      initialMenu: initialMenu,
      initialInvoiceId: initialInvoiceId,
      initialReceiptId: initialReceiptId,
      initialBudgetId: initialBudgetId,
    );
  },
  AppRoutes.groupExpenses: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupExpenses);
    return GastosModuleScreen(group: group);
  },
  AppRoutes.recurringInvoices: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.recurringInvoices);
    return RecurringInvoicesScreen(group: group);
  },
  AppRoutes.agenda: (context) {
    final group = ModalRoute.of(context)?.settings.arguments;
    return AgendaScreen(
      groupId: group is Group ? group.id : null,
      groupName: group is Group ? group.name : null,
      group: group is Group ? group : null,
    );
  },

  // NEW: Profile details (read-only / pretty view)
  AppRoutes.profileDetails: (_) => const ProfileViewScreen(),

  // Existing edit profile screen
  AppRoutes.profile: (_) => const ProfileEditScreen(),

  AppRoutes.groupMembers: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupMembers);
    return GroupMembersScreen(group: group);
  },
  AppRoutes.groupTimeTracking: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.groupTimeTracking);
    return WorkersHubScreen(group: group);
  },
  AppRoutes.headerSection: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    return group != null
        ? GroupHeaderScreen(group: group)
        : const GroupRouteRecovery(routeName: AppRoutes.headerSection);
  },
  AppRoutes.createWorker: (context) {
    final group = ModalRoute.of(context)?.settings.arguments as Group?;
    if (group == null)
      return const GroupRouteRecovery(routeName: AppRoutes.createWorker);
    return CreateWorkerScreen(group: group);
  },
  AppRoutes.createTimeEntry: (context) {
    final args =
        ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
    if (args == null) return const MissingRouteDataScreen();
    final group = args['group'] as Group;
    final workers = args['workers'] as List<Worker>;
    final fixedWorker = args['fixedWorker'] as Worker?;
    return CreateTimeEntryScreen(
      group: group,
      workers: workers,
      fixedWorker: fixedWorker,
    );
  },
  AppRoutes.workerTimeTracking: (context) {
    final args =
        ModalRoute.of(context)?.settings.arguments as Map<String, dynamic>?;
    if (args == null) return const MissingRouteDataScreen();
    final group = args['group'] as Group;
    final worker = args['worker'] as Worker;
    return WorkerTimeTrackingScreen(group: group, worker: worker);
  },
};

String? _routeToken(BuildContext context) {
  final routeName = ModalRoute.of(context)?.settings.name;
  final routeUri = routeName == null ? null : Uri.tryParse(routeName);
  final token =
      routeUri?.queryParameters['token'] ?? Uri.base.queryParameters['token'];
  final trimmed = token?.trim();
  return trimmed == null || trimmed.isEmpty ? null : trimmed;
}
