// presentation/d-event-section/screens/actions/add_screen/widgets/work_visit/work_visit_style.dart
import 'package:flutter/material.dart';

class WorkVisitStyle {
  static const EdgeInsets outerPadding = EdgeInsets.fromLTRB(0, 4, 0, 16);
  static const sectionGap = SizedBox(height: 16);
  static const afterSubmitGap = SizedBox(height: 16);

  /// Minimum height shared by every input in the event form.
  static const double fieldHeight = 46;

  /// Gap between a field label and its input.
  static const double labelGap = 6;

  /// Width from which paired fields (client + service, start + end) sit on
  /// one row instead of stacking.
  static const double pairedFieldsMinWidth = 520;

  static const EdgeInsets fieldPadding =
      EdgeInsets.symmetric(horizontal: 14, vertical: 12);

  static BorderRadius get fieldRadius => BorderRadius.circular(10);

  static ThemeData compactThemeOf(BuildContext context) {
    final base = Theme.of(context);
    return base.copyWith(
      visualDensity: const VisualDensity(horizontal: -1, vertical: -1),
      listTileTheme: base.listTileTheme.copyWith(
        dense: false,
        titleTextStyle: base.textTheme.bodyLarge?.copyWith(
            color: base.colorScheme.onSurface, fontWeight: FontWeight.w600),
        subtitleTextStyle: base.textTheme.bodyMedium
            ?.copyWith(color: base.colorScheme.onSurfaceVariant),
        minVerticalPadding: 0,
        contentPadding: EdgeInsets.zero,
      ),
    );
  }

  static TextStyle fieldTextStyle(BuildContext context) {
    final theme = Theme.of(context);
    return (theme.textTheme.bodyMedium ?? const TextStyle())
        .copyWith(fontSize: 14.5, color: theme.colorScheme.onSurface);
  }

  /// Subtle outlined decoration with a blue focus ring, shared by the text
  /// input and the picker fields so they line up at the same height.
  static InputDecoration fieldDecoration(
    BuildContext context, {
    String? hintText,
    Widget? suffixIcon,
    bool enabled = true,
  }) {
    final cs = Theme.of(context).colorScheme;
    OutlineInputBorder border(Color color, [double width = 1]) =>
        OutlineInputBorder(
          borderRadius: fieldRadius,
          borderSide: BorderSide(color: color, width: width),
        );
    return InputDecoration(
      hintText: hintText,
      hintStyle: fieldTextStyle(context).copyWith(color: cs.onSurfaceVariant),
      isDense: true,
      enabled: enabled,
      filled: true,
      fillColor:
          enabled ? Colors.transparent : cs.onSurface.withValues(alpha: 0.035),
      counterText: '',
      contentPadding: fieldPadding,
      constraints: const BoxConstraints(minHeight: fieldHeight),
      suffixIcon: suffixIcon,
      suffixIconConstraints: const BoxConstraints(minWidth: 36, minHeight: 20),
      border: border(cs.outlineVariant),
      enabledBorder: border(cs.outlineVariant),
      disabledBorder: border(cs.outlineVariant.withValues(alpha: 0.6)),
      focusedBorder: border(cs.primary, 1.6),
    );
  }
}

/// Small label shown above a form field, with optional trailing content.
class WorkVisitFieldLabel extends StatelessWidget {
  const WorkVisitFieldLabel(this.text, {super.key, this.trailing});

  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: WorkVisitStyle.labelGap),
      child: Row(
        children: [
          Expanded(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelLarge?.copyWith(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: theme.colorScheme.onSurface,
              ),
            ),
          ),
          if (trailing != null) ...[const SizedBox(width: 8), trailing!],
        ],
      ),
    );
  }
}

/// Muted helper line shown under a field.
class WorkVisitHelperText extends StatelessWidget {
  const WorkVisitHelperText(this.text, {super.key, this.isError = false});

  final String text;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 6, left: 2),
      child: Text(
        text,
        style: theme.textTheme.bodySmall?.copyWith(
          color: isError ? cs.error : cs.onSurfaceVariant,
          height: 1.3,
        ),
      ),
    );
  }
}
