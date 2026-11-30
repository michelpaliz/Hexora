import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_form_sheet/invoice_lines_editor.dart';
import 'package:hexora/theme/themes/app_theme.dart';

void main() {
  testWidgets('dense invoice lines align amounts and use invoice currency',
      (tester) async {
    tester.view.physicalSize = const Size(1000, 700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final line = LineDraft(position: 1)
      ..conceptTitleCtrl.text = 'B30'
      ..conceptItemsCtrl.text = 'Mantenimiento de jardín'
      ..description.text = 'Servicio mensual'
      ..quantityCtrl.text = '2'
      ..unitPriceCtrl.text = '10'
      ..taxRateCtrl.text = '21';
    addTearDown(line.dispose);

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.forPlatform(
        Brightness.light,
        platform: TargetPlatform.windows,
      ),
      locale: const Locale('es'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: SizedBox(
          width: 820,
          child: InvoiceLinesEditor(
            lines: [line],
            onChanged: () {},
            showDiscount: false,
            showHeader: false,
            denseLayout: true,
            currencyCode: 'EUR',
          ),
        ),
      ),
    ));

    InputDecorator fieldWithLabel(String label) =>
        tester.widget<InputDecorator>(find.byWidgetPredicate(
          (widget) =>
              widget is InputDecorator && widget.decoration.labelText == label,
        ));
    Finder finderWithLabel(String label) => find.byWidgetPredicate(
          (widget) =>
              widget is InputDecorator && widget.decoration.labelText == label,
        );

    final quantity = finderWithLabel('Cantidad');
    final unit = finderWithLabel('Unidad medida');
    await tester.enterText(unit, 'horas');
    expect(line.toLine().unit, 'horas');
    final unitPrice = finderWithLabel('Precio unitario');
    final tax = finderWithLabel('Impuesto');
    expect(tester.getTopLeft(quantity).dy, tester.getTopLeft(unitPrice).dy);
    expect(tester.getTopLeft(unitPrice).dy, tester.getTopLeft(tax).dy);
    expect(fieldWithLabel('Precio unitario').decoration.suffixText, '€');
    await tester.tap(unitPrice);
    await tester.enterText(unitPrice, '10.5');
    await tester.tap(tax);
    await tester.pump();
    expect(line.unitPriceCtrl.text, '10,50');
    expect(find.text('Líneas de factura'), findsNothing);
    expect(find.text('Agregar línea'), findsNothing);
    expect(
      find.byWidgetPredicate(
        (widget) =>
            widget is Text &&
            (widget.data ?? '').contains('Base') &&
            (widget.data ?? '').contains('Total'),
      ),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });
}
