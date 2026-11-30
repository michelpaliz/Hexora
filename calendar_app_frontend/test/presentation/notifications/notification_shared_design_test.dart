import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/shared/widgets/notifications/hexora_notification_components.dart';

void main() {
  for (final width in <double>[320, 360, 375, 390, 430, 768, 1440]) {
    testWidgets('shared notification card is responsive at $width dp',
        (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(width, 800);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: ListView(children: [
            HexoraNotificationCard(
              icon: Icons.receipt_long_outlined,
              iconColor: Colors.blue,
              title:
                  'A very long invoice notification title for a customer account',
              description:
                  'Invoice 429-26 was generated and is ready for review before sending.',
              timestamp: '9 min',
              unread: true,
              metadata: const [Chip(label: Text('429-26'))],
              actions: [
                TextButton(onPressed: () {}, child: const Text('Open')),
              ],
            ),
          ]),
        ),
      ));
      await tester.pumpAndSettle();

      expect(find.byType(HexoraNotificationCard), findsOneWidget);
      expect(tester.takeException(), isNull);
      expect(find.text('Unread'), findsNothing,
          reason: 'Unread state is represented by a semantic dot, not text.');
      expect(tester.getSize(find.byType(HexoraNotificationCard)).width,
          lessThanOrEqualTo(width));
    });
  }

  testWidgets('desktop notification content does not stretch indefinitely',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1600, 800);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: HexoraNotificationCard(
          icon: Icons.notifications_outlined,
          iconColor: Colors.blue,
          title: 'Notification',
          description: 'Description',
          timestamp: 'Now',
        ),
      ),
    ));

    final animated = tester.widget<AnimatedContainer>(find
        .descendant(
            of: find.byType(HexoraNotificationCard),
            matching: find.byType(AnimatedContainer))
        .first);
    expect(tester.getSize(find.byWidget(animated)).width,
        lessThanOrEqualTo(HexoraNotificationTokens.maxContentWidth));
  });
}
