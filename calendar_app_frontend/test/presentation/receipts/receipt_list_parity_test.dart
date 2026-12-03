import 'dart:convert';

import 'package:archive/archive.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/models/receipt/receipt_line.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/views/group_receipts_view.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_split_view.dart';
import 'package:hexora/services/receipts/filtered_receipts_excel.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

Receipt _receipt(
  int index, {
  String status = 'issued',
  DateTime? issueDate,
  DateTime? registeredAt,
  String concept = 'Limpieza mensual',
  String? notes,
}) =>
    Receipt(
      id: 'r$index',
      groupId: 'group',
      clientId: index.isEven ? 'c1' : 'c2',
      receiptNumber: status == 'issued' ? 'R0${20 + index}.26' : null,
      status: status,
      issueDate: issueDate ?? DateTime(2026, 11, 20 - index),
      registeredAt: registeredAt,
      subtotal: 100 + index,
      total: 100 + index,
      notes: notes,
      lines: [
        ReceiptLine(
          description: concept,
          quantity: 1,
          unit: 'unit',
          unitPrice: 100 + index,
        ),
      ],
    );

Future<void> _pump(
  WidgetTester tester, {
  required double width,
  List<Receipt> drafts = const [],
  List<Receipt> receipts = const [],
  int tab = 1,
  Future<void> Function(List<Receipt>)? onIssueSelected,
  ValueChanged<Receipt>? onSelect,
}) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 800);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
  final mode = ValueNotifier<DocumentViewMode?>(DocumentViewMode.list);
  addTearDown(mode.dispose);
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.forPlatform(Brightness.light,
        platform: TargetPlatform.windows),
    locale: const Locale('es'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: GroupReceiptsView(
        drafts: drafts,
        receipts: receipts,
        clients: [
          GroupClient(id: 'c1', name: 'Marco Bundi'),
          GroupClient(id: 'c2', name: 'Las Alondras Playa'),
        ],
        billingProfile: null,
        selectedReceipt: null,
        onSelectReceipt: onSelect ?? (_) {},
        onCreateReceipt: () {},
        onEditReceipt: (_) {},
        onIssueReceipt: (_) {},
        onIssueSelectedReceipts: onIssueSelected,
        onMarkReceiptSent: (_) {},
        onMarkReceiptUnsent: (_) {},
        onDeleteReceipt: (_) {},
        onPreviewPdf: (_) async {},
        onDownloadPdf: (_) {},
        onImportJson: (_) {},
        onLoadInlinePdf: (_) async => null,
        initialTabIndex: tab,
        showHeaderTabs: false,
        modeNotifier: mode,
      ),
    ),
  ));
  await tester.pumpAndSettle();
}

