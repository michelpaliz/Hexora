import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/invoice/billing_profile.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/billing_profile_sheet/document_design_preview.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/billing_profile_inline_editor.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';
import 'package:hexora/theme/themes/app_theme.dart';

class _PreviewBillingApi extends BillingProfileApi {
  @override
  Future<Uint8List> previewInvoiceDesign({
    required String groupId,
    required String layout,
    required String accentColor,
    String? fontFamily,
    double? fontScale,
    required String language,
  }) async =>
      Uint8List.fromList(ascii.encode('%PDF-test-preview'));
}

Future<void> _pumpEditor(
  WidgetTester tester, {
  required Size size,
  double textScale = 1,
  BillingProfile? profile,
  bool openIllustrativeReceipt = true,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.forPlatform(Brightness.light,
        platform: TargetPlatform.windows),
    locale: const Locale('es'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context)
          .copyWith(textScaler: TextScaler.linear(textScale)),
      child: child!,
    ),
    home: Scaffold(
      body: BillingProfileInlineEditor(
        initial: profile ??
            const BillingProfile(
              groupId: 'g1',
              legalName: 'Cabo del Sol S.L.',
              taxId: 'B12345678',
              iban: 'ES12 3456 7890 1234 5678 9012',
            ),
        groupId: 'g1',
        api: _PreviewBillingApi(),
        onSaved: (_) {},
        showFolder: false,
      ),
    ),
  ));
  await tester.pumpAndSettle();
  final tab = find.widgetWithText(Tab, 'Documentos');
  await tester.ensureVisible(tab);
  await tester.pumpAndSettle();
  await tester.tap(tab);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 600));
  expect(tester.takeException(), isNull);
  if (openIllustrativeReceipt) {
    await tester.ensureVisible(
        find.byKey(const ValueKey('document-preview-tab-receipt')));
    await tester.pump();
    await tester
        .tap(find.byKey(const ValueKey('document-preview-tab-receipt')));
    await tester.pumpAndSettle();
  } else {
    await tester.pump(const Duration(milliseconds: 500));
  }
}

DocumentSamplePage _page(WidgetTester tester) =>
    tester.widget<DocumentSamplePage>(find.byType(DocumentSamplePage));

