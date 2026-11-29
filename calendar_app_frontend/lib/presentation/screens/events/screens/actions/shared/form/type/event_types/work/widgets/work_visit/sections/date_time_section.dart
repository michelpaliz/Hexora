import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/widgets/work_visit_style.dart';
import 'package:intl/intl.dart';

import 'section_card_builder.dart';

/// Compact "Horario" section: start and end side by side, each showing the
/// selected date and time, with the calculated duration next to the heading.
class DateTimeSection extends StatelessWidget {
  final String title;
  final SectionCardBuilder cardBuilder;
  final DateTime startDate;
  final DateTime endDate;
  final VoidCallback onStartTap;
  final VoidCallback onEndTap;

  const DateTimeSection({
    super.key,
    required this.title,
    required this.cardBuilder,
    required this.startDate,
    required this.endDate,
    required this.onStartTap,
    required this.onEndTap,
  });

  /// "45 min", "1 h", "1 h 30 min", "2 d 3 h".
  static String formatDuration(Duration d) {
    final days = d.inDays;
    final hours = d.inHours % 24;
    final minutes = d.inMinutes % 60;
    final parts = <String>[
      if (days > 0) '$days d',
      if (hours > 0) '$hours h',
      if (minutes > 0 && days == 0) '$minutes min',
    ];
    return parts.isEmpty ? '0 min' : parts.join(' ');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final invalid = endDate.isBefore(startDate);

    final startField = _DateTimeField(
      key: const ValueKey('event-form-start'),
      label: l.eventFormStartLabel,
      date: startDate.toLocal(),
      onTap: onStartTap,
    );
    final endField = _DateTimeField(
      key: const ValueKey('event-form-end'),
      label: l.eventFormEndLabel,
      date: endDate.toLocal(),
      onTap: onEndTap,
      invalid: invalid,
    );

    return cardBuilder(
      title: title,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              children: [
                Flexible(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: cs.onSurface,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    invalid
                        ? l.endDateMustBeAfterStartDate
                        : l.eventFormDuration(
                            formatDuration(endDate.difference(startDate))),
                    key: const ValueKey('event-form-duration'),
                    maxLines: 2,
                    textAlign: TextAlign.end,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: invalid ? cs.error : cs.onSurfaceVariant,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          LayoutBuilder(
            builder: (context, constraints) {
              if (constraints.maxWidth >= WorkVisitStyle.pairedFieldsMinWidth) {
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: startField),
                    const SizedBox(width: 12),
                    Expanded(child: endField),
                  ],
                );
              }
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  startField,
                  const SizedBox(height: 12),
                  endField,
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _DateTimeField extends StatelessWidget {
  final String label;
  final DateTime date;
  final VoidCallback onTap;
  final bool invalid;

  const _DateTimeField({
    super.key,
    required this.label,
    required this.date,
    required this.onTap,
    this.invalid = false,
  });

  String _dateLabel(AppLocalizations l) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final dateOnly = DateTime(date.year, date.month, date.day);
    final formatted = DateFormat('EEE d MMM', l.localeName).format(date);
    if (dateOnly == today) return '${l.today}, $formatted';
    if (dateOnly == today.add(const Duration(days: 1))) {
      return '${l.tomorrow}, $formatted';
    }
    if (date.year != now.year) {
      return DateFormat('EEE d MMM y', l.localeName).format(date);
    }
    return formatted;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final textStyle = WorkVisitStyle.fieldTextStyle(context);
    final dateText = _dateLabel(l);
    final timeText = DateFormat.jm(l.localeName).format(date);
    final borderColor = invalid ? cs.error : cs.outlineVariant;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        WorkVisitFieldLabel(label),
        Semantics(
          button: true,
          label: label,
          value: '$dateText, $timeText',
          excludeSemantics: true,
          child: Material(
            type: MaterialType.transparency,
            shape: RoundedRectangleBorder(
              borderRadius: WorkVisitStyle.fieldRadius,
              side: BorderSide(color: borderColor),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onTap,
              child: ConstrainedBox(
                constraints:
                    const BoxConstraints(minHeight: WorkVisitStyle.fieldHeight),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: Row(
                    children: [
                      Icon(Icons.calendar_today_outlined,
                          size: 17, color: cs.primary),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          child: Text(
                            dateText,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: textStyle,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        timeText,
                        maxLines: 1,
                        style: textStyle.copyWith(
                          fontWeight: FontWeight.w600,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
