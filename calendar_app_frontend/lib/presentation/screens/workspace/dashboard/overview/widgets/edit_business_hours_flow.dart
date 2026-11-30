import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/business_hours/edit_business_hours_dialog.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:provider/provider.dart';

/// Shows the business-hours editor, saves the result and reports the outcome.
/// Returns the updated business, or null when cancelled or saving failed.
Future<Group?> editGroupBusinessHours(BuildContext context, Group group) async {
  final l = AppLocalizations.of(context)!;
  final hours = await showBusinessHoursDialog(
    context,
    initial: group.businessHours,
  );
  if (hours == null || !context.mounted) return null;

  final domain = context.read<GroupDomain>();
  final rootNav = Navigator.of(context, rootNavigator: true);
  if (!rootNav.mounted) return null;
  showHexoraDialog<void>(
    context: rootNav.context,
    barrierDismissible: false,
    builder: (_) => const Center(child: CircularProgressIndicator()),
  );

  Group? updated;
  try {
    updated = await domain.setBusinessHours(groupId: group.id, hours: hours);
  } finally {
    if (rootNav.context.mounted) rootNav.pop();
  }

  if (!context.mounted) return updated;
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(
        updated != null
            ? l.businessHoursUpdateSuccess
            : l.businessHoursUpdateError,
      ),
    ),
  );
  return updated;
}
