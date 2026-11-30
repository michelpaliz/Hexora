import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/review/invoice_review_layout.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/review/invoice_review_summary.dart';
import 'package:hexora/presentation/shared/widgets/documents/hexora_pdf_viewer.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:pdfrx/pdfrx.dart';

// The widget runner has no PDFium; documents fail to load, which leaves the
// toolbar to test. Rendering itself is covered by the platform PDF tests.
class _FailingPdfEngine implements PdfrxEntryFunctions {
  @override
  Future<void> init() async {}

  @override
  Future<PdfDocument> openData(
    Uint8List data, {
    PdfPasswordProvider? passwordProvider,
    bool firstAttemptByEmptyPassword = true,
    String? sourceName,
    bool allowDataOwnershipTransfer = false,
    bool useProgressiveLoading = false,
    void Function()? onDispose,
  }) async =>
      throw const FormatException('Invalid PDF');

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

const _lines = [
  InvoiceReviewLine(
    title: 'Alquiler de maquinaria',
    detail: 'Mini excavadora',
    quantity: 2,
    unitPrice: 60,
    taxRate: 21,
    total: 145.2,
  ),
  InvoiceReviewLine(
    title: 'Limpieza de parking',
    quantity: 112,
    unitPrice: 20,
    taxRate: 21,
    total: 2710.4,
  ),
];

InvoiceReviewData _data({List<InvoiceReviewLine> lines = _lines}) =>
    InvoiceReviewData(
      clientName: 'Residencial Mediterráneo',
      isDraft: true,
      invoiceNumber: null,
      invoiceDate: DateTime(2026, 11, 29),
      dueDate: null,
      currency: 'EUR',
      lines: lines,
      grossSubtotal: 4718.9,
      discount: 0,
      taxableBase: 4718.9,
      tax: 990.97,
      total: 5709.87,
      emptyMessage: 'Añade líneas',
    );

int _previewInits = 0;

class _FakePreview extends StatefulWidget {
  const _FakePreview({required this.chrome});
  final InvoiceReviewPreviewChrome chrome;

  @override
  State<_FakePreview> createState() => _FakePreviewState();
}

class _FakePreviewState extends State<_FakePreview> {
  @override
  void initState() {
    super.initState();
    _previewInits++;
  }

  @override
  Widget build(BuildContext context) => Column(
        key: const ValueKey('fake-pdf'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            if (widget.chrome.leading != null) widget.chrome.leading!,
            const Spacer(),
            IconButton(
              key: const ValueKey('fake-maximize'),
              onPressed: widget.chrome.onToggleMaximized,
              icon: Icon(widget.chrome.maximized
                  ? Icons.close_fullscreen
                  : Icons.open_in_full),
            ),
          ]),
          const Expanded(child: ColoredBox(color: Colors.white)),
        ],
      );
}