void main() {
  for (final width in [320.0, 360.0, 390.0, 768.0, 1100.0, 1440.0]) {
    testWidgets('document design tab lays out without overflow at $width',
        (tester) async {
      await _pumpEditor(tester, size: Size(width, 900));
      expect(tester.takeException(), isNull);

      expect(find.text('Logo de documentos'), findsOneWidget);
      expect(find.text('Logo de factura'), findsNothing);

      final page =
          tester.getSize(find.byKey(const ValueKey('document-preview-page')));
      expect(page.height / page.width, closeTo(kA4AspectRatio, 0.01),
          reason: 'A4 page is never stretched');

      final twoColumns =
          find.byKey(const ValueKey('document-design-two-columns'));
      if (width >= 1100) {
        expect(twoColumns, findsOneWidget);
        final controls = tester
            .getSize(find.byKey(const ValueKey('document-design-controls')));
        final preview = tester
            .getSize(find.byKey(const ValueKey('document-design-preview')));
        // Controls stop growing so wide workspaces benefit the preview.
        expect(controls.width, lessThanOrEqualTo(420));
        expect(controls.width / (controls.width + preview.width),
            inInclusiveRange(0.28, 0.44));
        // The preview sits beside the controls rather than below them.
        expect(
            tester
                .getTopLeft(
                    find.byKey(const ValueKey('document-design-preview')))
                .dx,
            greaterThan(tester
                .getTopRight(
                    find.byKey(const ValueKey('document-design-controls')))
                .dx));
      } else if (width < 720) {
        expect(twoColumns, findsNothing);
        expect(find.byKey(const ValueKey('document-design-stacked')),
            findsOneWidget);
      }

      // Banking and tax settings remain below the design section.
      final iban = find.text('Banca');
      expect(iban, findsOneWidget);
      expect(
          tester.getTopLeft(iban).dy,
          greaterThan(tester
              .getBottomLeft(
                  find.byKey(const ValueKey('document-design-preview')))
              .dy));
    });
  }

  testWidgets('large text at 320 dp keeps the design tab within bounds',
      (tester) async {
    await _pumpEditor(tester, size: const Size(320, 900), textScale: 1.3);
    expect(tester.takeException(), isNull);
  });

  testWidgets('selected style uses soft-blue fill with primary text',
      (tester) async {
    await _pumpEditor(tester, size: const Size(1100, 900));
    final cs =
        Theme.of(tester.element(find.byType(DocumentSamplePage))).colorScheme;

    await tester.tap(find.byKey(const ValueKey('document-style-modern')));
    await tester.pump(const Duration(milliseconds: 250));

    Text label(String text) => tester.widget<Text>(find.text(text));
    expect(label('Moderno').style!.color, cs.primary);
    expect(label('Clásico').style!.color, isNot(cs.primary));
    expect(label('Moderno').style!.color, isNot(Colors.white));

    final sizes = ['classic', 'modern', 'compact']
        .map((s) => tester.getSize(find.byKey(ValueKey('document-style-$s'))))
        .toSet();
    expect(sizes, hasLength(1), reason: 'style buttons share one size');

    expect(_page(tester).layout, 'modern');
  });

  testWidgets('preset colour shows a check and updates the preview',
      (tester) async {
    await _pumpEditor(tester, size: const Size(1100, 900));
    expect(find.byKey(const ValueKey('invoice-accent-check-#2F7D2C')),
        findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('invoice-accent-#2563EB')));
    await tester.pump();
    // Debounced: the preview shows an updating indicator first.
    expect(find.byKey(const ValueKey('document-preview-updating')),
        findsOneWidget);
    await tester.pump(const Duration(milliseconds: 250));
    expect(
        find.byKey(const ValueKey('document-preview-updating')), findsNothing);
    expect(_page(tester).accent, const Color(0xFF2563EB));
    expect(find.byKey(const ValueKey('invoice-accent-check-#2563EB')),
        findsOneWidget);
    expect(find.byKey(const ValueKey('invoice-accent-check-#2F7D2C')),
        findsNothing);

    // Custom HEX values still work; invalid ones keep the last valid accent.
    final input = find.byKey(const ValueKey('document-accent-input'));
    await tester.enterText(input, '#BE12');
    await tester.pump(const Duration(milliseconds: 250));
    expect(_page(tester).accent, const Color(0xFF2563EB));
    expect(find.text('Introduce un color válido.'), findsOneWidget);
    await tester.enterText(input, '#be123c');
    await tester.pump(const Duration(milliseconds: 250));
    expect(_page(tester).accent, const Color(0xFFBE123C));
    expect(tester.takeException(), isNull);
  });

  testWidgets('preview shows sample data for invoice, receipt and quotation',
      (tester) async {
    await _pumpEditor(tester,
        size: const Size(1100, 900), openIllustrativeReceipt: false);
    expect(find.byKey(const ValueKey('invoice-design-pdf-preview')),
        findsOneWidget);
    expect(find.text('Cabo del Sol S.L.'), findsWidgets);

    await tester
        .tap(find.byKey(const ValueKey('document-preview-tab-receipt')));
    await tester.pump();
    expect(find.text('RECIBO'), findsOneWidget);
    expect(find.text('Total pagado'), findsOneWidget);

    await tester
        .tap(find.byKey(const ValueKey('document-preview-tab-quotation')));
    await tester.pump();
    expect(find.text('PRESUPUESTO'), findsOneWidget);
    expect(find.textContaining('Válido hasta'), findsOneWidget);

    // Sample numbering only; never a real sequence.
    expect(find.text('EJEMPLO-P-0001'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  for (final layout in ['classic', 'modern', 'compact']) {
    testWidgets('$layout page fits the A4 canvas without overflow',
        (tester) async {
      await _pumpEditor(tester, size: const Size(390, 900));
      await tester.tap(find.byKey(ValueKey('document-style-$layout')));
      await tester.pump(const Duration(milliseconds: 250));
      for (final kind in DocumentPreviewKind.values) {
        await tester
            .tap(find.byKey(ValueKey('document-preview-tab-${kind.name}')));
        await tester.pump();
        expect(tester.takeException(), isNull, reason: '$layout ${kind.name}');
      }
    });
  }

  testWidgets('full-screen preview opens and closes', (tester) async {
    await _pumpEditor(tester, size: const Size(390, 844));
    await tester
        .ensureVisible(find.byKey(const ValueKey('document-preview-expand')));
    await tester.tap(find.byKey(const ValueKey('document-preview-expand')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('document-preview-fullscreen')),
        findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.tap(find.byKey(const ValueKey('document-preview-close')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('document-preview-fullscreen')),
        findsNothing);
  });

  testWidgets('logo is a compact thumbnail with actions beside it',
      (tester) async {
    await _pumpEditor(tester, size: const Size(1100, 900));
    final thumb =
        tester.getRect(find.byKey(const ValueKey('billing-logo-thumbnail')));
    expect(thumb.width, lessThanOrEqualTo(100));
    expect(thumb.height, lessThanOrEqualTo(70));
    final upload =
        tester.getRect(find.byKey(const ValueKey('billing-logo-upload')));
    expect(upload.left, greaterThan(thumb.right));
    expect(upload.top, lessThan(thumb.bottom));
  });

  testWidgets('design notice about issued documents is kept', (tester) async {
    await _pumpEditor(tester, size: const Size(390, 900));
    expect(
        find.byKey(const ValueKey('document-design-notice')), findsOneWidget);
    expect(
        find.textContaining('conservarán su diseño original'), findsOneWidget);
  });
}
