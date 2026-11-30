import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/groups/group_subscription.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

class PremiumPlansScreen extends StatefulWidget {
  const PremiumPlansScreen({
    super.key,
    this.group,
    this.embedded = false,
    this.onOpenFeature,
    this.initialTab = 0,
    this.navigationRevision = 0,
  });

  final Group? group;
  final bool embedded;
  final int initialTab;
  final int navigationRevision;
  final ValueChanged<String>? onOpenFeature;

  @override
  State<PremiumPlansScreen> createState() => _PremiumPlansScreenState();
}

class _PremiumPlansScreenState extends State<PremiumPlansScreen> {
  late int _tab = widget.initialTab;

  @override
  void didUpdateWidget(covariant PremiumPlansScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTab != widget.initialTab ||
        oldWidget.navigationRevision != widget.navigationRevision) {
      _tab = widget.initialTab;
    }
  }

  /// Requests sent in this session, kept per business so switching the
  /// selected business never shows another business's pending state.
  final Map<String, Set<PremiumFeatureRequest>> _pendingByGroup = {};

  Group? _selectedGroup(BuildContext context) {
    final dashboard = context.watch<GroupDashboardState?>();
    if (dashboard != null &&
        (widget.group == null || dashboard.group.id == widget.group!.id)) {
      return dashboard.group;
    }
    final current = context.watch<GroupDomain?>()?.currentGroup;
    if (widget.group == null) return current;
    if (current?.id == widget.group!.id) return current;
    return widget.group;
  }

  Future<void> _request(
    Group group,
    PremiumFeatureRequest feature,
  ) async {
    var sentDuringDialog = false;
    final result = await showPremiumFeatureRequestDialog(
      context,
      group: group,
      feature: feature,
      showPlansAction: false,
      onRequestSent: () => sentDuringDialog = true,
    );
    if ((result == true || sentDuringDialog) && mounted) {
      setState(
        () => _pendingByGroup.putIfAbsent(group.id, () => {}).add(feature),
      );
    }
  }

  void _manage(PremiumFeatureRequest feature) {
    final section = switch (feature) {
      PremiumFeatureRequest.email => Sections.emails,
      PremiumFeatureRequest.banking ||
      PremiumFeatureRequest.bankAutomation =>
        Sections.enableBanking,
      PremiumFeatureRequest.aiChat => Sections.chat,
      PremiumFeatureRequest.routeOptimization => Sections.maps,
    };
    widget.onOpenFeature?.call(section);
  }

  Future<void> _contactSupport() async {
    final uri = Uri(scheme: 'mailto', path: 'billing@hexora.dev');
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (opened || !mounted) return;
    final es = Localizations.localeOf(context).languageCode == 'es';
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(es
          ? 'No se pudo abrir la aplicación de correo.'
          : 'Could not open the email application.'),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final group = _selectedGroup(context);
    final es = Localizations.localeOf(context).languageCode == 'es';
    final desktop = MediaQuery.sizeOf(context).width >= 760;
    final scaffolded = !widget.embedded && !desktop;
    final body = ColoredBox(
      color: Theme.of(context).brightness == Brightness.light
          ? AppColors.workspaceCanvas
          : Theme.of(context).scaffoldBackgroundColor,
      child: group == null
          ? _MissingBusiness(isEs: es)
          : _PlansBody(
              group: group,
              isEs: es,
              tab: _tab,
              showTitle: !scaffolded,
              pending: _pendingByGroup[group.id] ?? const {},
              onTabChanged: (value) => setState(() => _tab = value),
              onRequest: (feature) => _request(group, feature),
              onManage: widget.onOpenFeature == null ? null : _manage,
              onContactSupport: _contactSupport,
            ),
    );

    if (!scaffolded) return body;
    return Scaffold(
      appBar:
          AppBar(title: Text(es ? 'Planes y Premium' : 'Plans and Premium')),
      body: body,
    );
  }
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

const double _contentMaxWidth = 1120;
const double _gap = 16;

class _PlansBody extends StatelessWidget {
  const _PlansBody({
    required this.group,
    required this.isEs,
    required this.tab,
    required this.showTitle,
    required this.pending,
    required this.onTabChanged,
    required this.onRequest,
    required this.onManage,
    required this.onContactSupport,
  });