Future<void> _pump(
  WidgetTester tester, {
  required double width,
  double height = 760,
  Brightness brightness = Brightness.light,
  InvoiceReviewData? data,
}) async {
  tester.view.physicalSize = Size(width, height);
  tester.view.devicePixelRatio = 1;
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.forPlatform(brightness, platform: TargetPlatform.windows),
    locale: const Locale('es'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: InvoiceReviewLayout(
        data: data ?? _data(),
        previewBuilder: (context, chrome) => _FakePreview(chrome: chrome),
      ),
    ),
  ));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => _previewInits = 0);

  group('helpers', () {
    test('formats money with the locale currency conventions', () {
      expect(formatInvoiceMoney(5709.87, locale: 'es', currency: 'EUR'),
          '5.709,87 €');
      expect(formatInvoiceMoney(5709.87, locale: 'en', currency: 'EUR'),
          '€5,709.87');
      expect(formatInvoiceMoney(10, locale: 'es', currency: ''), '10,00 €');
    });

    test('chooses the layout from the available content width', () {
      expect(invoiceReviewModeFor(1400), InvoiceReviewMode.split);
      expect(invoiceReviewModeFor(900), InvoiceReviewMode.split);
      expect(invoiceReviewModeFor(899), InvoiceReviewMode.tabs);
      expect(invoiceReviewModeFor(600), InvoiceReviewMode.tabs);
      expect(invoiceReviewModeFor(599), InvoiceReviewMode.mobile);
      expect(invoiceReviewDefaultSummaryWidth(1400), 420);
      expect(invoiceReviewDefaultSummaryWidth(1000), 270);
      expect(invoiceReviewDefaultSummaryWidth(2000), kInvoiceReviewSummaryMaxWidth);
    });
  });

  testWidgets('wide workspaces give the PDF about 70% beside the summary',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 1400);

    expect(find.byKey(const ValueKey('invoice-review-split')), findsOneWidget);
    final summary = tester
        .getSize(find.byKey(const ValueKey('invoice-review-summary-panel')));
    final pdf = tester.getSize(find.byKey(const ValueKey('fake-pdf')));
    expect(summary.width, 420);
    expect(pdf.width / 1400, greaterThan(0.68));
    expect(find.text('Revisar factura'), findsOneWidget);
    expect(find.text('Alquiler de maquinaria'), findsOneWidget);
    expect(find.text('Mini excavadora'), findsOneWidget);
    expect(find.text('5.709,87 €'), findsOneWidget);
    expect(find.textContaining('EUR 5'), findsNothing);
  });

  testWidgets('the summary collapses completely and comes back',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 1100);

    await tester.tap(find.byKey(const ValueKey('invoice-review-hide-summary')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('invoice-review-summary-panel')),
        findsNothing);
    // No reserved width: the PDF takes the whole row.
    expect(tester.getSize(find.byKey(const ValueKey('fake-pdf'))).width, 1100);

    await tester.tap(find.byKey(const ValueKey('invoice-review-show-summary')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('invoice-review-summary-panel')),
        findsOneWidget);
    expect(_previewInits, 1, reason: 'the PDF keeps its state');
  });

  testWidgets('the divider resizes the summary within bounds and resets',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 1400);
    final handle = find.byKey(const ValueKey('invoice-review-resize'));

    await tester.drag(handle, const Offset(-400, 0));
    await tester.pumpAndSettle();
    expect(
        tester
            .getSize(find.byKey(const ValueKey('invoice-review-summary-panel')))
            .width,
        kInvoiceReviewSummaryMinWidth);

    await tester.drag(handle, const Offset(600, 0));
    await tester.pumpAndSettle();
    expect(
        tester
            .getSize(find.byKey(const ValueKey('invoice-review-summary-panel')))
            .width,
        kInvoiceReviewSummaryMaxWidth);
  });

  testWidgets('maximize gives the PDF the whole step and restores it',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 1300);

    await tester.tap(find.byKey(const ValueKey('fake-maximize')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('invoice-review-summary-panel')),
        findsNothing);
    expect(find.byKey(const ValueKey('invoice-review-show-summary')),
        findsNothing);
    expect(tester.getSize(find.byKey(const ValueKey('fake-pdf'))).width, 1300);

    await tester.tap(find.byKey(const ValueKey('fake-maximize')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('invoice-review-summary-panel')),
        findsOneWidget);
    expect(_previewInits, 1);
  });

  testWidgets('narrow workspaces switch to PDF and summary tabs',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 760);

    expect(find.byKey(const ValueKey('invoice-review-split')), findsNothing);
    expect(find.byKey(const ValueKey('invoice-review-tabs')), findsOneWidget);
    expect(find.byKey(const ValueKey('fake-pdf')), findsOneWidget);
    expect(find.byKey(const ValueKey('invoice-review-summary')), findsNothing);
    expect(find.byKey(const ValueKey('invoice-review-header-total')),
        findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('invoice-review-tab-summary')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('invoice-review-summary')), findsOneWidget);
    expect(find.byKey(const ValueKey('fake-pdf')), findsNothing);

    await tester.tap(find.byKey(const ValueKey('invoice-review-tab-pdf')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('fake-pdf')), findsOneWidget);
    expect(_previewInits, 1, reason: 'switching tabs keeps the PDF state');
  });

  testWidgets('phones show a compact header with the total and tabs',
      (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 390);

    expect(find.byKey(const ValueKey('invoice-review-mobile-header')),
        findsOneWidget);
    expect(find.text('Residencial Mediterráneo'), findsOneWidget);
    expect(find.text('Borrador'), findsOneWidget);
    expect(find.text('5.709,87 €'), findsOneWidget);
    expect(tester.getSize(find.byKey(const ValueKey('fake-pdf'))).width, 390);
  });

  for (final brightness in Brightness.values) {
    testWidgets('no overflow from 320 to 1600 px ($brightness)',
        (tester) async {
      addTearDown(tester.view.reset);
      for (final width in <double>[
        320, 390, 599, 600, 760, 899, 900, 1100, 1200, 1600,
      ]) {
        await _pump(tester, width: width, brightness: brightness);
        expect(tester.takeException(), isNull, reason: 'width $width');
        if (width < kInvoiceReviewSplitWidth) {
          await tester
              .tap(find.byKey(const ValueKey('invoice-review-tab-summary')));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: 'summary $width');
        }
      }
    });
  }

  testWidgets('empty summaries explain what is missing', (tester) async {
    addTearDown(tester.view.reset);
    await _pump(tester, width: 1200, data: _data(lines: const []));
    expect(find.text('Añade líneas'), findsOneWidget);
  });

  group('HexoraPdfViewer toolbar', () {
    setUp(() => PdfrxEntryFunctions.instance = _FailingPdfEngine());

    Future<void> pumpViewer(
      WidgetTester tester, {
      required double width,
      VoidCallback? onDownload,
      VoidCallback? onToggleMaximized,
      bool maximized = false,
    }) async {
      tester.view.physicalSize = Size(width, 700);
      tester.view.devicePixelRatio = 1;
      await tester.pumpWidget(MaterialApp(
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: HexoraPdfViewer(
            bytes: Uint8List.fromList(ascii.encode('%PDF-invalid')),
            onRefresh: () {},
            onDownload: onDownload,
            onPrint: () {},
            maximized: maximized,
            onToggleMaximized: onToggleMaximized,
          ),
        ),
      ));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
    }

    testWidgets('shows Hexora controls and fits the width by default',
        (tester) async {
      addTearDown(tester.view.reset);
      var downloads = 0;
      var toggles = 0;
      await pumpViewer(
        tester,
        width: 900,
        onDownload: () => downloads++,
        onToggleMaximized: () => toggles++,
      );

      for (final key in [
        'pdf-viewer-previous',
        'pdf-viewer-next',
        'pdf-viewer-zoom-out',
        'pdf-viewer-zoom-in',
        'pdf-viewer-fit-width',
        'pdf-viewer-fit-page',
        'pdf-viewer-refresh',
        'pdf-viewer-download',
        'pdf-viewer-print',
        'pdf-viewer-maximize',
      ]) {
        expect(find.byKey(ValueKey(key)), findsOneWidget, reason: key);
      }
      expect(find.byKey(const ValueKey('pdf-viewer-more')), findsNothing);
      final state =
          tester.state<HexoraPdfViewerState>(find.byType(HexoraPdfViewer));
      expect(state.fit, HexoraPdfFit.width);

      await tester.tap(find.byKey(const ValueKey('pdf-viewer-download')));
      await tester.tap(find.byKey(const ValueKey('pdf-viewer-maximize')));
      expect(downloads, 1);
      expect(toggles, 1);
    });

    testWidgets('moves secondary actions into a menu on narrow panels',
        (tester) async {
      addTearDown(tester.view.reset);
      var downloads = 0;
      await pumpViewer(
        tester,
        width: 360,
        onDownload: () => downloads++,
        onToggleMaximized: () {},
      );
      expect(tester.takeException(), isNull);
      expect(find.byKey(const ValueKey('pdf-viewer-download')), findsNothing);
      expect(find.byKey(const ValueKey('pdf-viewer-maximize')), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('pdf-viewer-more')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('pdf-viewer-menu-download')));
      await tester.pumpAndSettle();
      expect(downloads, 1);
    });
  });
}
