import 'package:flutter/material.dart';

/// The same explanation is available by hover, long press, or an explicit tap.
class InvoiceContextHelp extends StatelessWidget {
  final String message;
  const InvoiceContextHelp(this.message, {super.key});
  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: message,
        icon: const Icon(Icons.info_outline, size: 18),
        onPressed: () => showDialog<void>(
          context: context,
          builder: (context) => AlertDialog(
            content: Text(message),
            actions: [
              TextButton(
                  onPressed: () => Navigator.pop(context),
                  child:
                      Text(MaterialLocalizations.of(context).closeButtonLabel))
            ],
          ),
        ),
      );
}

class InvoiceContextHint extends StatelessWidget {
  final String message;
  const InvoiceContextHint(this.message, {super.key});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: Theme.of(context)
              .colorScheme
              .primaryContainer
              .withValues(alpha: .25),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.info_outline, size: 16),
          const SizedBox(width: 6),
          Expanded(
              child:
                  Text(message, style: Theme.of(context).textTheme.bodySmall)),
        ]),
      );
}
