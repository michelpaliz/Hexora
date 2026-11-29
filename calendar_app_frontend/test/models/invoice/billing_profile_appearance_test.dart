import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/invoice/billing_profile.dart';

void main() {
  test('reads and writes invoice appearance settings', () {
    final profile = BillingProfile.fromJson(const {
      '_id': 'profile-1',
      'groupId': 'group-1',
      'legalName': 'Hexora Studio',
      'taxId': 'B12345678',
      'invoiceAccentColor': '#2563eb',
      'invoiceLayout': 'modern',
    });

    expect(profile.invoiceAccentColor, '#2563EB');
    expect(profile.invoiceLayout, 'modern');
    expect(profile.toPayload()['invoiceAccentColor'], '#2563EB');
    expect(profile.toPayload()['invoiceLayout'], 'modern');
  });

  test('uses backend defaults when appearance fields are absent', () {
    final profile = BillingProfile.fromJson(const {
      'groupId': 'group-1',
      'legalName': 'Hexora Studio',
      'taxId': 'B12345678',
    });

    expect(profile.invoiceAccentColor, '#2F7D2C');
    expect(profile.invoiceLayout, 'classic');
  });
}
