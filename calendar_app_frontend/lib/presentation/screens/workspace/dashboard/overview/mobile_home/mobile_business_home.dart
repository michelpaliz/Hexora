import 'package:flutter/material.dart';
import 'package:hexora/models/documents/private_document.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';

import 'business_home_data.dart';
import 'mobile_home_sections.dart';

/// Independent sections of the unified mobile business Home.
///
/// The screen renders whatever order it is given, so future versions can
/// reorder, hide or role-tailor sections without touching section widgets.
enum MobileHomeSection {
  greeting,
  stats,
  quickActions,
  agenda,
  assistant,
  finance,
  tools,
  activity,
  documents,
}

const List<MobileHomeSection> kDefaultMobileHomeSections = [
  MobileHomeSection.greeting,
  MobileHomeSection.stats,
  MobileHomeSection.quickActions,
  MobileHomeSection.agenda,
  MobileHomeSection.assistant,
  MobileHomeSection.finance,
  MobileHomeSection.tools,
  MobileHomeSection.activity,
  MobileHomeSection.documents,
];

/// Navigation callbacks the Home uses. Every callback routes through the
/// existing dashboard actions, so permission checks stay where they are.
class MobileHomeActions {
  const MobileHomeActions({
    required this.openSection,
    required this.openInvoicesMenu,
    this.openInvoice,
    this.openQuickNotes,
    this.openBusinessInfo,
    this.openBillingProfile,
    this.openPremiumPlans,
    this.openDocuments,
    this.askHexora,
    this.openAssistant,
  });

  final ValueChanged<String> openSection;
  final ValueChanged<String> openInvoicesMenu;
  final ValueChanged<String>? openInvoice;
  final VoidCallback? openQuickNotes;
  final VoidCallback? openBusinessInfo;
  final VoidCallback? openBillingProfile;
  final VoidCallback? openPremiumPlans;
  final VoidCallback? openDocuments;

  /// Null when the AI assistant is unavailable for this user.
  final ValueChanged<String>? askHexora;
  final VoidCallback? openAssistant;
}

/// The single mobile Home for business administrators. It combines the
/// business metrics of the desktop dashboard with the operational agenda and
/// module directory of the former native mobile dashboard.
class MobileBusinessHome extends StatefulWidget {
  const MobileBusinessHome({
    super.key,
    required this.group,
    required this.userName,
    required this.actions,
    required this.agendaBuilder,
    this.dataSource,
    this.sections = kDefaultMobileHomeSections,
    this.clock,
  });

  final Group group;
  final String userName;
  final MobileHomeActions actions;

  /// Builds the agenda body (week strip, events and pending counter).
  final WidgetBuilder agendaBuilder;
  final BusinessHomeDataSource? dataSource;
  final List<MobileHomeSection> sections;
  final DateTime Function()? clock;

  @override
  State<MobileBusinessHome> createState() => _MobileBusinessHomeState();
}

class _MobileBusinessHomeState extends State<MobileBusinessHome> {
  late BusinessHomeDataSource _source;
  late Future<BusinessHomeSummary> _summary;
  late Future<BusinessFinanceSnapshot> _finance;
  late Future<List<PrivateDocument>> _documents;
  int _agendaRevision = 0;

  @override
  void initState() {
    super.initState();
    _source = widget.dataSource ?? ApiBusinessHomeDataSource();
    _load();
  }

  @override
  void didUpdateWidget(covariant MobileBusinessHome oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.dataSource != widget.dataSource) {
      _source = widget.dataSource ?? ApiBusinessHomeDataSource();
    }
    if (oldWidget.group.id != widget.group.id) _load();
  }

  void _load() {
    final id = widget.group.id;
    // Each section owns its future, so a slow source never blocks the page.
    _summary = _source.loadSummary(id);
    _finance = _source.loadMonthFinance(id, now: widget.clock?.call());
    _documents = _source.loadRecentDocuments(id);
  }

  Future<void> _refresh() async {
    setState(() {
      _load();
      _agendaRevision++;
    });
    await Future.wait<Object?>([
      _summary.then<Object?>((v) => v, onError: (_) => null),
      _finance.then<Object?>((v) => v, onError: (_) => null),
    ]);
  }

  Widget? _section(MobileHomeSection section) {
    final actions = widget.actions;
    return switch (section) {
      MobileHomeSection.greeting => MobileHomeGreeting(
          userName: widget.userName,
          now: widget.clock?.call(),
        ),
      MobileHomeSection.stats => MobileHomeStatsGrid(
          summary: _summary,
          onOpenSection: actions.openSection,
        ),
      MobileHomeSection.quickActions => MobileHomeQuickActions(
          actions: defaultMobileQuickActions(actions),
        ),
      MobileHomeSection.agenda => MobileHomeAgendaCard(
          key: ValueKey('mobile-home-agenda-$_agendaRevision'),
          onOpenCalendar: () => actions.openSection(Sections.calendar),
          child: Builder(builder: widget.agendaBuilder),
        ),
      MobileHomeSection.assistant => actions.askHexora == null
          ? null
          : MobileHomeAssistantCard(
              onSubmit: actions.askHexora!,
              onOpenAssistant: actions.openAssistant,
            ),
      MobileHomeSection.finance => MobileHomeFinanceCard(
          finance: _finance,
          summary: _summary,
          onOpenSection: actions.openSection,
        ),
      MobileHomeSection.tools => MobileHomeToolsSection(actions: actions),
      MobileHomeSection.activity => MobileHomeRecentActivity(
          summary: _summary,
          onOpenInvoice: actions.openInvoice,
          onViewAll: () => actions.openSection(Sections.invoices),
        ),
      MobileHomeSection.documents => MobileHomeRecentDocuments(
          documents: _documents,
          onViewAll: actions.openDocuments,
        ),
    };
  }

  @override
  Widget build(BuildContext context) {
    final children = <Widget>[];
    for (final section in widget.sections) {
      final child = _section(section);
      if (child == null) continue;
      if (children.isNotEmpty) {
        children.add(SizedBox(
          height: section == MobileHomeSection.stats ? 10 : 16,
        ));
      }
      children.add(KeyedSubtree(
        key: ValueKey('mobile-home-section-${section.name}'),
        child: child,
      ));
    }
    return RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        key: const ValueKey('mobile-business-home'),
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        children: children,
      ),
    );
  }
}
