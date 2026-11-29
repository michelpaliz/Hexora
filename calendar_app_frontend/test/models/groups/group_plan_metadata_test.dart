import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/groups/group.dart';

void main() {
  test('reads plan dates and status supplied by the backend', () {
    final group = Group.fromJson({
      '_id': 'business-1',
      'name': 'Alondra Studio',
      'ownerId': 'owner-1',
      'userRoles': const {'owner-1': 'owner'},
      'userIds': const ['owner-1'],
      'createdTime': '2026-01-01T00:00:00.000Z',
      'description': '',
      'plan': const {'name': 'Hexora Business'},
      'subscription': const {
        'status': 'active',
        'freePeriodEndsAt': '2027-11-29T00:00:00.000Z',
      },
    });

    expect(group.planName, 'Hexora Business');
    expect(group.subscriptionStatus, 'active');
    expect(group.freePeriodEndsAt, DateTime.utc(2027, 11, 29));
  });
}
