import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_screen.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';

/// Below this viewport size the editor opens full screen instead.
const double kAddEventDialogMinWidth = 700;
const double kAddEventDialogMinHeight = 650;

/// Desktop width of the full and quick editors.
const double kAddEventDialogWidth = 800;
const double kAddEventQuickDialogWidth = 580;

/// Opens the "Añadir evento" editor. On desktop it is a centred dialog that
/// sizes itself to the form (at most 90% of the viewport height); on compact
/// viewports it is full screen. Resolves to true when an event was created.
Future<bool?> showAddEventDialog(
  BuildContext context, {
  required Group group,
  DateTime? start,
  DateTime? end,
  bool quickInitially = false,
  @visibleForTesting
  Widget Function(BuildContext context, AddEventEditorSlot slot)?
      debugEditorBuilder,
}) async {
  FocusManager.instance.primaryFocus?.unfocus();
  await Future<void>.delayed(Duration.zero);
  if (!context.mounted) return null;
  var quickMode = quickInitially;
  var dismissing = false;
  return showHexoraDialog<bool>(
    context: context,
    barrierDismissible: false,
    requestFocus: true,
    builder: (dialogContext) => StatefulBuilder(
      builder: (context, setDialogState) {
        final media = MediaQuery.sizeOf(context);
        final compactViewport = media.width < kAddEventDialogMinWidth ||
            media.height < kAddEventDialogMinHeight;
        final available = (media.width - 48).clamp(320.0, double.infinity);
        final width =
            (quickMode ? kAddEventQuickDialogWidth : kAddEventDialogWidth)
                .clamp(320.0, available);

        Future<void> dismissEditor(bool result) async {
          if (dismissing) return;
          dismissing = true;
          FocusManager.instance.primaryFocus?.unfocus();
          await Future<void>.delayed(Duration.zero);
          if (context.mounted) Navigator.of(context).pop(result);
        }

        Future<void> expandEditor() async {
          FocusManager.instance.primaryFocus?.unfocus();
          await Future<void>.delayed(Duration.zero);
          if (context.mounted) setDialogState(() => quickMode = false);
        }

        final slot = AddEventEditorSlot(
          fitContent: !compactViewport,
          quickMode: quickMode,
          onCancel: () => unawaited(dismissEditor(false)),
          onCreated: () => unawaited(dismissEditor(true)),
          onMoreOptions: quickMode ? () => unawaited(expandEditor()) : null,
        );
        final editor = debugEditorBuilder?.call(context, slot) ??
            AddEventScreen(
              key: const ValueKey('calendar-add-event-editor'),
              group: group,
              embedded: true,
              quickMode: quickMode,
              useStickyFooter: true,
              fitContent: slot.fitContent,
              initialStartDate: start,
              initialEndDate: end,
              onMoreOptions: slot.onMoreOptions,
              onCancel: slot.onCancel,
              onCreated: slot.onCreated,
            );

        final header = _AddEventDialogHeader(
          onClose: () => unawaited(dismissEditor(false)),
        );

        if (compactViewport) {
          return Dialog.fullscreen(
            child: Material(
              color: Theme.of(context).colorScheme.surface,
              child: SafeArea(
                bottom: false,
                child: Column(
                  children: [
                    header,
                    const Divider(height: 1),
                    Expanded(child: editor),
                  ],
                ),
              ),
            ),
          );
        }

        return Dialog(
          key: const ValueKey('add-event-dialog'),
          insetPadding:
              const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          child: AnimatedContainer(
            duration: HexoraMotion.duration(context, HexoraMotion.fast),
            curve: HexoraMotion.enter,
            width: width,
            // No fixed height: the dialog follows the form and only caps it.
            constraints: BoxConstraints(maxHeight: media.height * 0.9),
            child: Material(
              color: Theme.of(context).colorScheme.surface,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  header,
                  const Divider(height: 1),
                  Flexible(child: editor),
                ],
              ),
            ),
          ),
        );
      },
    ),
  );
}

/// What the dialog hands to its editor.
class AddEventEditorSlot {
  const AddEventEditorSlot({
    required this.fitContent,
    required this.quickMode,
    required this.onCancel,
    required this.onCreated,
    this.onMoreOptions,
  });

  final bool fitContent;
  final bool quickMode;
  final VoidCallback onCancel;
  final VoidCallback onCreated;
  final VoidCallback? onMoreOptions;
}

class _AddEventDialogHeader extends StatelessWidget {
  const _AddEventDialogHeader({required this.onClose});

  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final l = AppLocalizations.of(context)!;
    return Padding(
      key: const ValueKey('add-event-dialog-header'),
      padding: const EdgeInsets.fromLTRB(24, 6, 12, 6),
      child: Row(
        children: [
          Icon(Icons.event_rounded, size: 20, color: theme.colorScheme.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              l.addEvent,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.w700),
            ),
          ),
          IconButton(
            tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
            onPressed: onClose,
            visualDensity: VisualDensity.compact,
            icon: const Icon(Icons.close_rounded, size: 20),
          ),
        ],
      ),
    );
  }
}
