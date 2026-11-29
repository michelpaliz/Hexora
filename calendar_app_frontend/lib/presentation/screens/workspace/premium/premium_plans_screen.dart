import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:provider/provider.dart';

class PremiumPlansScreen extends StatefulWidget {
  const PremiumPlansScreen({
    super.key,
    this.group,
    this.embedded = false,
    this.onOpenFeature,
  });

  final Group? group;
  final bool embedded;
  final ValueChanged<String>? onOpenFeature;

  @override
  State<PremiumPlansScreen> createState() => _PremiumPlansScreenState();
}

class _PremiumPlansScreenState extends State<PremiumPlansScreen> {
  int _tab = 0;
  final Set<PremiumFeatureRequest> _pending = {};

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
      setState(() => _pending.add(feature));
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

  @override
  Widget build(BuildContext context) {
    final group = _selectedGroup(context);
    final es = Localizations.localeOf(context).languageCode == 'es';
    final desktop = MediaQuery.sizeOf(context).width >= 760;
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
              pending: _pending,
              onTabChanged: (value) => setState(() => _tab = value),
              onRequest: (feature) => _request(group, feature),
              onManage: widget.onOpenFeature == null ? null : _manage,
            ),
    );

    if (widget.embedded || desktop) return body;
    return Scaffold(
      appBar:
          AppBar(title: Text(es ? 'Planes y Premium' : 'Plans and Premium')),
      body: body,
    );
  }
}

class _PlansBody extends StatelessWidget {
  const _PlansBody({
    required this.group,
    required this.isEs,
    required this.tab,
    required this.pending,
    required this.onTabChanged,
    required this.onRequest,
    required this.onManage,
  });