  final Group group;
  final bool isEs;
  final int tab;
  final bool showTitle;
  final Set<PremiumFeatureRequest> pending;
  final ValueChanged<int> onTabChanged;
  final ValueChanged<PremiumFeatureRequest> onRequest;
  final ValueChanged<PremiumFeatureRequest>? onManage;
  final VoidCallback onContactSupport;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
          decoration: BoxDecoration(
            color: cs.surface,
            border: Border(bottom: BorderSide(color: cs.outlineVariant)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 12,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (showTitle)
                    Text(
                      isEs ? 'Planes y Premium' : 'Plans and Premium',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  _BusinessChip(group: group),
                ],
              ),
              const SizedBox(height: 6),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _TextTab(
                      key: const ValueKey('premium-plans-tab-plan'),
                      label: isEs ? 'Mi plan' : 'My plan',
                      selected: tab == 0,
                      onTap: () => onTabChanged(0),
                    ),
                    const SizedBox(width: 22),
                    _TextTab(
                      key: const ValueKey('premium-plans-tab-premium'),
                      label: isEs ? 'Funciones Premium' : 'Premium features',
                      selected: tab == 1,
                      onTap: () => onTabChanged(1),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: IndexedStack(
            index: tab,
            children: [
              _PlanSection(
                group: group,
                isEs: isEs,
                onExplorePremium: () => onTabChanged(1),
                pending: pending,
                onRequest: onRequest,
                onManage: onManage,
                onContactSupport: onContactSupport,
              ),
              _PremiumSection(
                group: group,
                isEs: isEs,
                pending: pending,
                onRequest: onRequest,
                onManage: onManage,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _TextTab extends StatelessWidget {
  const _TextTab({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Semantics(
      selected: selected,
      button: true,
      child: InkWell(
        onTap: onTap,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(6)),
        child: IntrinsicWidth(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(2, 8, 2, 9),
                child: Text(
                  label,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: selected ? cs.primary : cs.onSurfaceVariant,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                  ),
                ),
              ),
              AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                height: 2.5,
                decoration: BoxDecoration(
                  color: selected ? cs.primary : Colors.transparent,
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(2)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Centered, width-constrained scroll body shared by both tabs.
class _TabScroll extends StatelessWidget {
  const _TabScroll({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final narrow = MediaQuery.sizeOf(context).width < 600;
    return ListView(
      padding: EdgeInsets.symmetric(
        horizontal: narrow ? 16 : 24,
        vertical: narrow ? 16 : 20,
      ),
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: _contentMaxWidth),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: children,
            ),
          ),
        ),
      ],
    );
  }
}

class _SurfaceCard extends StatelessWidget {
  const _SurfaceCard({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: .8)),
      ),
      child: Padding(padding: const EdgeInsets.all(20), child: child),
    );
  }
}

class _IconBadge extends StatelessWidget {
  const _IconBadge({required this.icon});
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(9),
      decoration: BoxDecoration(
        color: cs.primaryContainer,
        borderRadius: BorderRadius.circular(11),
      ),
      child: Icon(icon, size: 22, color: cs.onPrimaryContainer),
    );
  }
}

// ---------------------------------------------------------------------------
// Mi plan
// ---------------------------------------------------------------------------

/// Plan state derived only from backend-provided subscription data.
class _PlanState {
  _PlanState(Group group, DateTime now)
      : subscription = group.subscription,
        planName =
            _value(group.subscription?.planName) ?? _value(group.planName),
        status = _value(group.subscription?.status)?.toLowerCase() ??
            _value(group.subscriptionStatus)?.toLowerCase(),
        activatedAt = group.subscription?.activatedAt?.toLocal(),
        freePeriodStartsAt = group.subscription?.freePeriodStartsAt?.toLocal(),
        freePeriodEndsAt =
            (group.subscription?.freePeriodEndsAt ?? group.freePeriodEndsAt)
                ?.toLocal(),
        currentPeriodStartsAt =
            group.subscription?.currentPeriodStartsAt?.toLocal(),
        currentPeriodEndsAt =
            group.subscription?.currentPeriodEndsAt?.toLocal(),
        renewalConditions = _value(group.subscription?.renewalConditions) {
    final end = freePeriodEndsAt;
    freePeriodOver = end != null && now.isAfter(end);
    expired = status == 'expired' || status == 'cancelled';
    if (end != null && !freePeriodOver) {
      final today = DateTime(now.year, now.month, now.day);
      final endDay = DateTime(end.year, end.month, end.day);
      remainingDays = endDay.difference(today).inDays;
    } else {
      remainingDays = null;
    }
    final start = freePeriodStartsAt;
    if (start != null && end != null && end.isAfter(start)) {
      freePeriodProgress = (now.difference(start).inMilliseconds /
              end.difference(start).inMilliseconds)
          .clamp(0.0, 1.0);
    } else {
      freePeriodProgress = null;
    }
  }

  final GroupSubscription? subscription;
  final String? planName;
  final String? status;
  final DateTime? activatedAt;
  final DateTime? freePeriodStartsAt;
  final DateTime? freePeriodEndsAt;
  final DateTime? currentPeriodStartsAt;
  final DateTime? currentPeriodEndsAt;
  final String? renewalConditions;
  late final bool freePeriodOver;
  late final bool expired;
  late final int? remainingDays;
  late final double? freePeriodProgress;

  static String? _value(String? value) {
    final normalized = value?.trim();
    return normalized == null || normalized.isEmpty ? null : normalized;
  }

  String statusLabel(bool isEs) {
    if (status == null) return isEs ? 'No registrado' : 'Not recorded';
    if (status == 'cancelled') return isEs ? 'Cancelado' : 'Cancelled';
    if (expired) return isEs ? 'Finalizado' : 'Expired';
    if (status == 'past_due' || status == 'unpaid') {
      return isEs ? 'Pago pendiente' : 'Payment due';
    }
    if (status == 'trial') return isEs ? 'Periodo gratuito' : 'Free period';
    if (status == 'active') return isEs ? 'Activo' : 'Active';
    return status!;
  }
}

class _PlanSection extends StatelessWidget {
  const _PlanSection({
    required this.group,
    required this.isEs,
    required this.onExplorePremium,
    required this.pending,
    required this.onRequest,
    required this.onManage,
    required this.onContactSupport,
  });
  final Group group;
  final bool isEs;
  final VoidCallback onExplorePremium;
  final Set<PremiumFeatureRequest> pending;
  final ValueChanged<PremiumFeatureRequest> onRequest;
  final ValueChanged<PremiumFeatureRequest>? onManage;
  final VoidCallback onContactSupport;

