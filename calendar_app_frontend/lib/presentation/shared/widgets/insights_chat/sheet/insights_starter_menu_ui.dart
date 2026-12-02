import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/chat/hexora_chat_style.dart';
import 'package:hexora/theme/typography/typography_extension.dart';

import '../insights_action_tokens.dart';
import '../insights_chat_enums.dart';
import '../insights_chat_menu.dart';
import '../insights_chat_message.dart';
import '../insights_question_suggestions.dart';
import 'insights_chat_sheet_base.dart';

mixin InsightsStarterMenuUi on InsightsChatSheetStateBase {
  @override
  Widget buildStarterQuestionCard(
    BuildContext context, {
    required ColorScheme cs,
    required AppTypography t,
    required bool isEs,
  }) {
    final planningDate = widget.planningDate;
    if (planningDate != null) {
      final date =
          MaterialLocalizations.of(context).formatMediumDate(planningDate);
      final prompt =
          isEs ? 'Planifica visitas para el $date.' : 'Plan visits for $date.';
      return Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const HexoraAIAvatar(size: 32),
              const SizedBox(height: 8),
              Text(
                  isEs
                      ? 'Organiza las visitas de tu equipo'
                      : 'Plan your team’s visits',
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 6),
              Text(isEs
                  ? 'Indica cliente, servicio, horario y equipo. Revisa la propuesta antes de crear los eventos.'
                  : 'Describe the customer, service, schedule and crew. Review the proposal before creating events.'),
              const SizedBox(height: 8),
              HexoraChatContextChip(
                  label: isEs
                      ? 'Fecha seleccionada: $date'
                      : 'Selected date: $date'),
              const SizedBox(height: 8),
              ActionChip(
                  label: Text(isEs ? 'Planificar visitas' : 'Plan visits'),
                  onPressed: runtime.sending
                      ? null
                      : () {
                          inputCtrl.text = prompt;
                          inputCtrl.selection =
                              TextSelection.collapsed(offset: prompt.length);
                          chatComposerFocusNode.requestFocus();
                        }),
            ]),
      );
    }
    final openQuestions =
        runtime.interactionMode == InsightsInteractionMode.openQuestions;
    final options = <InsightsMenuOption>[
      InsightsMenuOption(index: 1, label: isEs ? 'Ingresos' : 'Revenue'),
      InsightsMenuOption(index: 2, label: isEs ? 'Gastos' : 'Expenses'),
      InsightsMenuOption(index: 3, label: isEs ? 'Facturas' : 'Invoices'),
      InsightsMenuOption(index: 4, label: isEs ? 'Clientes' : 'Clients'),
      InsightsMenuOption(
          index: 5, label: isEs ? 'Crear evento' : 'Create event'),
    ];
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Container(
          padding: const EdgeInsets.all(13),
          decoration: BoxDecoration(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const HexoraAIAvatar(size: 30),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      isEs
                          ? openQuestions
                              ? 'Pregunta sobre tu negocio'
                              : 'Elige un area para empezar'
                          : openQuestions
                              ? 'Ask about your business'
                              : 'Choose an area to start',
                      style: t.bodySmall.copyWith(
                        color: cs.onSurface,
                        fontWeight: FontWeight.w800,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                isEs
                    ? openQuestions
                        ? 'Escribe cualquier pregunta sobre este negocio. Ejemplos: «¿Cuánto ingresamos este mes?» o «¿Qué facturas siguen pendientes?».'
                        : 'Elige una consulta guiada para ver ingresos, gastos, facturas, clientes o crear un evento.'
                    : openQuestions
                        ? 'Type a question about this business. Examples: “How much income did we have this month?” or “Which invoices are still unpaid?”'
                        : 'Choose a guided query about income, expenses, invoices, clients, or creating an event.',
                style: t.bodySmall.copyWith(
                  color: cs.onSurfaceVariant,
                  fontSize: 12,
                  height: 1.35,
                ),
              ),
              if (openQuestions) ...[
                const SizedBox(height: 14),
                InsightsQuestionSuggestions(
                  enabled: !runtime.sending,
                  onSelected: (question) {
                    inputCtrl.text = question;
                    inputCtrl.selection =
                        TextSelection.collapsed(offset: question.length);
                    chatComposerFocusNode.requestFocus();
                  },
                ),
              ],
              if (!openQuestions) ...[
                const SizedBox(height: 9),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final option in options)
                      ActionChip(
                        onPressed: () {
                          if (runtime.sending) return;
                          if (option.index == 5) {
                            prefillEventCreationShortcut(isEs);
                          } else {
                            sendStarterChoice(option);
                          }
                        },
                        avatar: CircleAvatar(
                          radius: 10,
                          backgroundColor: HexoraChatStyle.outgoing(context),
                          child: Text(
                            '${option.index}',
                            style: t.bodySmall.copyWith(
                              color: cs.primary,
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        backgroundColor: HexoraChatStyle.outgoing(context),
                        disabledColor: HexoraChatStyle.outgoing(context),
                        side: BorderSide.none,
                        label: Text(
                          option.label,
                          style: t.bodySmall.copyWith(
                            color: const Color(0xFF203A5D),
                            fontWeight: FontWeight.w700,
                            fontSize: 12,
                          ),
                        ),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 5,
                        ),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 8),
              Row(
                children: [
                  Icon(
                    Icons.hourglass_bottom_rounded,
                    size: 14,
                    color: cs.onSurfaceVariant,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      isEs
                          ? 'Límite de 60 mensajes por hora'
                          : 'Limit of 60 messages per hour',
                      style: t.bodySmall.copyWith(
                        color: cs.onSurfaceVariant,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  bool messageHasStructuredTable(ChatMessage message) {
    if (message.view != 'table') return false;
    if (messageIsLinkedIncomeReview(message)) return true;
    final rows = message.table?['rows'];
    return rows is List && rows.isNotEmpty;
  }

  @override
  bool messageHasIncomeMenu(
    ChatMessage message,
    InsightsMenu menu,
  ) {
    final menuId = normalizedInsightText(menu.id);
    final optionText = normalizedInsightText(
      menu.options.map((option) => option.label).join(' '),
    );
    if (menuId.contains('root') ||
        ((optionText.contains('gastos') || optionText.contains('expenses')) &&
            (optionText.contains('clientes') ||
                optionText.contains('clients')))) {
      return false;
    }
    final text = normalizedInsightText([
      menu.id,
      menu.title,
      message.text,
      message.displayText,
      message.sourceUserMessage,
      for (final option in menu.options) option.label,
    ].whereType<String>().join(' '));
    return text.contains('ingres') || text.contains('income');
  }

  @override
  List<InsightsMenuOption> menuOptionsWithLinkedIncomeReview(
    ChatMessage message,
    InsightsMenu menu, {
    required bool isEs,
  }) {
    if (!messageHasIncomeMenu(message, menu)) return menu.options;
    final existing = menu.options
        .where((option) =>
            option.action?.trim() != linkedIncomeReviewAction &&
            !normalizedInsightText(option.label).contains('requieren revis'))
        .toList(growable: false)
      ..sort((a, b) => a.index.compareTo(b.index));
    var nextTrailingIndex = 5;
    final renumbered = <InsightsMenuOption>[];
    for (final option in existing) {
      if (option.index < 4) {
        renumbered.add(option);
      } else {
        renumbered.add(
          InsightsMenuOption(
            index: nextTrailingIndex++,
            label: option.label,
            action: option.action?.trim().isNotEmpty == true
                ? option.action
                : '${option.index}',
          ),
        );
      }
    }
    renumbered.add(
      InsightsMenuOption(
        index: 4,
        label: isEs
            ? 'Ingresos vinculados que requieren revisión'
            : 'Linked income requiring review',
        action: linkedIncomeReviewAction,
      ),
    );
    renumbered.sort((a, b) => a.index.compareTo(b.index));
    return renumbered;
  }

  @override
  Widget buildMenuActions(
    BuildContext context, {
    required ChatMessage message,
    required ColorScheme cs,
    required AppTypography t,
    required bool isEs,
    bool compact = false,
    bool selected = false,
  }) {
    final menu = message.menu;
    final followUps = (menu?.hasOptions ?? false)
        ? const <String>[]
        : (message.followUps ?? const <String>[])
            .where((item) => !looksLikeExcelExportOption(item))
            .toList(growable: false);
    final resolvedMenuOptions = menu == null
        ? const <InsightsMenuOption>[]
        : menuOptionsWithLinkedIncomeReview(
            message,
            menu,
            isEs: isEs,
          );
    final menuOptions = resolvedMenuOptions
        .where((option) => !isExcelExportMenuOption(option))
        .toList(growable: false);
    final hasBack = menu?.hasBackAction ?? false;
    final hasMenuOptions = menuOptions.isNotEmpty;
    final hasLegacyFollowUps = followUps.isNotEmpty;
    if (!hasBack && !hasMenuOptions && !hasLegacyFollowUps) {
      return const SizedBox.shrink();
    }

    final title = menu?.title?.trim();
    final titleText = (title != null && title.isNotEmpty)
        ? title
        : (isEs ? 'Opciones rápidas' : 'Quick options');

    if (MediaQuery.sizeOf(context).width < 600) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            Expanded(child: Text(titleText, style: t.bodySmall)),
            if (hasBack)
              TextButton.icon(
                onPressed: runtime.sending
                    ? null
                    : () => sendMenuBack(menu!, message: message),
                icon: const Icon(Icons.arrow_back_rounded, size: 18),
                label: Text(isEs ? 'Volver' : 'Back'),
              ),
          ]),
          for (final option in menuOptions)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: OutlinedButton(
                onPressed: runtime.sending
                    ? null
                    : () => sendMenuChoice(
                          option.index,
                          action: option.action,
                          label: option.label,
                          message: message,
                        ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.all(12),
                  alignment: Alignment.centerLeft,
                  minimumSize: const Size.fromHeight(48),
                ),
                child: Row(children: [
                  Text('${option.index}'),
                  const SizedBox(width: 12),
                  Expanded(child: Text(option.label)),
                  const SizedBox(width: 8),
                  const Icon(Icons.chevron_right_rounded, size: 18),
                ]),
              ),
            ),
          for (var index = 0; index < followUps.length; index++)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: OutlinedButton(
                onPressed: runtime.sending
                    ? null
                    : () => sendMenuChoice(index + 1, message: message),
                style: OutlinedButton.styleFrom(
                  alignment: Alignment.centerLeft,
                  padding: const EdgeInsets.all(12),
                  minimumSize: const Size.fromHeight(48),
                ),
                child: Text(followUps[index]),
              ),
            ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                titleText,
                style: t.bodySmall.copyWith(
                  color: cs.onSurfaceVariant,
                  fontSize: compact ? 11.5 : 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            if (hasBack)
              TextButton.icon(
                onPressed: runtime.sending
                    ? null
                    : () => sendMenuBack(menu!, message: message),
                icon: const Icon(Icons.arrow_back_rounded, size: 14),
                label: Text(isEs ? 'Volver' : 'Back'),
                style: TextButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  foregroundColor: selected ? cs.primary : cs.onSurfaceVariant,
                ),
              ),
          ],
        ),
        const SizedBox(height: 6),
        for (final option in menuOptions)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: _buildWideOptionButton(
              label: option.label,
              icon: _iconForMenuOption(option.action),
              cs: cs,
              t: t,
              compact: compact,
              selected: selected,
              onPressed: runtime.sending
                  ? null
                  : () => sendMenuChoice(
                        option.index,
                        action: option.action,
                        label: option.label,
                        message: message,
                      ),
            ),
          ),
        for (int index = 0; index < followUps.length; index++)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: _buildWideOptionButton(
              label: followUps[index],
              icon: Icons.chat_bubble_outline_rounded,
              cs: cs,
              t: t,
              compact: compact,
              selected: selected,
              onPressed: runtime.sending
                  ? null
                  : () => sendMenuChoice(index + 1, message: message),
            ),
          ),
      ],
    );
  }

  IconData _iconForMenuOption(String? action) {
    if (action == linkedIncomeReviewAction) return Icons.link_rounded;
    return Icons.person_outline_rounded;
  }

  Widget _buildWideOptionButton({
    required String label,
    required IconData icon,
    required ColorScheme cs,
    required AppTypography t,
    required bool compact,
    required bool selected,
    required VoidCallback? onPressed,
  }) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(10),
      clipBehavior: Clip.antiAlias,
      child: Ink(
        decoration: BoxDecoration(
          color: selected ? cs.surface : cs.primary.withValues(alpha: 0.035),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: selected
                ? cs.primary.withValues(alpha: 0.52)
                : cs.outlineVariant.withValues(alpha: 0.28),
          ),
        ),
        child: InkWell(
          onTap: onPressed,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            child: Row(
              children: [
                Icon(
                  icon,
                  size: 15,
                  color: selected
                      ? cs.primary
                      : cs.onSurfaceVariant.withValues(alpha: 0.8),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    label,
                    style: t.bodySmall.copyWith(
                      color: cs.onSurface,
                      fontWeight: FontWeight.w600,
                      fontSize: compact ? 11.5 : 12,
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                Icon(
                  Icons.chevron_right_rounded,
                  size: 15,
                  color: cs.onSurfaceVariant.withValues(alpha: 0.45),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
