import 'dart:typed_data';

import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/services/shared/simple_xlsx.dart';

/// Exports the exact displayed selection; no server-side filter reinterpretation.
Uint8List buildFilteredInvoicesExcel({
  required List<Invoice> invoices,
  Map<String, String> clientNames = const {},
  String defaultCurrency = 'EUR',
  bool spanish = true,
}) {
  final rows = <List<Object?>>[
    spanish
        ? [
            'ID',
            'Factura',
            'Cliente',
            'Fecha',
            'Estado',
            'Moneda',
            'Base',
            'IVA',
            'Total',
            'Vinculada'
          ]
        : [
            'ID',
            'Invoice',
            'Customer',
            'Date',
            'Status',
            'Currency',
            'Subtotal',
            'Tax',
            'Total',
            'Linked'
          ],
    for (final invoice in invoices)
      [
        invoice.id,
        invoice.displayNumber(draftLabel: spanish ? 'Borrador' : 'Draft'),
        invoice.billingName?.trim().isNotEmpty == true
            ? invoice.billingName!
            : clientNames[invoice.clientId] ?? invoice.clientName ?? '',
        (invoice.issueDate ?? invoice.registeredAt)
                ?.toIso8601String()
                .split('T')
                .first ??
            '',
        invoice.status ?? '',
        invoice.currency ?? defaultCurrency,
        invoice.subtotal,
        invoice.taxTotal,
        invoice.total,
        invoice.isLinkedResolved ? (spanish ? 'Sí' : 'Yes') : 'No',
      ],
  ];
  return buildSimpleXlsx(
    rows: rows,
    sheetName: spanish ? 'Facturas' : 'Invoices',
    columnWidths: const [28, 18, 40, 16, 16, 16, 16, 16, 16, 16],
  );
}
