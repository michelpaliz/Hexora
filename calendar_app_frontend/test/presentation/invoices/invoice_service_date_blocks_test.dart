import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_block_payload.dart';
import 'package:hexora/models/invoice/invoice_line.dart';

void main() {
  test('an undated line does not inherit the previous item date', () {
    final payload = buildInvoiceBlocksPayload(const [
      InvoiceBlock(type: InvoiceBlockType.item, description: 'First',
          serviceDate: '2023-10-19'),
      InvoiceBlock(type: InvoiceBlockType.item, description: 'Second'),
    ]);
    expect(payload.last.serviceDate, isNull);
  });

  test('explicit removal survives saving and reopening beneath a date header', () {
    const dated = InvoiceBlock(type: InvoiceBlockType.item,
        description: 'Work', serviceDate: '2023-10-19');
    final cleared = dated.copyWith(serviceDate: null);
    expect(cleared.serviceDateCleared, isTrue);
    final saved = buildInvoiceBlocksPayload([
      const InvoiceBlock(type: InvoiceBlockType.date, title: '19/10/2023'),
      cleared,
    ]).map((block) => block.toJson()).toList();
    final reopened = invoiceBlocksForEditor(saved.map(InvoiceBlock.fromJson));
    expect(reopened.single.serviceDate, isNull);
    expect(reopened.single.serviceDateCleared, isTrue);
    final restored = reopened.single.copyWith(serviceDate: '2026-10-19');
    expect(restored.serviceDateCleared, isFalse);
    expect(restored.serviceDate, '2026-10-19');
  });

  test('line copies distinguish omitted dates from explicit null', () {
    const line = InvoiceLine(invoiceId: 'invoice', position: 1,
        description: 'Work', unitPrice: 20, serviceDate: '2023-10-19');
    expect(line.copyWith(unitPrice: 30).serviceDate, '2023-10-19');
    final cleared = line.copyWith(serviceDate: null).toJson();
    expect(cleared.containsKey('serviceDate'), isTrue);
    expect(cleared['serviceDate'], isNull);
  });

  test('saved blocks include date headers between their corresponding items',
      () {
    final payload = buildInvoiceBlocksPayload(const [
      InvoiceBlock(
        type: InvoiceBlockType.item,
        description: 'B30: Arreglar mampara',
        serviceDate: '06-07-2026',
      ),
      InvoiceBlock(
        type: InvoiceBlockType.item,
        description: 'B25: Cambiar pulsador',
        serviceDate: '06/07/2026',
      ),
      InvoiceBlock(
        type: InvoiceBlockType.item,
        description: 'C9: Arreglar grifo',
        serviceDate: '07-07-2026',
      ),
    ]).map((block) => block.toJson()).toList();

    expect(payload, [
      {'type': 'date', 'level': 0, 'title': '06/07/2026'},
      {
        'type': 'item',
        'serviceDate': '2026-07-06',
        'description': 'B30: Arreglar mampara',
      },
      {
        'type': 'item',
        'serviceDate': '2026-07-06',
        'description': 'B25: Cambiar pulsador',
      },
      {'type': 'date', 'level': 0, 'title': '07/07/2026'},
      {
        'type': 'item',
        'serviceDate': '2026-07-07',
        'description': 'C9: Arreglar grifo',
      },
    ]);
  });

  test('legacy date blocks become line service dates in the editor', () {
    final blocks = invoiceBlocksForEditor(const [
      InvoiceBlock(
        type: InvoiceBlockType.date,
        title: '06/07/2026',
        level: 0,
      ),
      InvoiceBlock(
        type: InvoiceBlockType.item,
        description: 'B30: Arreglar mampara',
      ),
    ]);

    expect(blocks, hasLength(1));
    expect(blocks.single.type, InvoiceBlockType.item);
    expect(blocks.single.serviceDate, '2026-07-06');
  });
}
