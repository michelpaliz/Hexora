import 'package:flutter/material.dart';
import 'package:hexora/models/documents/private_document.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/widgets/mobile_dashboard_components.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'business_home_data.dart';
import 'mobile_business_home.dart';

// Semantic accents shared with the desktop Home dashboard.
const _blue = Color(0xFF2F6BFF);
const _green = Color(0xFF17B26A);
const _amber = Color(0xFFF5A524);
const _purple = Color(0xFF7C5CFC);
const _red = Color(0xFFE65B73);

bool _isEs(BuildContext context) =>
    Localizations.localeOf(context).languageCode == 'es';

String _locale(BuildContext context) =>
    Localizations.localeOf(context).toLanguageTag().replaceAll('-', '_');

// ---------------------------------------------------------------------------
// Shared surfaces
// ---------------------------------------------------------------------------

/// White Home card with a subtle outline and no shadow.
class MobileHomeCard extends StatelessWidget {
  const MobileHomeCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
  });

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: .55)),
      ),
      child: Padding(padding: padding, child: child),
    );
  }
}

/// Section heading with an optional trailing text action.
class MobileHomeHeader extends StatelessWidget {
  const MobileHomeHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.actionLabel,
    this.onAction,
    this.actionKey,
  });

  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  final Key? actionKey;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return SizedBox(
      height: 36,
      child: Row(
        children: [
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (subtitle != null)
                  Text(
                    subtitle!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
              ],
            ),
          ),
          if (actionLabel != null && onAction != null)
            TextButton(
              key: actionKey,
              onPressed: onAction,
              style: TextButton.styleFrom(
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.symmetric(horizontal: 8),
                minimumSize: const Size(48, 36),
                textStyle: const TextStyle(fontWeight: FontWeight.w700),
              ),
              child: Text(actionLabel!),
            ),
        ],
      ),
    );
  }
}

class _Skeleton extends StatelessWidget {
  const _Skeleton({required this.width, required this.height});
  final double width;
  final double height;

  @override
  Widget build(BuildContext context) => Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: Theme.of(context)
              .colorScheme
              .surfaceContainerHighest
              .withValues(alpha: .7),
          borderRadius: BorderRadius.circular(6),
        ),
      );
}

class _InlineNote extends StatelessWidget {
  const _InlineNote({super.key, required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(icon, size: 16, color: cs.onSurfaceVariant),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context)
                  .textTheme
                  .bodySmall
                  ?.copyWith(color: cs.onSurfaceVariant),
            ),
          ),
        ],
      ),
    );
  }
}

String _relativeTime(BuildContext context, DateTime? value) {
  if (value == null) return '';
  final es = _isEs(context);
  final local = value.toLocal();
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(local.year, local.month, local.day);
  final diff = today.difference(day).inDays;
  if (diff == 0) return es ? 'Hoy' : 'Today';
  if (diff == 1) return es ? 'Ayer' : 'Yesterday';
  if (diff > 1 && diff < 7) return es ? 'Hace $diff días' : '$diff days ago';
  return DateFormat.MMMd(_locale(context)).format(local);
}

// ---------------------------------------------------------------------------
// 2. Greeting
// ---------------------------------------------------------------------------

class MobileHomeGreeting extends StatelessWidget {
  const MobileHomeGreeting({super.key, required this.userName, this.now});
  final String userName;
  final DateTime? now;

