import 'package:flutter/material.dart';

import '../add_client_controller.dart';

class ClientDocumentTypesSection extends StatelessWidget {
  const ClientDocumentTypesSection({
    super.key,
    required this.controller,
    required this.showValidation,
    required this.onChanged,
  });

  final AddClientController controller;
  final bool showValidation;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final isSpanish = Localizations.localeOf(context).languageCode == 'es';
    final colors = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final hasError = showValidation && !controller.hasDocumentType;

    Widget option({
      required String title,
      required String subtitle,
      required bool value,
      required ValueChanged<bool> setValue,
    }) {
      return CheckboxListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 10),
        controlAffinity: ListTileControlAffinity.leading,
        dense: true,
        value: value,
        title: Text(title, style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
        subtitle: Text(subtitle, style: text.bodySmall),
        onChanged: (next) {
          setValue(next == true);
          onChanged();
        },
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: BorderSide(
            color: hasError ? colors.error : colors.outlineVariant,
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: Text(
            isSpanish ? 'Documentos del cliente' : 'Customer documents',
            style: text.titleSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          isSpanish
              ? 'Selecciona los documentos que puedes crear para este cliente.'
              : 'Select the documents that can be created for this customer.',
          style: text.bodySmall?.copyWith(color: colors.onSurfaceVariant),
        ),
        const SizedBox(height: 10),
        option(
          title: isSpanish ? 'Facturas' : 'Invoices',
          subtitle: isSpanish
              ? 'Documentos fiscales y facturación.'
              : 'Fiscal documents and invoicing.',
          value: controller.invoicesEnabled,
          setValue: controller.setInvoicesEnabled,
        ),
        const SizedBox(height: 8),
        option(
          title: isSpanish ? 'Recibos' : 'Receipts',
          subtitle: isSpanish
              ? 'Cobros y recibos independientes.'
              : 'Payments and independent receipts.',
          value: controller.receiptsEnabled,
          setValue: controller.setReceiptsEnabled,
        ),
        if (hasError) ...[
          const SizedBox(height: 6),
          Text(
            isSpanish
                ? 'Selecciona al menos un tipo de documento.'
                : 'Select at least one document type.',
            style: text.bodySmall?.copyWith(color: colors.error),
          ),
        ],
      ],
    );
  }
}
