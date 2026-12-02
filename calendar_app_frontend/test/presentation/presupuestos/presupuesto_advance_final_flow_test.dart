import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/conversion/presupuesto_advance_final_flow.dart';

void main() {
  group('buildAdvanceInvoicePayload', () {
    test('builds payload with required/optional fields', () {
      final payload = buildAdvanceInvoicePayload(
        const AdvanceInvoiceConfigInput(
          percent: 70,
          description: '  Anticipo 70% presupuesto  ',
        ),
      );
      expect(payload['advanceConfig']['percent'], 70);
      expect(
          payload['advanceConfig']['description'], 'Anticipo 70% presupuesto');
    });

    test('throws for invalid percent', () {
      expect(
        () => buildAdvanceInvoicePayload(
          const AdvanceInvoiceConfigInput(percent: 0),
        ),
        throwsA(isA<ArgumentError>()),
      );
    });
  });

  group('buildFinalInvoicePayload', () {
    test('returns empty payload when advance invoice is not selected', () {
      expect(buildFinalInvoicePayload(), isEmpty);
      expect(buildFinalInvoicePayload(advanceInvoiceId: '   '), isEmpty);
    });

    test('includes trimmed advanceInvoiceId when selected', () {
      final payload = buildFinalInvoicePayload(advanceInvoiceId: '  adv-1  ');
      expect(payload['advanceInvoiceId'], 'adv-1');
    });
  });

  group('resolvePresupuestoInvoiceActionState', () {
    test('disables actions when status is not issued', () {
      final state = resolvePresupuestoInvoiceActionState(
        <String, dynamic>{'status': 'draft'},
      );
      expect(state.canCreateAdvance, isFalse);
      expect(state.canCreateFinal, isFalse);
      expect(state.canCreateFullFinal, isFalse);
    });

    test('enables complete final when issued without advance or final invoice',
        () {
      final state = resolvePresupuestoInvoiceActionState(
        <String, dynamic>{'status': 'issued'},
      );
      expect(state.canCreateAdvance, isTrue);
      expect(state.canCreateFinal, isFalse);
      expect(state.canCreateFullFinal, isTrue);
    });

    test('disables advance when an advance invoice already exists', () {
      final state = resolvePresupuestoInvoiceActionState(
        <String, dynamic>{
          'status': 'issued',
          'advanceInvoices': [
            {'_id': 'i1', 'invoiceType': 'advance', 'status': 'issued'}
          ],
        },
      );
      expect(state.canCreateAdvance, isFalse);
      expect(state.canCreateFinal, isTrue);
      expect(state.canCreateFullFinal, isFalse);
    });

    test('disables final when final invoice already exists', () {
      final state = resolvePresupuestoInvoiceActionState(
        <String, dynamic>{
          'status': 'issued',
          'relatedInvoices': [
            {'_id': 'i2', 'invoiceType': 'final', 'status': 'issued'}
          ],
        },
      );
      expect(state.canCreateAdvance, isTrue);
      expect(state.canCreateFinal, isFalse);
      expect(state.canCreateFullFinal, isFalse);
    });

    test('disables complete final when convertedFinalInvoiceId exists', () {
      final state = resolvePresupuestoInvoiceActionState(
        <String, dynamic>{
          'status': 'issued',
          'convertedFinalInvoiceId': 'final-1',
        },
      );
      expect(state.canCreateFullFinal, isFalse);
    });
  });

  group('extractLinkedInvoiceRecordsFromPresupuesto', () {
    test('preserves linked invoice date and amount for billing history', () {
      final records = extractLinkedInvoiceRecordsFromPresupuesto(
        <String, dynamic>{
          '_id': 'quote-1',
          'advanceInvoices': [
            <String, dynamic>{
              '_id': 'advance-1',
              'invoiceNumber': 'A-001',
              'invoiceType': 'advance',
              'status': 'issued',
              'issueDate': '2026-11-28T00:00:00.000Z',
              'totalAmount': 350.75,
              'sourcePresupuestoId': 'quote-1',
            },
          ],
        },
      );

      expect(records, hasLength(1));
      expect(records.single.issueDate, DateTime.utc(2026, 11, 28));
      expect(records.single.total, 350.75);
    });
  });
}