  @override
  Widget build(BuildContext context) {
    final plan = _PlanState(group, DateTime.now());
    final activeCount = _premiumFeatures
        .where((spec) => hasPremiumFeature(group, spec.policy))
        .length;
    final overview = _PlanOverviewCard(plan: plan, isEs: isEs);
    final finances = _FinancialSummaryCard(
      subscription: group.subscription,
      group: group,
      isEs: isEs,
    );

    return _TabScroll(
      children: [
        LayoutBuilder(builder: (context, constraints) {
          if (constraints.maxWidth < 760) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [overview, const SizedBox(height: _gap), finances],
            );
          }
          return IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(child: overview),
                const SizedBox(width: _gap),
                Expanded(child: finances),
              ],
            ),
          );
        }),
        const SizedBox(height: _gap),
        _PremiumDiscoveryCard(
          isEs: isEs,
          total: _premiumFeatures.length,
          active: activeCount,
          onExplore: onExplorePremium,
        ),
        const SizedBox(height: _gap),
        _AssociatedPremiumCard(
          group: group,
          isEs: isEs,
          pending: pending,
          onRequest: onRequest,
          onManage: onManage,
        ),
        const SizedBox(height: _gap),
        _IncludedFeaturesCard(isEs: isEs),
        const SizedBox(height: _gap),
        _SupportCard(
          isEs: isEs,
          onPremium: onExplorePremium,
          onSupport: onContactSupport,
        ),
      ],
    );
  }
}

class _PlanOverviewCard extends StatelessWidget {
  const _PlanOverviewCard({required this.plan, required this.isEs});
  final _PlanState plan;
  final bool isEs;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    String date(DateTime value) =>
        MaterialLocalizations.of(context).formatMediumDate(value);
    final remaining = plan.remainingDays;

    return _SurfaceCard(
      child: Column(
        key: const ValueKey('premium-plan-overview'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            const _IconBadge(icon: Icons.business_center_outlined),
            const SizedBox(width: 12),
            Expanded(
                child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(isEs ? 'Plan actual' : 'Current plan',
                    style:
                        text.labelMedium?.copyWith(color: cs.onSurfaceVariant)),
                Text(plan.planName ?? (isEs ? 'No registrado' : 'Not recorded'),
                    style:
                        text.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
              ],
            )),
            _StatusPill(
              label: plan.statusLabel(isEs),
              positive: plan.status == 'active' || plan.status == 'trial',
              neutral: plan.status == null,
            ),
          ]),
          const SizedBox(height: 14),
          Divider(height: 1, color: cs.outlineVariant.withValues(alpha: .6)),
          if (plan.activatedAt != null)
            _DetailRow(
              icon: Icons.play_circle_outline_rounded,
              label: isEs ? 'Activación del plan' : 'Plan activated',
              value: date(plan.activatedAt!),
            ),
          if (plan.freePeriodStartsAt != null)
            _DetailRow(
              icon: Icons.event_available_outlined,
              label:
                  isEs ? 'Inicio del periodo gratuito' : 'Free period started',
              value: date(plan.freePeriodStartsAt!),
            ),
          if (plan.freePeriodEndsAt != null) ...[
            _DetailRow(
              icon: Icons.event_outlined,
              label: plan.freePeriodOver
                  ? (isEs ? 'Periodo gratuito finalizado' : 'Free period ended')
                  : (isEs ? 'Periodo gratuito hasta' : 'Free period until'),
              value: date(plan.freePeriodEndsAt!),
            ),
            if (remaining != null)
              _DetailRow(
                icon: Icons.hourglass_bottom_rounded,
                label: isEs ? 'Tiempo restante' : 'Time remaining',
                value: _remainingLabel(remaining),
              ),
          ] else
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: _InfoNote(
                key: const ValueKey('premium-plan-date-unavailable'),
                text: isEs
                    ? 'Las fechas del periodo gratuito no constan para este negocio. No se ha aplicado ninguna fecha nueva.'
                    : 'Free-period dates are not recorded for this business. No new date has been applied.',
              ),
            ),
          if (plan.freePeriodProgress != null) ...[
            const SizedBox(height: 10),
            LinearProgressIndicator(
              value: plan.freePeriodProgress,
              minHeight: 6,
              borderRadius: BorderRadius.circular(6),
            ),
            const SizedBox(height: 5),
            Text(
              isEs ? 'Progreso del periodo gratuito' : 'Free period progress',
              style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant),
            ),
          ],
          if (plan.currentPeriodStartsAt != null ||
              plan.currentPeriodEndsAt != null)
            _DetailRow(
              icon: Icons.date_range_outlined,
              label: isEs ? 'Periodo actual' : 'Current period',
              value: plan.currentPeriodStartsAt != null &&
                      plan.currentPeriodEndsAt != null
                  ? '${date(plan.currentPeriodStartsAt!)} – ${date(plan.currentPeriodEndsAt!)}'
                  : plan.currentPeriodStartsAt != null
                      ? '${isEs ? 'Desde' : 'From'} ${date(plan.currentPeriodStartsAt!)}'
                      : '${isEs ? 'Hasta' : 'Until'} ${date(plan.currentPeriodEndsAt!)}',
            ),
          if (plan.renewalConditions != null)
            _DetailRow(
              icon: Icons.sync_outlined,
              label: isEs ? 'Condiciones de renovación' : 'Renewal conditions',
              value: plan.renewalConditions!,
            ),
        ],
      ),
    );
  }

  String _remainingLabel(int days) {
    if (days <= 0) return isEs ? 'Finaliza hoy' : 'Ends today';
    if (days == 1) return isEs ? '1 día' : '1 day';
    return isEs ? '$days días' : '$days days';
  }
}

