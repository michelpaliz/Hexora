import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/views/group_receipts_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/widgets/receipt_list_item.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_split_view.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('receipt drafts support modifier range selection',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1500, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    final drafts = List.generate(
      5,
      (index) => Receipt(
        id: 'draft-$index',
        groupId: 'group',
        clientId: 'client',
        status: 'draft',
        registeredAt: DateTime(2026, 11, 30 - index),
        total: 100 + index,
      ),
    );
    final mode = ValueNotifier<DocumentViewMode?>(DocumentViewMode.list);
    addTearDown(mode.dispose);
    List<String> issued = [];

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.forPlatform(
        Brightness.light,
        platform: TargetPlatform.windows,
      ),
      locale: const Locale('es'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: GroupReceiptsView(
          drafts: drafts,
          receipts: const [],
          clients: [GroupClient(id: 'client', name: 'Cliente')],
          billingProfile: null,
          selectedReceipt: null,
          onSelectReceipt: (_) {},
          onCreateReceipt: () {},
          onEditReceipt: (_) {},
          onIssueReceipt: (_) {},
          onIssueSelectedReceipts: (rows) async {
            issued = rows.map((row) => row.id).toList();
          },
          onMarkReceiptSent: (_) {},
          onMarkReceiptUnsent: (_) {},
          onDeleteReceipt: (_) {},
          onPreviewPdf: (_) async {},
          onDownloadPdf: (_) {},
          onImportJson: (_) {},
          onLoadInlinePdf: (_) async => null,
          initialTabIndex: 0,
          showHeaderTabs: false,
          modeNotifier: mode,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    Future<void> click(int index, LogicalKeyboardKey modifier) async {
      await tester.sendKeyDownEvent(modifier);
      await tester.tap(find.byWidgetPredicate(
        (widget) =>
            widget is ReceiptListItem && widget.receipt.id == 'draft-$index',
      ));
      await tester.sendKeyUpEvent(modifier);
      await tester.pumpAndSettle();
    }

    await click(1, LogicalKeyboardKey.controlLeft);
    await click(3, LogicalKeyboardKey.shiftLeft);
    expect(find.text('Emitir (3)'), findsOneWidget);
    await tester.tap(find.text('Emitir (3)'));
    await tester.pumpAndSettle();
    expect(issued, ['draft-1', 'draft-2', 'draft-3']);
    expect(tester.takeException(), isNull);
  });
}
