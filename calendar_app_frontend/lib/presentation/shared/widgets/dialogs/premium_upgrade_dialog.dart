import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_navigation.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:provider/provider.dart';

Future<void> showPremiumUpgradeDialog(
  BuildContext context, {
  required String message,
}) async {
  final l = AppLocalizations.of(context)!;
  await showHexoraDialog<void>(
    context: context,
    builder: (ctx) {
      return AlertDialog(
        title: Text(l.error),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(l.cancel),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              final group = context.read<GroupDomain?>()?.currentGroup;
              if (group == null) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(l.upgradeToPremium)),
                );
                return;
              }
              openPremiumPlans(context, group: group);
            },
            child: Text(l.upgradeToPremium),
          ),
        ],
      );
    },
  );
}

Future<void> showManagedGroupLimitDialog(
  BuildContext context, {
  required String message,
}) async {
  final l = AppLocalizations.of(context)!;
  await showHexoraDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(l.error),
      content: Text(message),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: Text(l.confirm),
        ),
      ],
    ),
  );
}