class _FinancialSummaryCard extends StatelessWidget {
  const _FinancialSummaryCard({
    required this.subscription,
    required this.group,
    required this.isEs,
  });
  final GroupSubscription? subscription;
  final Group group;
  final bool isEs;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final cs = Theme.of(context).colorScheme;
    final activeSpecs = _premiumFeatures
        .where((spec) => hasPremiumFeature(group, spec.policy))
        .toList();
    final priced = activeSpecs
        .map((spec) => subscription?.entitlement(spec.request.name)?.price)
        .toList();
    final allKnown = subscription?.basePrice != null &&
        priced.every((price) => price != null) &&
        priced.every(
            (price) => price!.currency == subscription!.basePrice!.currency);
    final total = allKnown
        ? subscription!.basePrice!.amount +
            priced.fold<double>(0, (sum, price) => sum + price!.amount)
        : null;
    String date(DateTime value) =>
        MaterialLocalizations.of(context).formatMediumDate(value.toLocal());

    return _SurfaceCard(
      child: Column(
        key: const ValueKey('premium-financial-summary'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            const _IconBadge(icon: Icons.account_balance_wallet_outlined),
            const SizedBox(width: 12),
            Expanded(
                child: Text(isEs ? 'Resumen económico' : 'Financial summary',
                    style: text.titleMedium
                        ?.copyWith(fontWeight: FontWeight.w800))),
          ]),
          const SizedBox(height: 12),
          _DetailRow(
            icon: Icons.layers_outlined,
            label: isEs ? 'Plan base' : 'Base plan',
            value: subscription?.basePrice == null
                ? (isEs ? 'Consultar condiciones' : 'Ask for terms')
                : _money(subscription!.basePrice!),
          ),
          for (final spec in activeSpecs)
            _DetailRow(
              icon: spec.icon,
              label: isEs ? spec.esTitle : spec.enTitle,
              value: subscription?.entitlement(spec.request.name)?.price == null
                  ? (subscription
                          ?.entitlement(spec.request.name)
                          ?.billingConditions ??
                      (isEs ? 'Consultar condiciones' : 'Ask for terms'))
                  : _money(
                      subscription!.entitlement(spec.request.name)!.price!),
            ),
          _DetailRow(
            icon: Icons.calculate_outlined,
            label: isEs ? 'Total recurrente' : 'Recurring total',
            value: total == null
                ? (isEs ? 'Consultar condiciones' : 'Ask for terms')
                : _money(SubscriptionMoney(
                    amount: total,
                    currency: subscription!.basePrice!.currency,
                  )),
          ),
          if (subscription?.billingFrequency != null)
            _DetailRow(
                icon: Icons.repeat_rounded,
                label: isEs ? 'Frecuencia' : 'Billing frequency',
                value: subscription!.billingFrequency!),
          if (subscription?.nextPaymentAt != null)
            _DetailRow(
                icon: Icons.event_repeat_outlined,
                label: isEs ? 'Próximo pago' : 'Next payment',
                value: date(subscription!.nextPaymentAt!)),
          if (subscription?.paymentMethodLabel != null)
            _DetailRow(
                icon: Icons.credit_card_outlined,
                label: isEs ? 'Método de pago' : 'Payment method',
                value: subscription!.paymentMethodLabel!),
          if (subscription?.discountLabel != null)
            _DetailRow(
                icon: Icons.discount_outlined,
                label: isEs
                    ? 'Descuento o periodo gratuito'
                    : 'Discount or free period',
                value: subscription!.discountLabel!),
          if (subscription == null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                isEs
                    ? 'Las condiciones económicas se gestionan manualmente y aún no constan en Hexora.'
                    : 'Financial terms are managed manually and are not recorded in Hexora yet.',
                style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant),
              ),
            ),
        ],
      ),
    );
  }

  String _money(SubscriptionMoney money) =>
      '${money.amount.toStringAsFixed(2)} ${money.currency}';
}

class _DetailRow extends StatelessWidget {
  const _DetailRow(
      {required this.icon, required this.label, required this.value});
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(top: 1),
          child: Icon(icon, size: 17, color: cs.onSurfaceVariant),
        ),
        const SizedBox(width: 9),
        Expanded(
            child: Text(label, style: TextStyle(color: cs.onSurfaceVariant))),
        const SizedBox(width: 12),
        Flexible(
            child: Text(value,
                textAlign: TextAlign.end,
                style: const TextStyle(fontWeight: FontWeight.w700))),
      ]),
    );
  }
}

class _InfoNote extends StatelessWidget {
  const _InfoNote({super.key, required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: cs.primaryContainer.withValues(alpha: .28),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(Icons.info_outline_rounded, size: 18, color: cs.primary),
        const SizedBox(width: 9),
        Expanded(
            child: Text(text,
                style: TextStyle(
                    color: cs.onSurfaceVariant, fontSize: 13, height: 1.35))),
      ]),
    );
  }
}

