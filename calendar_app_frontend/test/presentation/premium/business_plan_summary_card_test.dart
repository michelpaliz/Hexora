import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/premium/business_plan_summary_card.dart';

void main() {
  Group group({DateTime? freePeriodEndsAt}) => Group(
        id: 'business-1',
        name: 'Hexora Studio',
        ownerId: 'owner-1',
        userRoles: const {'owner-1': 'owner'},
        userIds: const ['owner-1'],
        createdTime: DateTime(2026),
        description: '',
        planName: 'Hexora',
        subscriptionStatus: 'active',
        freePeriodEndsAt: freePeriodEndsAt,
      );

  testWidgets('shows the selected business plan and opens plan management',
      (tester) async {
    var opened = false;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('es'),
        home: Scaffold(
          body: BusinessPlanSummaryCard(
            group: group(freePeriodEndsAt: DateTime(2027, 2, 10)),
            isEs: true,
            onTap: () => opened = true,
          ),
        ),
      ),
    );

    expect(find.byKey(const ValueKey('business-plan-summary-card')),
        findsOneWidget);
    expect(find.text('Mi plan'), findsOneWidget);
    expect(find.text('Hexora'), findsOneWidget);
    expect(find.text('Activo'), findsOneWidget);
    expect(find.text('Explorar Premium'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('business-plan-summary-card')));
    expect(opened, isTrue);
  });
}
