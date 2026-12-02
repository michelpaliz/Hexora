import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/service_catalog/service.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/tabs/clients/client_list_item.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/tabs/services/service_list_item.dart';
import 'package:hexora/l10n/app_localizations.dart';

void main() {
  for (final brightness in Brightness.values) {
    for (final width in [320.0, 1000.0]) {
      testWidgets('service selection surface at $width in $brightness',
          (tester) async {
        tester.view.physicalSize = Size(width, 900);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        for (final selected in [false, true]) {
          await tester.pumpWidget(MaterialApp(
            theme: ThemeData(brightness: brightness),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Scaffold(
                body: ServiceListItem(
              service: Service(id: 's', name: 'Garden'),
              selected: selected,
              nameStyle: const TextStyle(),
              metaStyle: const TextStyle(),
            )),
          ));
          await tester.pumpAndSettle();
          final row = find.byType(ServiceListItem);
          final surfaces = WorkspaceSurfaces.of(tester.element(row));
          final expected =
              selected ? surfaces.selectedRow : surfaces.inactiveRow;
          if (width < 700) {
            expect(
                tester
                    .widget<Card>(
                        find.descendant(of: row, matching: find.byType(Card)))
                    .color,
                expected);
          } else {
            final container = tester.widget<AnimatedContainer>(find
                .descendant(of: row, matching: find.byType(AnimatedContainer))
                .first);
            final decoration = container.decoration! as BoxDecoration;
            expect(decoration.color, expected);
            expect(decoration.boxShadow, isNull);
          }
          expect(tester.takeException(), isNull);
        }
      });
    }
  }
  for (final brightness in Brightness.values) {
    testWidgets('long mobile cards wrap without overflow in $brightness',
        (tester) async {
      tester.view.physicalSize = const Size(320, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var tapped = false;
      await tester.pumpWidget(MaterialApp(
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        theme: ThemeData(brightness: brightness),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context)
              .copyWith(textScaler: const TextScaler.linear(2)),
          child: child!,
        ),
        home: Scaffold(
            body: ListView(padding: const EdgeInsets.all(16), children: [
          ServiceListItem(
            service: Service(
                id: 's',
                name: 'Mantenimiento de jardines y piscinas comunitarias'),
            nameStyle: const TextStyle(),
            metaStyle: const TextStyle(),
            onTap: () => tapped = true,
          ),
          ClientListItem(
            client: GroupClient(
                id: 'c',
                name: 'Comunidad de propietarios Las Alondras Playa',
                email: 'administracion.muy.larga@example.com',
                isActive: true,
                missingCurrentMonthInvoice: true,
                currentMonthInvoiceCount: 0),
            nameStyle: const TextStyle(),
            metaStyle: const TextStyle(),
          ),
        ])),
      ));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester
          .tap(find.text('Mantenimiento de jardines y piscinas comunitarias'));
      expect(tapped, isTrue);
      expect(find.text('Sin facturas este mes'), findsNothing);
    });
  }
}