class _PremiumDiscoveryCard extends StatelessWidget {
  const _PremiumDiscoveryCard({
    required this.isEs,
    required this.total,
    required this.active,
    required this.onExplore,
  });
  final bool isEs;
  final int total;
  final int active;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final allActive = active == total && total > 0;
    final noneActive = active == 0;
    final title = noneActive
        ? (isEs ? 'Descubre Hexora Premium' : 'Discover Hexora Premium')
        : allActive
            ? (isEs ? 'Tus funciones Premium' : 'Your Premium features')
            : (isEs ? 'Gestiona Hexora Premium' : 'Manage Hexora Premium');
    final description = noneActive
        ? (isEs
            ? 'Añade automatización, banca, correo y herramientas inteligentes según las necesidades del negocio.'
            : 'Add automation, banking, email and intelligent tools as your business needs them.')
        : allActive
            ? (isEs
                ? 'Todas las funciones Premium disponibles están activadas para este negocio.'
                : 'Every available Premium feature is enabled for this business.')
            : (isEs
                ? '$active de $total funciones activadas. Hay ${total - active} disponibles.'
                : '$active of $total features enabled. ${total - active} remain available.');

    final copy = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title,
            style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        Text(description,
            style: TextStyle(color: cs.onSurfaceVariant, height: 1.35)),
      ],
    );
    final action = _OutlinedAction(
      key: const ValueKey('premium-explore-button'),
      label: noneActive
          ? (isEs ? 'Explorar Premium' : 'Explore Premium')
          : (isEs ? 'Gestionar Premium' : 'Manage Premium'),
      icon: Icons.arrow_forward_rounded,
      iconAfter: true,
      onPressed: onExplore,
    );

    return _SurfaceCard(
      child: LayoutBuilder(builder: (context, constraints) {
        if (constraints.maxWidth < 620) {
          return Column(
            key: const ValueKey('premium-discovery-card'),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const _IconBadge(icon: Icons.workspace_premium_outlined),
              const SizedBox(height: 12),
              copy,
              const SizedBox(height: 14),
              action,
            ],
          );
        }
        return Row(
          key: const ValueKey('premium-discovery-card'),
          children: [
            const _IconBadge(icon: Icons.workspace_premium_outlined),
            const SizedBox(width: 14),
            Expanded(child: copy),
            const SizedBox(width: 12),
            action,
          ],
        );
      }),
    );
  }
}

class _AssociatedPremiumCard extends StatelessWidget {
  const _AssociatedPremiumCard({
    required this.group,
    required this.isEs,
    required this.pending,
    required this.onRequest,
    required this.onManage,
  });
  final Group group;
  final bool isEs;
  final Set<PremiumFeatureRequest> pending;
  final ValueChanged<PremiumFeatureRequest> onRequest;
  final ValueChanged<PremiumFeatureRequest>? onManage;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final cs = Theme.of(context).colorScheme;
    final associated = _premiumFeatures.where((spec) {
      final details = group.subscription?.entitlement(spec.request.name);
      return hasPremiumFeature(group, spec.policy) ||
          pending.contains(spec.request) ||
          details != null;
    }).toList();

    return _SurfaceCard(
      child: Column(
        key: const ValueKey('premium-associated-features'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
              isEs
                  ? 'Funciones Premium asociadas'
                  : 'Associated Premium features',
              style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(
            isEs
                ? 'Estado y condiciones registradas para este negocio.'
                : 'Recorded status and terms for this business.',
            style: TextStyle(color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 10),
          if (associated.isEmpty)
            Text(
              isEs
                  ? 'Este negocio todavía no tiene funciones Premium asociadas.'
                  : 'This business has no associated Premium features yet.',
              style: TextStyle(color: cs.onSurfaceVariant),
            )
          else
            for (final spec in associated)
              _EntitlementRow(
                group: group,
                spec: spec,
                isEs: isEs,
                sessionPending: pending.contains(spec.request),
                onRequest: () => onRequest(spec.request),
                onManage:
                    onManage == null ? null : () => onManage!(spec.request),
              ),
        ],
      ),
    );
  }
}

class _EntitlementRow extends StatelessWidget {
  const _EntitlementRow({
    required this.group,
    required this.spec,
    required this.isEs,
    required this.sessionPending,
    required this.onRequest,
    required this.onManage,
  });
  final Group group;
  final _FeatureSpec spec;
  final bool isEs;
  final bool sessionPending;
  final VoidCallback onRequest;
  final VoidCallback? onManage;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final details = group.subscription?.entitlement(spec.request.name);
    final active = hasPremiumFeature(group, spec.policy);
    final recordedState =
        details?.status == 'active' && !active ? 'inactive' : details?.status;
    final state = active
        ? 'active'
        : sessionPending
            ? 'pending'
            : recordedState ?? 'inactive';
    final status = switch (state) {
      'active' => isEs ? 'Activa' : 'Active',
      'pending' => isEs ? 'Solicitud pendiente' : 'Request pending',
      'expired' => isEs ? 'Expirada' : 'Expired',
      _ => isEs ? 'Inactiva' : 'Inactive',
    };
    String date(DateTime value) =>
        MaterialLocalizations.of(context).formatMediumDate(value.toLocal());
    final metadata = <String>[
      if (details?.activatedAt != null)
        '${isEs ? 'Activada' : 'Activated'}: ${date(details!.activatedAt!)}',
      if (details?.expiresAt != null)
        '${isEs ? 'Vence' : 'Expires'}: ${date(details!.expiresAt!)}',
      if (details?.price != null)
        '${details!.price!.amount.toStringAsFixed(2)} ${details.price!.currency}',
      if (details?.billingConditions != null) details!.billingConditions!,
    ];

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: BoxDecoration(
        border: Border(
            top: BorderSide(color: cs.outlineVariant.withValues(alpha: .55))),
      ),
      child: LayoutBuilder(builder: (context, constraints) {
        final identity = Row(children: [
          Icon(spec.icon, color: cs.primary, size: 21),
          const SizedBox(width: 11),
          Expanded(
              child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(isEs ? spec.esTitle : spec.enTitle,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              if (metadata.isNotEmpty)
                Text(metadata.join(' · '),
                    style:
                        TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant)),
            ],
          )),
        ]);
        final controls = Wrap(
          spacing: 10,
          runSpacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            _StatusPill(
                label: status,
                positive: state == 'active',
                neutral: state == 'pending'),
            _OutlinedAction(
              label: active
                  ? (isEs ? 'Gestionar' : 'Manage')
                  : state == 'pending'
                      ? (isEs ? 'Pendiente' : 'Pending')
                      : (isEs ? 'Solicitar' : 'Request'),
              onPressed: active
                  ? onManage
                  : state == 'pending'
                      ? null
                      : onRequest,
            ),
          ],
        );
        if (constraints.maxWidth < 620) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [identity, const SizedBox(height: 9), controls],
          );
        }
        return Row(children: [
          Expanded(child: identity),
          const SizedBox(width: 12),
          controls,
        ]);
      }),
    );
  }
}