Future<void> _search(WidgetTester tester, String text) async {
  await tester.enterText(
    find.byWidgetPredicate((widget) =>
        widget is TextField &&
        widget.decoration?.hintText == 'Buscar recibos o clientes...'),
    text,
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('wide table uses invoice column order and receipt wording',
      (tester) async {
    await _pump(tester, width: 1700, receipts: [
      for (var i = 0; i < 4; i++) _receipt(i),
    ]);
    expect(tester.takeException(), isNull);

    // Date sits between the number and the client, as in invoices.
    final recibo = tester.getTopLeft(find.text('Recibo').first).dx;
    final fecha = tester.getTopLeft(find.text('Fecha').first).dx;
    final cliente = tester.getTopLeft(find.text('Cliente').first).dx;
    expect(recibo < fecha && fecha < cliente, isTrue);

    expect(find.text('Concepto'), findsOneWidget);
    expect(find.text('Limpieza mensual'), findsNWidgets(4));
    expect(find.text('Emitido'), findsNWidgets(4));
    expect(find.text('Emitida'), findsNothing);
    expect(find.textContaining('EUR'), findsNothing);
    expect(find.textContaining(RegExp(r'100,00\s€')), findsWidgets);

    // Receipts have no VAT: no "IVA —" placeholder in the footer.
    expect(find.byKey(const ValueKey('invoice-footer-vat')), findsNothing);
    expect(find.byKey(const ValueKey('invoice-footer-total')), findsOneWidget);
  });

  for (final width in [1000.0, 820.0, 390.0]) {
    testWidgets('receipt list lays out without overflow at $width',
        (tester) async {
      await _pump(tester, width: width, receipts: [
        for (var i = 0; i < 6; i++) _receipt(i, notes: 'Pagado en efectivo'),
      ]);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('row shows the same issue date the list groups by',
      (tester) async {
    await _pump(tester, width: 1700, receipts: [
      _receipt(
        0,
        issueDate: DateTime(2026, 11, 3),
        registeredAt: DateTime(2026, 10, 29),
      ),
    ]);
    expect(
        find.textContaining(RegExp('noviembre de 2026', caseSensitive: false)),
        findsOneWidget);
    expect(find.textContaining(RegExp('octubre', caseSensitive: false)),
        findsNothing);
    expect(find.textContaining('3 nov'), findsOneWidget);
    expect(find.textContaining('29 oct'), findsNothing);
  });

  testWidgets('search covers concepts and notes and shows filter state',
      (tester) async {
    await _pump(tester, width: 1700, receipts: [
      _receipt(0, concept: 'Jardinería'),
      _receipt(1, concept: 'Piscina', notes: 'Llaves en recepción'),
      _receipt(2, concept: 'Piscina'),
    ]);
    await _search(tester, 'piscina');
    expect(find.text('Jardinería'), findsNothing);
    expect(find.text('Piscina'), findsNWidgets(2));
    expect(find.text('Búsqueda activa'), findsOneWidget);
    expect(find.text('Filtrados 2 de 3'), findsWidgets);

    await _search(tester, 'recepción');
    expect(find.text('Piscina'), findsOneWidget);

    // Normalised number search, as in invoices: "r021" finds R021.26.
    await _search(tester, 'r02126');
    expect(find.text('R021.26'), findsOneWidget);
    expect(find.text('R020.26'), findsNothing);
  });

  testWidgets('drafts tab offers "Emitir todos" for the visible drafts',
      (tester) async {
    List<Receipt>? issued;
    await _pump(
      tester,
      width: 1700,
      tab: 0,
      drafts: [
        for (var i = 0; i < 3; i++) _receipt(i, status: 'draft'),
      ],
      onIssueSelected: (receipts) async => issued = receipts,
    );
    final issueAll = find.byKey(const ValueKey('receipt-issue-all'));
    expect(issueAll, findsOneWidget);
    expect(find.text('Emitir todos (3)'), findsOneWidget);
    await tester.tap(issueAll);
    await tester.pumpAndSettle();
    expect(issued?.map((r) => r.id), ['r0', 'r1', 'r2']);
  });

  testWidgets('issued tab has no issue action but can export to Excel',
      (tester) async {
    await _pump(tester, width: 1700, receipts: [_receipt(0)]);
    expect(find.byKey(const ValueKey('receipt-issue-all')), findsNothing);
    expect(find.byKey(const ValueKey('receipt-export-excel')), findsOneWidget);
  });

  test('Excel export contains exactly the given receipts', () {
    final bytes = buildFilteredReceiptsExcel(
      receipts: [
        _receipt(0, concept: 'Jardinería', notes: 'Efectivo'),
        _receipt(1, status: 'draft'),
      ],
      clientNames: const {'c1': 'Marco Bundi', 'c2': 'Las Alondras Playa'},
    );
    final archive = ZipDecoder().decodeBytes(bytes);
    final sheet = utf8.decode(
        archive.findFile('xl/worksheets/sheet1.xml')!.content as List<int>);
    final workbook = utf8
        .decode(archive.findFile('xl/workbook.xml')!.content as List<int>);
    expect(workbook, contains('name="Recibos"'));
    expect(RegExp('<row ').allMatches(sheet).length, 3);
    expect(sheet, contains('R020.26'));
    expect(sheet, contains('Marco Bundi'));
    expect(sheet, contains('Jardinería'));
    expect(sheet, contains('Efectivo'));
    expect(sheet, contains('Emitido'));
    expect(sheet, contains('Borrador'));
    expect(sheet, contains('autoFilter ref="A1:J3"'));
  });
}