  final Group group;
  final bool isEs;
  final int tab;
  final Set<PremiumFeatureRequest> pending;
  final ValueChanged<int> onTabChanged;
  final ValueChanged<PremiumFeatureRequest> onRequest;
  final ValueChanged<PremiumFeatureRequest>? onManage;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(24, 18, 24, 8),
          decoration: BoxDecoration(
            color: cs.surface,
            border: Border(bottom: BorderSide(color: cs.outlineVariant)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: 12,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(
                    isEs ? 'Planes y Premium' : 'Plans and Premium',
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  _BusinessChip(group: group),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                isEs
                    ? 'Consulta el plan y gestiona las funciones Premium de este negocio.'
                    : 'Review this business plan and manage its Premium features.',
                style: TextStyle(color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  _TextTab(
                    label: isEs ? 'Mi plan' : 'My plan',
                    selected: tab == 0,
                    onTap: () => onTabChanged(0),
                  ),
                  const SizedBox(width: 22),
                  _TextTab(
                    label: isEs ? 'Funciones Premium' : 'Premium features',
                    selected: tab == 1,
                    onTap: () => onTabChanged(1),
                  ),
                ],
              ),
            ],
          ),
        ),
        Expanded(
          child: IndexedStack(
            index: tab,
            children: [
              _PlanSection(group: group, isEs: isEs),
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: Padding(
        padding: const EdgeInsets.only(top: 6, bottom: 6),
        child: Column(
          children: [
            Text(
              label,
              style: TextStyle(
                color: selected ? cs.primary : cs.onSurfaceVariant,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
              ),
            ),
            const SizedBox(height: 7),
            AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              width: selected ? 42 : 0,
              height: 2,
              decoration: BoxDecoration(
                color: cs.primary,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PlanSection extends StatelessWidget {
  const _PlanSection({required this.group, required this.isEs});
  final Group group;
  final bool isEs;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final status = (group.subscriptionStatus ?? '').toLowerCase();
    final expiry = group.freePeriodEndsAt?.toLocal();
    final expired = status.contains('expired') ||
        status.contains('ended') ||
        status.contains('cancelled') ||
        (expiry != null && DateTime.now().isAfter(expiry));
    final planName = group.planName?.trim().isNotEmpty == true
        ? group.planName!.trim()
        : 'Hexora';
    final date = expiry == null
        ? null
        : MaterialLocalizations.of(context).formatFullDate(expiry);
    final features = <(IconData, String, String)>[
      (Icons.business_outlined, 'Empresa y clientes', 'Business and clients'),
      (
        Icons.receipt_long_outlined,
        'Facturas y presupuestos',
        'Invoices and proposals'
      ),
      (
        Icons.payments_outlined,
        'Gastos y proveedores',
        'Expenses and suppliers'
      ),
      (
        Icons.calendar_month_outlined,
        'Calendario y equipo',
        'Calendar and team tools'
      ),
      (
        Icons.forum_outlined,
        'Chat de equipo',
        'Team chat'
      ),
      (
        Icons.schedule_outlined,
        'Tiempo, horas y pagos',
        'Time, hours, and pay'
      ),
      (
        Icons.map_outlined,
        'Mapas y rutas manuales',
        'Maps and manual routes'
      ),
    ];

    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1000),
            child: Card(
              elevation: 0,
              color: cs.surface,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
                side: BorderSide(color: cs.outlineVariant),
              ),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: cs.primaryContainer,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(Icons.business_center_outlined,
                              color: cs.onPrimaryContainer),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(planName,
                                  style: Theme.of(context)
                                      .textTheme
                                      .titleLarge
                                      ?.copyWith(fontWeight: FontWeight.w800)),
                              Text(isEs ? 'Plan actual' : 'Current plan',
                                  style: TextStyle(color: cs.onSurfaceVariant)),
                            ],
                          ),
                        ),
                        _StatusPill(active: !expired, isEs: isEs),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Text(
                      date == null
                          ? (isEs
                              ? 'La fecha del periodo gratuito no está disponible.'
                              : 'The free-period date is not available.')
                          : expired
                              ? (isEs
                                  ? 'El periodo gratuito finalizó el $date.'
                                  : 'The free period ended on $date.')
                              : (isEs
                                  ? 'Periodo gratuito hasta el $date.'
                                  : 'Free period through $date.'),
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      isEs
                          ? 'Estas funciones están incluidas en el plan actual del negocio.'
                          : 'These capabilities are included in the business’s current plan.',
                      style: TextStyle(color: cs.onSurfaceVariant),
                    ),
                    const SizedBox(height: 18),
                    LayoutBuilder(
                      builder: (context, constraints) {
                        final width = constraints.maxWidth >= 680
                            ? (constraints.maxWidth - 12) / 2
                            : constraints.maxWidth;
                        return Wrap(
                          spacing: 12,
                          runSpacing: 10,
                          children: [
                            for (final item in features)
                              SizedBox(
                                width: width,
                                child: _IncludedItem(
                                  icon: item.$1,
                                  text: isEs ? item.$2 : item.$3,
                                ),
                              ),
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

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
    final features = <_FeatureSpec>[
      const _FeatureSpec(
        request: PremiumFeatureRequest.email,
        policy: PremiumFeature.email,
        icon: Icons.mark_email_read_outlined,
        esTitle: 'Correo empresarial',
        enTitle: 'Business email',
        esDescription: 'Centraliza mensajes, plantillas y envíos a clientes.',
        enDescription: 'Centralize client messages, templates, and delivery.',
      ),
      const _FeatureSpec(
        request: PremiumFeatureRequest.banking,
        policy: PremiumFeature.banking,
        icon: Icons.account_balance_outlined,
        esTitle: 'Banca y automatización',
        enTitle: 'Banking and automation',
        esDescription:
            'Controla movimientos y agiliza la importación bancaria.',
        enDescription: 'Track transactions and streamline bank imports.',
      ),
      const _FeatureSpec(
        request: PremiumFeatureRequest.aiChat,
        policy: PremiumFeature.aiChat,
        icon: Icons.auto_awesome_outlined,
        esTitle: 'Asistente con IA',
        enTitle: 'AI assistant',
        esDescription:
            'Obtén respuestas y contexto sobre la actividad del negocio.',
        enDescription: 'Get answers and context about business activity.',
      ),
      const _FeatureSpec(
        request: PremiumFeatureRequest.routeOptimization,
        policy: PremiumFeature.routes,
        icon: Icons.route_outlined,
        esTitle: 'Optimización de rutas',
        enTitle: 'Route optimization',
        esDescription:
            'Calcula el orden eficiente, las distancias y los tiempos de viaje.',
        enDescription:
            'Calculate efficient ordering, distances, and travel times.',
      ),
    ];
    return ListView(
      padding: const EdgeInsets.all(24),
      children: [
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1100),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final width = constraints.maxWidth >= 780
                    ? (constraints.maxWidth - 16) / 2
                    : constraints.maxWidth;
                return Wrap(
                  spacing: 16,
                  runSpacing: 16,
                  children: [
                    for (final feature in features)
                      SizedBox(
                        width: width,
                        child: _FeatureCard(
                          group: group,
                          spec: feature,
                          isEs: isEs,
                          pending: pending.contains(feature.request),
                          onRequest: () => onRequest(feature.request),
                          onManage: onManage == null
                              ? null
                              : () => onManage!(feature.request),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

class _FeatureSpec {
  const _FeatureSpec({
    required this.request,
    required this.policy,
    required this.icon,
    required this.esTitle,
    required this.enTitle,
    required this.esDescription,
    required this.enDescription,
  });
  final PremiumFeatureRequest request;
  final PremiumFeature policy;
  final IconData icon;
  final String esTitle;
  final String enTitle;
  final String esDescription;
  final String enDescription;
}

class _FeatureCard extends StatelessWidget {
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
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final active = hasPremiumFeature(group, spec.policy);
    return Card(
      elevation: 0,
      color: cs.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: cs.outlineVariant),
      ),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: cs.primaryContainer,
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(spec.icon, color: cs.onPrimaryContainer),
              ),
              const Spacer(),
              _AccessPill(active: active, pending: pending, isEs: isEs),
            ]),
            const SizedBox(height: 14),
            Text(isEs ? spec.esTitle : spec.enTitle,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 5),
            Text(isEs ? spec.esDescription : spec.enDescription,
                style: TextStyle(color: cs.onSurfaceVariant, height: 1.4)),
            const SizedBox(height: 16),
            Align(
              alignment: Alignment.centerRight,
              child: active
                  ? OutlinedButton(
                      onPressed: onManage,
                      child: Text(isEs ? 'Gestionar' : 'Manage'),
                    )
                  : pending
                      ? TextButton.icon(
                          onPressed: null,
                          icon: const Icon(Icons.schedule_rounded, size: 17),
                          label: Text(
                              isEs ? 'Solicitud pendiente' : 'Request pending'),
                        )
                      : FilledButton.tonal(
                          onPressed: onRequest,
                          child: Text(isEs
                              ? 'Solicitar información'
                              : 'Request information'),
                        ),
            ),
          ],
        ),
      ),
    );
  }
}

class _BusinessChip extends StatelessWidget {
  const _BusinessChip({required this.group});
  final Group group;
  @override
  Widget build(BuildContext context) => Chip(
        avatar: const Icon(Icons.business_outlined, size: 17),
        label: Text(group.name),
        visualDensity: VisualDensity.compact,
      );
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.active, required this.isEs});
  final bool active;
  final bool isEs;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Chip(
      avatar: Icon(
        active ? Icons.check_circle_outline : Icons.event_busy_outlined,
        size: 17,
      ),
      label: Text(active
          ? (isEs ? 'Activo' : 'Active')
          : (isEs ? 'Finalizado' : 'Expired')),
      backgroundColor: active
          ? cs.primaryContainer.withValues(alpha: .65)
          : cs.errorContainer,
      visualDensity: VisualDensity.compact,
    );
  }
}

class _AccessPill extends StatelessWidget {
  const _AccessPill({
    required this.active,
    required this.pending,
    required this.isEs,
  });
  final bool active;
  final bool pending;
  final bool isEs;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final label = active
        ? (isEs ? 'Activado' : 'Enabled')
        : pending
            ? (isEs ? 'Pendiente' : 'Pending')
            : (isEs ? 'No activado' : 'Not enabled');
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
      decoration: BoxDecoration(
        color: active
            ? cs.primaryContainer
            : pending
                ? cs.tertiaryContainer
                : cs.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(label,
          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
    );
  }
}

class _IncludedItem extends StatelessWidget {
  const _IncludedItem({required this.icon, required this.text});
  final IconData icon;
  final String text;
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: cs.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: .7)),
      ),
      child: Row(children: [
        Icon(icon, size: 19, color: cs.primary),
        const SizedBox(width: 9),
        Expanded(child: Text(text)),
        Icon(Icons.check_rounded, size: 18, color: cs.primary),
      ]),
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