class _IncludedFeaturesCard extends StatelessWidget {
  const _IncludedFeaturesCard({required this.isEs});
  final bool isEs;

  static const _features = <(IconData, String, String, String, String)>[
    (
      Icons.business_outlined,
      'Empresa y clientes',
      'Business and clients',
      'Gestiona los datos del negocio y su cartera de clientes.',
      'Manage business details and customer records.'
    ),
    (
      Icons.receipt_long_outlined,
      'Facturas y presupuestos',
      'Invoices and proposals',
      'Crea, organiza y consulta documentos comerciales.',
      'Create, organize and review sales documents.'
    ),
    (
      Icons.payments_outlined,
      'Gastos y proveedores',
      'Expenses and suppliers',
      'Registra costes y mantén ordenados los proveedores.',
      'Record costs and keep suppliers organized.'
    ),
    (
      Icons.calendar_month_outlined,
      'Calendario y equipo',
      'Calendar and team tools',
      'Coordina eventos, tareas y miembros del negocio.',
      'Coordinate events, tasks and business members.'
    ),
    (
      Icons.schedule_outlined,
      'Tiempo y nóminas',
      'Time & Pay',
      'Registra jornadas y prepara pagos del equipo.',
      'Track working time and prepare team payments.'
    ),
    (
      Icons.forum_outlined,
      'Chat de equipo',
      'Team chat',
      'Mantén las conversaciones internas en el espacio de trabajo.',
      'Keep internal conversations in the workspace.'
    ),
    (
      Icons.map_outlined,
      'Mapas y rutas guardadas',
      'Maps and saved routes',
      'Ubica clientes, visitas y recorridos guardados.',
      'Locate clients, visits and saved routes.'
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    return _SurfaceCard(
      child: Column(
        key: const ValueKey('premium-included-features'),
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(isEs ? 'Incluido en tu plan' : 'Included in your plan',
              style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
          const SizedBox(height: 4),
          Text(
            isEs
                ? 'Disponible para este negocio sin coste adicional.'
                : 'Available to this business at no extra cost.',
            style: TextStyle(color: cs.onSurfaceVariant),
          ),
          const SizedBox(height: 10),
          LayoutBuilder(builder: (context, constraints) {
            final columns = constraints.maxWidth >= 720
                ? 3
                : constraints.maxWidth >= 420
                    ? 2
                    : 1;
            const spacing = 24.0;
            final width =
                (constraints.maxWidth - spacing * (columns - 1)) / columns;
            return Wrap(
              spacing: spacing,
              children: [
                for (final item in _features)
                  SizedBox(
                    width: width,
                    child: _IncludedItem(
                      icon: item.$1,
                      text: isEs ? item.$2 : item.$3,
                      description: isEs ? item.$4 : item.$5,
                    ),
                  ),
              ],
            );
          }),
        ],
      ),
    );
  }
}

class _IncludedItem extends StatelessWidget {
  const _IncludedItem(
      {required this.icon, required this.text, required this.description});
  final IconData icon;
  final String text;
  final String description;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 9),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(top: 2),
          child: Icon(icon, size: 20, color: cs.primary),
        ),
        const SizedBox(width: 10),
        Expanded(
            child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(text, style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 2),
            Text(description,
                style: TextStyle(
                    fontSize: 12.5, color: cs.onSurfaceVariant, height: 1.3)),
          ],
        )),
      ]),
    );
  }
}

