import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/groups/group_features.dart';

void main() {
  test('Time & Pay remains available and Premium Routes is parsed', () {
    final features = GroupFeatures.fromJson(const {
      'timeTracking': {'enabled': false, 'currency': 'EUR'},
      'premiumRoutes': true,
    });

    expect(features.timeTracking.enabled, isTrue);
    expect(features.premiumRoutes, isTrue);
  });

  test('Time & Pay defaults to standard access', () {
    final features = GroupFeatures.fromJson(const {});

    expect(features.timeTracking.enabled, isTrue);
    expect(features.premiumRoutes, isFalse);
  });
}
