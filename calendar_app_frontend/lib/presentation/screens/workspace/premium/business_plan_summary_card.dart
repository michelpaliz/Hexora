import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';

/// Compact business-scoped entry point to plan and premium management.
class BusinessPlanSummaryCard extends StatelessWidget {
  const BusinessPlanSummaryCard({
    super.key,
    required this.group,
    required this.isEs,
    required this.onTap,
  });

  final Group group;
  final bool isEs;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final freeUntil = group.freePeriodEndsAt?.toLocal();
    final freePeriodActive =
        freeUntil != null && !DateTime.now().isAfter(freeUntil);
    final status = (group.subscriptionStatus ?? '').toLowerCase();
    final expired = status.contains('expired') ||
        status.contains('ended') ||
        status.contains('cancelled') ||
        (freeUntil != null && !freePeriodActive);
    final planName = (group.planName ?? '').trim();
    final date = freeUntil == null
        ? null
        : MaterialLocalizations.of(context).formatFullDate(freeUntil);

    return Material(
      color: cs.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: cs.outlineVariant.withValues(alpha: .7)),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: const ValueKey('business-plan-summary-card'),
        onTap: onTap,
        hoverColor: cs.primary.withValues(alpha: .045),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.workspace_premium_outlined,
                      color: cs.primary, size: 21),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isEs ? 'Mi plan' : 'My plan',
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: expired ? cs.errorContainer : cs.primaryContainer,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Text(
                      expired
                          ? (isEs ? 'Finalizado' : 'Expired')
                          : (isEs ? 'Activo' : 'Active'),
                      style: const TextStyle(
                          fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                planName.isEmpty ? 'Hexora' : planName,
                style: Theme.of(context)
                    .textTheme
                    .titleLarge
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 4),
              Text(
                date == null
                    ? (isEs
                        ? 'Fecha del periodo gratuito no disponible'
                        : 'Free-period date unavailable')
                    : expired
                        ? (isEs
                            ? 'El periodo gratuito finalizó el $date'
                            : 'The free period ended on $date')
                        : (isEs
                            ? 'Periodo gratuito hasta el $date'
                            : 'Free period through $date'),
                style: TextStyle(color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Text(
                    isEs ? 'Explorar Premium' : 'Explore Premium',
                    style: TextStyle(
                      color: cs.primary,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(width: 5),
                  Icon(Icons.arrow_forward_rounded,
                      size: 17, color: cs.primary),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