class _SupportCard extends StatelessWidget {
  const _SupportCard(
      {required this.isEs, required this.onPremium, required this.onSupport});
  final bool isEs;
  final VoidCallback onPremium;
  final VoidCallback onSupport;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return _SurfaceCard(
      child: Wrap(
        spacing: 12,
        runSpacing: 10,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(isEs ? 'Ayuda sobre tu plan' : 'Help with your plan',
              style: text.titleSmall?.copyWith(fontWeight: FontWeight.w800)),
          _OutlinedAction(
            label: isEs ? 'Funciones Premium' : 'Premium features',
            icon: Icons.workspace_premium_outlined,
            onPressed: onPremium,
          ),
          _OutlinedAction(
            label: isEs ? 'Contactar con soporte' : 'Contact support',
            icon: Icons.support_agent_outlined,
            onPressed: onSupport,
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Funciones Premium
// ---------------------------------------------------------------------------

class _FeatureSpec {
  const _FeatureSpec({
    required this.request,
    required this.policy,
    required this.icon,
    required this.esTitle,
    required this.enTitle,
    required this.esDescription,
    required this.enDescription,
    required this.esCapabilities,
    required this.enCapabilities,
  });
  final PremiumFeatureRequest request;
  final PremiumFeature policy;
  final IconData icon;
  final String esTitle;
  final String enTitle;
  final String esDescription;
  final String enDescription;
  final List<String> esCapabilities;
  final List<String> enCapabilities;
}

/// Capabilities listed here must exist in the corresponding workspace module.
const _premiumFeatures = <_FeatureSpec>[
  _FeatureSpec(
    request: PremiumFeatureRequest.email,
    policy: PremiumFeature.email,
    icon: Icons.mark_email_read_outlined,
    esTitle: 'Correo empresarial',
    enTitle: 'Business email',
    esDescription: 'Centraliza mensajes, plantillas y envíos a clientes.',
    enDescription: 'Centralize client messages, templates and delivery.',
    esCapabilities: [
      'Bandeja de entrada y conversaciones',
      'Plantillas de mensajes predefinidos',
      'Envío de facturas en PDF',
    ],
    enCapabilities: [
      'Inbox and conversation threads',
      'Predefined message templates',
      'PDF invoice delivery',
    ],
  ),
  _FeatureSpec(
    request: PremiumFeatureRequest.banking,
    policy: PremiumFeature.banking,
    icon: Icons.account_balance_outlined,
    esTitle: 'Banca y automatización',
    enTitle: 'Banking and automation',
    esDescription: 'Controla movimientos y agiliza la conciliación bancaria.',
    enDescription: 'Track transactions and speed up bank reconciliation.',
    esCapabilities: [
      'Movimientos e importación de extractos',
      'Vinculación con facturas y gastos',
      'Análisis de ingresos y gastos',
    ],
    enCapabilities: [
      'Transactions and statement imports',
      'Matching with invoices and expenses',
      'Income and expense analytics',
    ],
  ),
  _FeatureSpec(
    request: PremiumFeatureRequest.aiChat,
    policy: PremiumFeature.aiChat,
    icon: Icons.auto_awesome_outlined,
    esTitle: 'Asistente con IA',
    enTitle: 'AI assistant',
    esDescription:
        'Obtén respuestas y contexto sobre la actividad del negocio.',
    enDescription: 'Get answers and context about business activity.',
    esCapabilities: [
      'Preguntas sobre ingresos, gastos y facturas pendientes',
      'Respuestas con tablas y resúmenes',
      'Sugerencias de preguntas editables',
    ],
    enCapabilities: [
      'Questions about income, expenses and unpaid invoices',
      'Answers with tables and summaries',
      'Editable question suggestions',
    ],
  ),
  _FeatureSpec(
    request: PremiumFeatureRequest.routeOptimization,
    policy: PremiumFeature.routeOptimization,
    icon: Icons.route_outlined,
    esTitle: 'Optimización de rutas',
    enTitle: 'Route optimization',
    esDescription:
        'Optimiza el orden de visitas y los desplazamientos del equipo.',
    enDescription: 'Optimize visit order and travel for your field team.',
    esCapabilities: [
      'Orden automático de las paradas',
      'Basada en tus rutas guardadas',
    ],
    enCapabilities: [
      'Automatic stop ordering',
      'Built on your saved routes',
    ],
  ),
];

class _PremiumSection extends StatelessWidget {
  const _PremiumSection({
    required this.group,
    required this.isEs,
    required this.pending,
    required this.onRequest,
    required this.onManage,
  });
  final Group group;
  final bool isEs;
  final Set<PremiumFeatureRequest> pending;
  final ValueChanged<PremiumFeatureRequest> onRequest;
  final ValueChanged<PremiumFeatureRequest>? onManage;

  @override
  Widget build(BuildContext context) {
    return _TabScroll(
      children: [
        _InfoNote(
          key: const ValueKey('premium-optional-note'),
          text: isEs
              ? 'Las funciones Premium son opcionales y de pago. Se activan para cada negocio tras revisar tu solicitud; tu plan actual sigue incluyendo todo lo que ya usas.'
              : 'Premium features are optional paid add-ons. They are enabled per business after your request is reviewed; your current plan keeps everything you already use.',
        ),
        const SizedBox(height: _gap),
        LayoutBuilder(
          builder: (context, constraints) {
            final columns = constraints.maxWidth >= 960
                ? 3
                : constraints.maxWidth >= 600
                    ? 2
                    : 1;
            final rows = <Widget>[];
            for (var i = 0; i < _premiumFeatures.length; i += columns) {
              final slice = _premiumFeatures.skip(i).take(columns).toList();
              if (rows.isNotEmpty) rows.add(const SizedBox(height: _gap));
              rows.add(
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (var c = 0; c < columns; c++) ...[
                        if (c > 0) const SizedBox(width: _gap),
                        Expanded(
                          child: c < slice.length
                              ? _FeatureCard(
                                  group: group,
                                  spec: slice[c],
                                  isEs: isEs,
                                  pending: pending.contains(slice[c].request),
                                  onRequest: () => onRequest(slice[c].request),
                                  onManage: onManage == null
                                      ? null
                                      : () => onManage!(slice[c].request),
                                )
                              : const SizedBox.shrink(),
                        ),
                      ],
                    ],
                  ),
                ),
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: rows,
            );
          },
        ),
      ],
    );
  }
}

class _FeatureCard extends StatefulWidget {
  const _FeatureCard({
    required this.group,
    required this.spec,
    required this.isEs,
    required this.pending,
    required this.onRequest,
    required this.onManage,
  });
  final Group group;
  final _FeatureSpec spec;
  final bool isEs;
  final bool pending;
  final VoidCallback onRequest;
  final VoidCallback? onManage;

  @override
  State<_FeatureCard> createState() => _FeatureCardState();
}

class _FeatureCardState extends State<_FeatureCard> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final isEs = widget.isEs;
    final spec = widget.spec;
    final active = hasPremiumFeature(widget.group, spec.policy);
    final pending = !active && widget.pending;
    final capabilities = isEs ? spec.esCapabilities : spec.enCapabilities;

    final footnote = active
        ? (isEs ? 'Activada para este negocio' : 'Enabled for this business')
        : pending
            ? (isEs ? 'Hexora revisará tu solicitud' : 'Hexora will review it')
            : (isEs ? 'Función opcional de pago' : 'Optional paid feature');

    final Widget action = active
        ? _OutlinedAction(
            label: isEs ? 'Gestionar' : 'Manage',
            onPressed: widget.onManage,
          )
        : pending
            ? _OutlinedAction(
                label: isEs ? 'Solicitud pendiente' : 'Request pending',
                icon: Icons.schedule_rounded,
                onPressed: null,
              )
            : _OutlinedAction(
                label: isEs ? 'Solicitar acceso' : 'Request access',
                onPressed: widget.onRequest,
              );

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: AnimatedContainer(
        key: ValueKey('premium-feature-card-${spec.request.name}'),
        duration: const Duration(milliseconds: 140),
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: _hovered
                ? cs.primary.withValues(alpha: .45)
                : cs.outlineVariant.withValues(alpha: .8),
          ),
          boxShadow: [
            if (_hovered)
              BoxShadow(
                color: cs.primary.withValues(alpha: .08),
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _IconBadge(icon: spec.icon),
                const Spacer(),
                if (active)
                  _StatusPill(
                    label: isEs ? 'Activada' : 'Enabled',
                    positive: true,
                  )
                else if (pending)
                  _StatusPill(
                    label: isEs ? 'Pendiente' : 'Pending',
                    positive: false,
                    neutral: true,
                  )
                else
                  Tooltip(
                    message: isEs ? 'No activada' : 'Not enabled',
                    child: Icon(
                      Icons.lock_outline_rounded,
                      key: ValueKey('premium-lock-${spec.request.name}'),
                      size: 18,
                      color: cs.onSurfaceVariant.withValues(alpha: .7),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 14),
            Text(
              isEs ? spec.esTitle : spec.enTitle,
              style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 5),
            Text(
              isEs ? spec.esDescription : spec.enDescription,
              style: TextStyle(color: cs.onSurfaceVariant, height: 1.4),
            ),
            const SizedBox(height: 12),
            for (final capability in capabilities)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Icon(Icons.check_rounded,
                          size: 16, color: cs.primary),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        capability,
                        style: const TextStyle(fontSize: 13.5, height: 1.35),
                      ),
                    ),
                  ],
                ),
              ),
            const Spacer(),
            const SizedBox(height: 12),
            Divider(height: 1, color: cs.outlineVariant.withValues(alpha: .5)),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: Text(
                    footnote,
                    style: text.bodySmall?.copyWith(color: cs.onSurfaceVariant),
                  ),
                ),
                const SizedBox(width: 8),
                action,
              ],
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/// Blue outlined action matching Hexora's secondary button style.
class _OutlinedAction extends StatelessWidget {
  const _OutlinedAction({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.iconAfter = false,
  });
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool iconAfter;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final style = OutlinedButton.styleFrom(
      foregroundColor: cs.primary,
      side: BorderSide(
        color: onPressed == null
            ? cs.outlineVariant
            : cs.primary.withValues(alpha: .7),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      textStyle: const TextStyle(fontWeight: FontWeight.w700),
    );
    final labelWidget = Text(label);
    if (icon == null) {
      return OutlinedButton(
          onPressed: onPressed, style: style, child: labelWidget);
    }
    return OutlinedButton.icon(
      onPressed: onPressed,
      style: style,
      icon: Icon(icon, size: 17),
      label: labelWidget,
      iconAlignment: iconAfter ? IconAlignment.end : IconAlignment.start,
    );
  }
}

