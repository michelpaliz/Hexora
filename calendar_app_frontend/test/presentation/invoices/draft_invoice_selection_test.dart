import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_invoices_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/invoice_row_item.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets(
      'modifier selection issues only selected drafts and prunes removed rows',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1500, 1000);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    var drafts = List.generate(
        5,
        (i) => Invoice(
            id: 'draft-$i',
            invoiceNumber: '',
            groupId: '',
            clientId: 'client',
            status: 'draft'));
    List<String> submitted = [];
    var previews = 0;
    late StateSetter update;
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.forPlatform(Brightness.light,
          platform: TargetPlatform.windows),
      locale: const Locale('en'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(body: StatefulBuilder(builder: (context, setState) {
        update = setState;
        return GroupInvoicesInvoicesView(
          drafts: drafts,
          invoices: const [],
          clients: [GroupClient(id: 'client', name: 'Client')],
          billingProfile: null,
          group: Group(
              id: '',
              name: 'Business',
              ownerId: 'owner',
              userRoles: const {},
              userIds: const [],
              createdTime: DateTime(2026),
              description: ''),
          selectedInvoice: null,
          onSelectInvoice: (_) => previews++,
          onDeleteInvoice: (_) {},
          onEditDraft: (_) {},
          onIssueDraft: (_) async {},
          onIssueAllDrafts: (rows) =>
              submitted = rows.map((row) => row.id).toList(),
          onCreateInvoice: () {},
          onRefresh: () {},
          sortState: const InvoiceSortState(
              by: InvoiceSortBy.date, dir: InvoiceSortDir.desc),
          onSortBySelected: (_) {},
          showHeaderTabs: false,
        );
      })),
    ));
    await tester.pumpAndSettle();
    Future<void> click(int index, [LogicalKeyboardKey? modifier]) async {
      if (modifier != null) await tester.sendKeyDownEvent(modifier);
      final row = find.byWidgetPredicate(
          (w) => w is InvoiceListItem && w.invoice.id == 'draft-$index');
      await tester.tap(row);
      if (modifier != null) await tester.sendKeyUpEvent(modifier);
      await tester.pumpAndSettle();
    }

    Future<void> issue(int count) async {
      await tester.tap(find.text('Issue selected ($count)'));
      await tester.pumpAndSettle();
    }

    await click(1, LogicalKeyboardKey.controlLeft);
    await click(3, LogicalKeyboardKey.shiftLeft);
    await issue(3);
    expect(submitted, ['draft-1', 'draft-2', 'draft-3']);
    expect(previews, 0);
    await click(2, LogicalKeyboardKey.controlLeft);
    await click(4, LogicalKeyboardKey.metaLeft);
    await issue(3);
    expect(submitted, ['draft-1', 'draft-3', 'draft-4']);
    update(() => drafts = drafts.where((row) => row.id != 'draft-3').toList());
    await tester.pumpAndSettle();
    await issue(2);
    expect(submitted, ['draft-1', 'draft-4']);
    await click(0);
    await issue(1);
    expect(submitted, ['draft-0']);
    expect(previews, 1);
    await tester.tap(find.byTooltip('Clear draft selection'));
    await tester.pumpAndSettle();
    expect(find.text('Issue all'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
