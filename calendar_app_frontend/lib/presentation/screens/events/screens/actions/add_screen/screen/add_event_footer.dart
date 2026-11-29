import 'package:flutter/material.dart';
import 'package:hexora/theme/typography/typography_extension.dart';

/// Footer anchored under the event form: what still blocks the primary action
/// on the left, Cancel and the primary action on the right, in one row.
/// Narrow panels stack the hint above the actions instead of squeezing them.
class AddEventFooter extends StatelessWidget {
  const AddEventFooter({
    super.key,
    required this.hint,
    required this.ready,
    required this.submitLabel,
    required this.onSubmit,
    this.onCancel,
    this.quickMode = false,
    this.flat = false,
  });

  /// Empty when nothing is missing.
  final String hint;
  final bool ready;
  final String submitLabel;
  final VoidCallback onSubmit;
  final VoidCallback? onCancel;
  final bool quickMode;

  /// Dialog style: a top border instead of elevation, and 24px gutters that
  /// match the form.
  final bool flat;

  static const double stackBelowWidth = 420;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final typo = AppTypography.of(context);
    final hintText = Text(
      hint,
      key: const ValueKey('event-form-submit-hint'),
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: typo.bodySmall.copyWith(color: cs.onSurfaceVariant),
    );
    final actions = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (onCancel != null) ...[
          TextButton(
            key: const ValueKey('event-form-cancel'),
            onPressed: onCancel,
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          const SizedBox(width: 8),
        ],
        Flexible(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: 44,
              minWidth: quickMode ? 140 : 150,
            ),
            child: FilledButton.icon(
              key: const ValueKey('event-form-submit'),
              onPressed: ready ? onSubmit : null,
              icon: const Icon(Icons.add_rounded, size: 18),
              label: Text(submitLabel),
            ),
          ),
        ),
      ],
    );

    return Material(
      color: cs.surface,
      elevation: flat ? 0 : 2,
      shape: flat ? Border(top: BorderSide(color: cs.outlineVariant)) : null,
      child: SafeArea(
        top: false,
        minimum: flat
            ? const EdgeInsets.fromLTRB(24, 12, 24, 14)
            : const EdgeInsets.fromLTRB(16, 10, 16, 12),
        child: LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth < stackBelowWidth) {
              return Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (hint.isNotEmpty) ...[hintText, const SizedBox(height: 8)],
                  Align(alignment: Alignment.centerRight, child: actions),
                ],
              );
            }
            return Row(
              children: [
                Expanded(child: hintText),
                const SizedBox(width: 16),
                actions,
              ],
            );
          },
        ),
      ),
    );
  }
}