class _BusinessChip extends StatelessWidget {
  const _BusinessChip({required this.group});
  final Group group;
  @override
  Widget build(BuildContext context) => Chip(
        avatar: const Icon(Icons.business_outlined, size: 17),
        label: Text(group.name, overflow: TextOverflow.ellipsis),
        visualDensity: VisualDensity.compact,
      );
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({
    required this.label,
    required this.positive,
    this.neutral = false,
  });
  final String label;
  final bool positive;
  final bool neutral;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final background = positive
        ? cs.primaryContainer
        : neutral
            ? cs.tertiaryContainer
            : cs.errorContainer;
    final foreground = positive
        ? cs.onPrimaryContainer
        : neutral
            ? cs.onTertiaryContainer
            : cs.onErrorContainer;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            positive
                ? Icons.check_circle_outline_rounded
                : neutral
                    ? Icons.schedule_rounded
                    : Icons.event_busy_outlined,
            size: 14,
            color: foreground,
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: foreground,
            ),
          ),
        ],
      ),
    );
  }
}

class _MissingBusiness extends StatelessWidget {
  const _MissingBusiness({required this.isEs});
  final bool isEs;
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.business_outlined, size: 44),
              const SizedBox(height: 14),
              Text(
                isEs
                    ? 'Selecciona una empresa para consultar sus planes.'
                    : 'Select a business to view its plans.',
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
}
