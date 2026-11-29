import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/groups/group_features.dart';

void main() {
  test('Time & Pay is included when feature settings are absent', () {
    final features = GroupFeatures.fromJson(const {});

    expect(features.timeTracking.enabled, isTrue);
  });

  test('legacy disabled settings do not disable Time & Pay', () {
    final features = GroupFeatures.fromJson(const {
      'timeTracking': {'enabled': false, 'currency': 'EUR'},
    });

    expect(features.timeTracking.enabled, isTrue);
    expect(features.timeTracking.currency, 'EUR');
  });
}
