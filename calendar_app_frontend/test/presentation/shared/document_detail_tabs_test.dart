import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_detail_tabs.dart';

void main() {
  for (final width in [320.0, 560.0]) {
    testWidgets('summary-first document tabs fit $width and switch content',
        (tester) async {
      tester.view.physicalSize = Size(width, 700);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: DocumentDetailTabs(
            dataLabel: 'Document details',
            linesLabel: 'Document lines',
            data: ListView(children: const [
              DocumentSummaryRow(
                label: 'Customer with a long business name',
                value: 'A customer with several words in its registered name',
              ),
              DocumentSummaryRow(label: 'Total', value: '123,456.78 €'),
            ]),
            lines: const Center(child: Text('Line contents')),
            preview: const Center(child: Text('PDF contents')),
            history: const Center(child: Text('History contents')),
          ),
        ),
      ));
      expect(find.text('123,456.78 €'), findsOneWidget);
      expect(find.text('PDF contents').hitTestable(), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Document lines'));
      await tester.pumpAndSettle();
      expect(find.text('Line contents').hitTestable(), findsOneWidget);
      await tester.tap(find.text('Preview'));
      await tester.pumpAndSettle();
      expect(find.text('PDF contents').hitTestable(), findsOneWidget);
      await tester.tap(find.text('History'));
      await tester.pumpAndSettle();
      expect(find.text('History contents').hitTestable(), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
