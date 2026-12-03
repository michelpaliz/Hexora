import 'dart:typed_data';

import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/services/shared/simple_xlsx.dart';

/// Exports exactly the receipts shown in the list, in the displayed order.
Uint8List buildFilteredReceiptsExcel({
  required List<Receipt> receipts,
  Map<String, String> clientNames = const {},
  bool spanish = true,
}) {
  String clientName(Receipt receipt) {
    final snapshot = receipt.clientSnapshot?.legalName?.trim() ?? '';
    if (snapshot.isNotEmpty) return snapshot;
    final manual = receipt.clientName?.trim() ?? '';
    if (manual.isNotEmpty) return manual;
    return clientNames[receipt.clientId] ?? '';
  }

  String status(Receipt receipt) {
    final raw = (receipt.status ?? '').trim().toLowerCase();
    if (raw.contains('void') || raw.contains('cancel')) {
      return spanish ? 'Anulado' : 'Void';
    }
    if (raw.contains('issue')) return spanish ? 'Emitido' : 'Issued';
    return spanish ? 'Borrador' : 'Draft';
  }

  String delivery(Receipt receipt) {
    final raw = receipt.deliveryStatus.trim().toLowerCase();
    if (raw == 'sent' || raw == 'delivered') {
      return spanish ? 'Enviado' : 'Sent';
    }
    if (raw == 'failed') return spanish ? 'Error de envío' : 'Failed';
    return spanish ? 'No enviado' : 'Not sent';
  }

  num total(Receipt receipt) =>
      receipt.total ??
      receipt.lines.fold<num>(
        0,
        (sum, line) => sum + (line.total ?? (line.quantity * line.unitPrice)),
      );

  final rows = <List<Object?>>[
    spanish
        ? [
            'ID',
            'Recibo',
            'Cliente',
            'Fecha',
            'Estado',
            'Envío',
            'Concepto',
            'Notas',
            'Base',
            'Total',
          ]
        : [
            'ID',
            'Receipt',
            'Customer',
            'Date',
            'Status',
            'Delivery',
            'Description',
            'Notes',
            'Subtotal',
            'Total',
          ],
    for (final receipt in receipts)
      [
        receipt.id,
        (receipt.receiptNumber ?? '').trim().isEmpty
            ? (spanish ? 'Borrador' : 'Draft')
            : receipt.receiptNumber!.trim(),
        clientName(receipt),
        (receipt.issueDate ?? receipt.registeredAt)
                ?.toIso8601String()
                .split('T')
                .first ??
            '',
        status(receipt),
        delivery(receipt),
        receipt.lines
            .map((line) => line.description.trim())
            .where((text) => text.isNotEmpty)
            .join(' | '),
        receipt.notes?.trim() ?? '',
        receipt.subtotal,
        total(receipt),
      ],
  ];
  return buildSimpleXlsx(
    rows: rows,
    sheetName: spanish ? 'Recibos' : 'Receipts',
    columnWidths: const [28, 16, 36, 14, 14, 16, 44, 32, 14, 14],
  );
}