  static String greetingFor(DateTime time, bool es) {
    final hour = time.hour;
    if (hour >= 6 && hour < 12) return es ? 'Buenos días' : 'Good morning';
    if (hour >= 12 && hour < 20) {
      return es ? 'Buenas tardes' : 'Good afternoon';
    }
    return es ? 'Buenas noches' : 'Good evening';
  }

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final first = userName.trim().split(RegExp(r'\s+')).first;
    final greeting = greetingFor(now ?? DateTime.now(), es);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          first.isEmpty ? greeting : '$greeting, $first',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.titleLarge?.copyWith(
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          es ? 'Así está tu negocio hoy.' : 'Here is your business today.',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// 3. Statistics
// ---------------------------------------------------------------------------

class MobileHomeStatsGrid extends StatelessWidget {
  const MobileHomeStatsGrid({
    super.key,
    required this.summary,
    required this.onOpenSection,
  });

  final Future<BusinessHomeSummary> summary;
  final ValueChanged<String> onOpenSection;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    return FutureBuilder<BusinessHomeSummary>(
      future: summary,
      builder: (context, snapshot) {
        final data = snapshot.data;
        final loading = snapshot.connectionState != ConnectionState.done;
        int? value(int? v, bool failed) => data == null || failed ? null : v;
        final invoicesFailed = data?.invoicesFailed ?? snapshot.hasError;
        final cards = [
          _StatTile(
            key: const ValueKey('mobile-home-stat-invoices'),
            icon: LucideIcons.fileText,
            color: _blue,
            label: es ? 'Facturas' : 'Invoices',
            value: value(data?.invoices, invoicesFailed),
            loading: loading,
            onTap: () => onOpenSection(Sections.invoices),
          ),
          _StatTile(
            key: const ValueKey('mobile-home-stat-paid'),
            icon: LucideIcons.circleCheck,
            color: _green,
            label: es ? 'Pagadas' : 'Paid',
            value: value(data?.paid, invoicesFailed),
            loading: loading,
            onTap: () => onOpenSection(Sections.invoices),
          ),
          _StatTile(
            key: const ValueKey('mobile-home-stat-pending'),
            icon: LucideIcons.clock,
            color: _amber,
            label: es ? 'Pendientes' : 'Pending',
            value: value(data?.pending, invoicesFailed),
            loading: loading,
            onTap: () => onOpenSection(Sections.invoices),
          ),
          _StatTile(
            key: const ValueKey('mobile-home-stat-clients'),
            icon: LucideIcons.users,
            color: _purple,
            label: es ? 'Clientes' : 'Clients',
            value: value(
                data?.activeClients, data?.clientsFailed ?? snapshot.hasError),
            loading: loading,
            onTap: () => onOpenSection(Sections.services),
          ),
        ];
        // Fixed height that grows with the user's text size, so tiles stay
        // equal and never clip on narrow phones.
        final textScaler = MediaQuery.textScalerOf(context);
        return GridView(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            mainAxisExtent: 34 + textScaler.scale(24) + textScaler.scale(26),
          ),
          children: cards,
        );
      },
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    super.key,
    required this.icon,
    required this.color,
    required this.label,
    required this.value,
    required this.loading,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final String label;
  final int? value;
  final bool loading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final formatted = value == null
        ? '—'
        : NumberFormat.decimalPattern(_locale(context)).format(value);
    return Semantics(
      button: true,
      label: '$label ${loading ? '' : formatted}',
      excludeSemantics: true,
      child: Material(
        color: cs.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: cs.outlineVariant.withValues(alpha: .55)),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 24,
                      height: 24,
                      decoration: BoxDecoration(
                        color: color.withValues(alpha: .12),
                        borderRadius: BorderRadius.circular(7),
                      ),
                      child: Icon(icon, size: 14, color: color),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: cs.onSurfaceVariant,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded,
                        size: 16, color: cs.onSurfaceVariant),
                  ],
                ),
                const Spacer(),
                if (loading)
                  const _Skeleton(width: 44, height: 20)
                else
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Text(
                      formatted,
                      style: theme.textTheme.headlineSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                        height: 1.05,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 4. Quick actions
// ---------------------------------------------------------------------------

class MobileQuickAction {
  const MobileQuickAction({
    required this.id,
    required this.icon,
    required this.color,
    required this.esLabel,
    required this.enLabel,
    required this.esSemantic,
    required this.enSemantic,
    required this.onTap,
  });

  /// Stable identifier for future quick-action customisation.
  final String id;
  final IconData icon;
  final Color color;
  final String esLabel;
  final String enLabel;
  final String esSemantic;
  final String enSemantic;
  final VoidCallback onTap;
}

/// Default quick actions. Each opens the same module the desktop Home opens,
/// so creation flows and permission checks stay in those modules.
List<MobileQuickAction> defaultMobileQuickActions(MobileHomeActions a) => [
      MobileQuickAction(
        id: 'invoice',
        icon: LucideIcons.filePlus,
        color: _blue,
        esLabel: 'Nueva factura',
        enLabel: 'New invoice',
        esSemantic: 'Nueva factura',
        enSemantic: 'New invoice',
        onTap: () => a.openSection(Sections.invoices),
      ),
      MobileQuickAction(
        id: 'receipt',
        icon: LucideIcons.receipt,
        color: _purple,
        esLabel: 'Nuevo recibo',
        enLabel: 'New receipt',
        esSemantic: 'Nuevo recibo',
        enSemantic: 'New receipt',
        onTap: () => a.openInvoicesMenu('receipts'),
      ),
      MobileQuickAction(
        id: 'budget',
        icon: LucideIcons.clipboardList,
        color: _green,
        esLabel: 'Presupuesto',
        enLabel: 'New quote',
        esSemantic: 'Nuevo presupuesto',
        enSemantic: 'New quote',
        onTap: () => a.openSection(Sections.budgets),
      ),
      MobileQuickAction(
        id: 'expense',
        icon: LucideIcons.wallet,
        color: _amber,
        esLabel: 'Registrar gasto',
        enLabel: 'Log expense',
        esSemantic: 'Registrar gasto',
        enSemantic: 'Log expense',
        onTap: () => a.openSection(Sections.expenses),
      ),
      MobileQuickAction(
        id: 'client',
        icon: LucideIcons.userPlus,
        color: _blue,
        esLabel: 'Crear cliente',
        enLabel: 'New client',
        esSemantic: 'Crear cliente',
        enSemantic: 'New client',
        onTap: () => a.openSection(Sections.services),
      ),
      MobileQuickAction(
        id: 'task',
        icon: LucideIcons.calendarPlus,
        color: _purple,
        esLabel: 'Nueva tarea',
        enLabel: 'New task',
        esSemantic: 'Nueva tarea',
        enSemantic: 'New task',
        onTap: () => a.openSection(Sections.calendar),
      ),
    ];

class MobileHomeQuickActions extends StatelessWidget {
  const MobileHomeQuickActions({super.key, required this.actions});
  final List<MobileQuickAction> actions;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MobileHomeHeader(title: es ? 'Acciones rápidas' : 'Quick actions'),
        const SizedBox(height: 4),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          itemCount: actions.length,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            // Icon, padding and two label lines at the user's text size.
            mainAxisExtent: 56 + MediaQuery.textScalerOf(context).scale(30),
          ),
          itemBuilder: (context, index) {
            final action = actions[index];
            return Semantics(
              button: true,
              label: es ? action.esSemantic : action.enSemantic,
              excludeSemantics: true,
              child: Material(
                key: ValueKey('mobile-quick-action-${action.id}'),
                color: cs.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                  side: BorderSide(
                    color: cs.outlineVariant.withValues(alpha: .55),
                  ),
                ),
                clipBehavior: Clip.antiAlias,
                child: InkWell(
                  onTap: action.onTap,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 9,
                    ),
                    child: Column(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: action.color.withValues(alpha: .12),
                            borderRadius: BorderRadius.circular(9),
                          ),
                          child:
                              Icon(action.icon, size: 18, color: action.color),
                        ),
                        const SizedBox(height: 6),
                        Expanded(
                          child: Text(
                            es ? action.esLabel : action.enLabel,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: theme.textTheme.labelMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                              height: 1.15,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// 5. Agenda
// ---------------------------------------------------------------------------

class MobileHomeAgendaCard extends StatelessWidget {
  const MobileHomeAgendaCard({
    super.key,
    required this.child,
    required this.onOpenCalendar,
  });

  final Widget child;
  final VoidCallback onOpenCalendar;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    return MobileHomeCard(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MobileHomeHeader(
            title: es ? 'Agenda de hoy' : "Today's agenda",
            actionLabel: es ? 'Ver calendario' : 'View calendar',
            actionKey: const ValueKey('mobile-home-open-calendar'),
            onAction: onOpenCalendar,
          ),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: child,
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 6. Hexora AI assistant
// ---------------------------------------------------------------------------

class MobileHomeAssistantCard extends StatefulWidget {
  const MobileHomeAssistantCard({
    super.key,
    required this.onSubmit,
    this.onOpenAssistant,
  });

  final ValueChanged<String> onSubmit;
  final VoidCallback? onOpenAssistant;

  @override
  State<MobileHomeAssistantCard> createState() =>
      _MobileHomeAssistantCardState();
}

class _MobileHomeAssistantCardState extends State<MobileHomeAssistantCard> {
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final text = _controller.text.trim();
    if (text.isEmpty) return;
    widget.onSubmit(text);
    _controller.clear();
    FocusScope.of(context).unfocus();
  }

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return MobileHomeCard(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(LucideIcons.sparkles, size: 18, color: cs.primary),
              const SizedBox(width: 8),
              Expanded(
                child: MobileHomeHeader(
                  title: es ? 'Pregunta a Hexora' : 'Ask Hexora',
                  actionLabel: widget.onOpenAssistant == null
                      ? null
                      : (es ? 'Abrir chat' : 'Open chat'),
                  actionKey: const ValueKey('mobile-home-open-assistant'),
                  onAction: widget.onOpenAssistant,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ValueListenableBuilder<TextEditingValue>(
              valueListenable: _controller,
              builder: (context, value, _) => TextField(
                key: const ValueKey('mobile-home-assistant-input'),
                controller: _controller,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => _submit(),
                minLines: 1,
                maxLines: 1,
                decoration: InputDecoration(
                  isDense: true,
                  hintText:
                      es ? '¿En qué puedo ayudarte?' : 'How can I help you?',
                  filled: true,
                  fillColor: cs.surfaceContainerLow,
                  contentPadding: const EdgeInsets.fromLTRB(14, 12, 4, 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                  suffixIcon: IconButton(
                    key: const ValueKey('mobile-home-assistant-send'),
                    tooltip: es ? 'Enviar' : 'Send',
                    onPressed: value.text.trim().isEmpty ? null : _submit,
                    icon: const Icon(Icons.arrow_upward_rounded),
                    color: cs.primary,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 7. Financial summary
// ---------------------------------------------------------------------------

class MobileHomeFinanceCard extends StatelessWidget {
  const MobileHomeFinanceCard({
    super.key,
    required this.finance,
    required this.summary,
    required this.onOpenSection,
  });

  final Future<BusinessFinanceSnapshot> finance;
  final Future<BusinessHomeSummary> summary;
  final ValueChanged<String> onOpenSection;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final money = NumberFormat.currency(
      locale: _locale(context),
      symbol: '€',
      decimalDigits: 0,
    );
    return MobileHomeCard(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MobileHomeHeader(
            title: es ? 'Resumen financiero' : 'Financial summary',
            subtitle: es ? 'Este mes' : 'This month',
            actionLabel: es ? 'Ver informes' : 'View reports',
            actionKey: const ValueKey('mobile-home-open-reports'),
            onAction: () => onOpenSection(Sections.insights),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: FutureBuilder<BusinessFinanceSnapshot>(
              future: finance,
              builder: (context, financeSnap) =>
                  FutureBuilder<BusinessHomeSummary>(
                future: summary,
                builder: (context, summarySnap) {
                  final f = financeSnap.data;
                  final s = summarySnap.data;
                  final financeLoading =
                      financeSnap.connectionState != ConnectionState.done;
                  final summaryLoading =
                      summarySnap.connectionState != ConnectionState.done;
                  String amount(double? v) => v == null ? '—' : money.format(v);
                  final receivable = s == null || s.invoicesFailed
                      ? '—'
                      : s.pending.toString();
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: _FinanceIndicator(
                          key: const ValueKey('mobile-home-finance-income'),
                          icon: Icons.arrow_upward_rounded,
                          color: _green,
                          label: es ? 'Ingresos' : 'Income',
                          value: amount(f?.income),
                          loading: financeLoading,
                          onTap: () => onOpenSection(Sections.invoices),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _FinanceIndicator(
                          key: const ValueKey('mobile-home-finance-expenses'),
                          icon: Icons.arrow_downward_rounded,
                          color: _red,
                          label: es ? 'Gastos' : 'Expenses',
                          value: amount(f?.expenses),
                          loading: financeLoading,
                          onTap: () => onOpenSection(Sections.expenses),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _FinanceIndicator(
                          key: const ValueKey('mobile-home-finance-receivable'),
                          icon: Icons.schedule_rounded,
                          color: _amber,
                          label: es ? 'Por cobrar' : 'Receivable',
                          value: receivable,
                          caption: es ? 'facturas' : 'invoices',
                          loading: summaryLoading,
                          onTap: () => onOpenSection(Sections.invoices),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FinanceIndicator extends StatelessWidget {
  const _FinanceIndicator({
    super.key,
    required this.icon,
    required this.color,
    required this.label,
    required this.value,
    required this.loading,
    required this.onTap,
    this.caption,
  });

  final IconData icon;
  final Color color;
  final String label;
  final String value;
  final String? caption;
  final bool loading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Semantics(
      button: true,
      label: '$label ${loading ? '' : value} ${caption ?? ''}',
      excludeSemantics: true,
      child: Material(
        color: color.withValues(alpha: .06),
        borderRadius: BorderRadius.circular(12),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 9, 8, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(icon, size: 15, color: color),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: cs.onSurfaceVariant,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                SizedBox(
                  height: 22,
                  child: loading
                      ? const Align(
                          alignment: Alignment.centerLeft,
                          child: _Skeleton(width: 52, height: 16),
                        )
                      : FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            value,
                            style: theme.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                ),
                if (caption != null)
                  Text(
                    caption!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 8. Business tools
// ---------------------------------------------------------------------------

class _ToolDef {
  const _ToolDef(
    this.id,
    this.icon,
    this.esLabel,
    this.enLabel,
    this.onTap, {
    this.inBottomNav = false,
  });
  final String id;
  final IconData icon;
  final String esLabel;
  final String enLabel;
  final VoidCallback? onTap;

  /// Already reachable from the bottom navigation; shown only in "View all".
  final bool inBottomNav;
}

class _ToolGroup {
  const _ToolGroup(this.esTitle, this.enTitle, this.tools);
  final String esTitle;
  final String enTitle;
  final List<_ToolDef> tools;
}

class MobileHomeToolsSection extends StatefulWidget {
  const MobileHomeToolsSection({super.key, required this.actions});
  final MobileHomeActions actions;

  @override
  State<MobileHomeToolsSection> createState() => _MobileHomeToolsSectionState();
}

class _MobileHomeToolsSectionState extends State<MobileHomeToolsSection> {
  bool _showAll = false;

  List<_ToolGroup> _groups() {
    final a = widget.actions;
    void open(String section) => a.openSection(section);
    return [
      _ToolGroup('Clientes y operación', 'Clients and operations', [
        _ToolDef(
            'services',
            Icons.design_services_outlined,
            'Servicios y clientes',
            'Services and clients',
            () => open(Sections.services)),
        _ToolDef('quickNotes', Icons.view_kanban_outlined, 'Notas rápidas',
            'Quick notes', a.openQuickNotes),
        _ToolDef('maps', Icons.map_outlined, 'Mapa y visitas', 'Map and visits',
            () => open(Sections.maps)),
        _ToolDef('businessChat', Icons.forum_outlined, 'Chat de la empresa',
            'Business chat', () => open(Sections.businessChat),
            inBottomNav: true),
        _ToolDef('insights', Icons.insights_outlined, 'Gráficas e informes',
            'Charts and reports', () => open(Sections.insights)),
      ]),
      _ToolGroup('Finanzas', 'Finance', [
        _ToolDef('budgets', Icons.request_quote_outlined, 'Presupuestos',
            'Estimates', () => open(Sections.budgets)),
        _ToolDef('banking', Icons.account_balance_outlined, 'Banco', 'Bank',
            () => open(Sections.enableBanking)),
      ]),
      _ToolGroup('Comunicación', 'Communication', [
        _ToolDef('emails', Icons.mail_outline_rounded, 'Correo', 'Email',
            () => open(Sections.emails),
            inBottomNav: true),
        _ToolDef('telegram', Icons.telegram, 'Telegram', 'Telegram',
            () => open(Sections.telegram)),
      ]),
      _ToolGroup('Equipo', 'Team', [
        _ToolDef('members', Icons.group_outlined, 'Miembros', 'Members',
            () => open(Sections.members)),
        _ToolDef('workers', Icons.access_time_rounded, 'Trabajadores',
            'Workers', () => open(Sections.workers),
            inBottomNav: true),
      ]),
      _ToolGroup('Configuración', 'Configuration', [
        _ToolDef('settings', Icons.settings_outlined, 'Ajustes del negocio',
            'Business settings', () => open(Sections.settings)),
        _ToolDef(
            'businessInfo',
            Icons.storefront_outlined,
            'Perfil y horario del negocio',
            'Business profile and hours',
            a.openBusinessInfo),
        _ToolDef(
            'billingProfile',
            Icons.badge_outlined,
            'Datos fiscales y logo',
            'Tax details and logo',
            a.openBillingProfile),
        _ToolDef('premiumPlans', Icons.workspace_premium_outlined, 'Mi plan',
            'My plan', a.openPremiumPlans),
        _ToolDef('documents', Icons.folder_open_outlined, 'Documentos',
            'Documents', a.openDocuments),
      ]),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final all = _groups();
    // Collapsed: the two most-used groups, without bottom-bar duplicates.
    final visible = _showAll
        ? all
        : [
            for (final group in all.take(2))
              _ToolGroup(
                group.esTitle,
                group.enTitle,
                group.tools.where((t) => !t.inBottomNav).toList(),
              ),
          ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MobileHomeHeader(
          title: es ? 'Gestionar negocio' : 'Manage business',
          actionLabel: _showAll
              ? (es ? 'Ver menos' : 'Show less')
              : (es ? 'Ver todo' : 'View all'),
          actionKey: const ValueKey('mobile-home-tools-toggle'),
          onAction: () => setState(() => _showAll = !_showAll),
        ),
        for (final group in visible) ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(2, 8, 0, 6),
            child: Text(
              (es ? group.esTitle : group.enTitle).toUpperCase(),
              style: theme.textTheme.labelSmall?.copyWith(
                color: cs.onSurfaceVariant,
                fontWeight: FontWeight.w800,
                letterSpacing: .6,
              ),
            ),
          ),
          CompactNavigationGroup(
            color: cs.surface,
            borderColor: cs.outlineVariant.withValues(alpha: .55),
            children: [
              for (final tool in group.tools)
                if (tool.onTap != null)
                  CompactNavigationTile(
                    key: ValueKey('mobile-home-tool-${tool.id}'),
                    icon: tool.icon,
                    label: es ? tool.esLabel : tool.enLabel,
                    onTap: tool.onTap!,
                  ),
            ],
          ),
        ],
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// 9. Recent activity
// ---------------------------------------------------------------------------

class MobileHomeRecentActivity extends StatelessWidget {
  const MobileHomeRecentActivity({
    super.key,
    required this.summary,
    required this.onViewAll,
    this.onOpenInvoice,
  });

  final Future<BusinessHomeSummary> summary;
  final VoidCallback onViewAll;
  final ValueChanged<String>? onOpenInvoice;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return MobileHomeCard(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MobileHomeHeader(
            title: es ? 'Actividad reciente' : 'Recent activity',
            actionLabel: es ? 'Ver todo' : 'View all',
            actionKey: const ValueKey('mobile-home-activity-all'),
            onAction: onViewAll,
          ),
          FutureBuilder<BusinessHomeSummary>(
            future: summary,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: _Skeleton(width: 180, height: 14),
                );
              }
              final items = snapshot.data?.recentInvoices ?? const [];
              if (items.isEmpty) {
                return _InlineNote(
                  key: const ValueKey('mobile-home-activity-empty'),
                  icon: Icons.history_rounded,
                  text:
                      snapshot.data?.invoicesFailed == true || snapshot.hasError
                          ? (es
                              ? 'No se pudo cargar la actividad.'
                              : 'Activity could not be loaded.')
                          : (es
                              ? 'Todavía no hay actividad reciente.'
                              : 'No recent activity yet.'),
                );
              }
              return Column(
                children: [
                  for (final invoice in items)
                    InkWell(
                      key: ValueKey('mobile-home-activity-${invoice.id}'),
                      borderRadius: BorderRadius.circular(10),
                      onTap: onOpenInvoice == null || invoice.id.isEmpty
                          ? null
                          : () => onOpenInvoice!(invoice.id),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(0, 7, 8, 7),
                        child: Row(
                          children: [
                            Container(
                              width: 30,
                              height: 30,
                              decoration: BoxDecoration(
                                color: _blue.withValues(alpha: .12),
                                borderRadius: BorderRadius.circular(9),
                              ),
                              child: const Icon(Icons.description_rounded,
                                  size: 16, color: _blue),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    es ? 'Factura creada' : 'Invoice created',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    [
                                      if (invoice.invoiceNumber
                                          .trim()
                                          .isNotEmpty)
                                        '#${invoice.invoiceNumber.trim()}',
                                      if ((invoice.clientName ?? '')
                                          .trim()
                                          .isNotEmpty)
                                        invoice.clientName!.trim(),
                                    ].join(' · '),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: cs.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              _relativeTime(context, invoice.issueDate),
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: cs.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 10. Recent documents
// ---------------------------------------------------------------------------

class MobileHomeRecentDocuments extends StatelessWidget {
  const MobileHomeRecentDocuments({
    super.key,
    required this.documents,
    this.onViewAll,
  });

  final Future<List<PrivateDocument>> documents;
  final VoidCallback? onViewAll;

  @override
  Widget build(BuildContext context) {
    final es = _isEs(context);
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return MobileHomeCard(
      padding: const EdgeInsets.fromLTRB(14, 6, 6, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MobileHomeHeader(
            title: es ? 'Documentos recientes' : 'Recent documents',
            actionLabel: es ? 'Ver todos' : 'View all',
            actionKey: const ValueKey('mobile-home-documents-all'),
            onAction: onViewAll,
          ),
          FutureBuilder<List<PrivateDocument>>(
            future: documents,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: _Skeleton(width: 160, height: 14),
                );
              }
              final items = snapshot.data ?? const <PrivateDocument>[];
              if (items.isEmpty) {
                return _InlineNote(
                  key: const ValueKey('mobile-home-documents-empty'),
                  icon: Icons.folder_open_outlined,
                  text: snapshot.hasError
                      ? (es
                          ? 'No se pudieron cargar los documentos.'
                          : 'Documents could not be loaded.')
                      : (es
                          ? 'Aún no hay documentos recientes.'
                          : 'No recent documents yet.'),
                );
              }
              return Column(
                children: [
                  for (final doc in items)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(0, 6, 8, 6),
                      child: Row(
                        children: [
                          Icon(Icons.insert_drive_file_outlined,
                              size: 20, color: cs.primary),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  doc.displayTitle,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: theme.textTheme.bodyMedium?.copyWith(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                if (doc.category.trim().isNotEmpty)
                                  Text(
                                    doc.category,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: cs.onSurfaceVariant,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            _relativeTime(context, doc.createdAt),
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
