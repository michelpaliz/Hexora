import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/invoice/billing_profile.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/billing_profile_inline_editor.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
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

void main() {
  testWidgets('invoice appearance can be changed from billing settings',
      (tester) async {
    tester.view.physicalSize = const Size(1200, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.forPlatform(
        Brightness.light,
        platform: TargetPlatform.windows,
      ),
      locale: const Locale('en'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: BillingProfileInlineEditor(
          initial: const BillingProfile(
            groupId: 'group-1',
            legalName: 'Hexora Studio',
            taxId: 'B12345678',
          ),
          groupId: 'group-1',
          api: _PreviewBillingApi(),
          onSaved: (_) {},
          showFolder: false,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    final documentsTab = find.widgetWithText(Tab, 'Documents');
    await tester.ensureVisible(documentsTab);
    await tester.tap(documentsTab);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    await tester
        .tap(find.byKey(const ValueKey('document-preview-tab-receipt')));
    await tester.pumpAndSettle();

    expect(find.text('Document design'), findsOneWidget);
    expect(find.text('Document logo'), findsOneWidget);
    expect(find.text('Classic'), findsOneWidget);
    expect(find.text('Modern'), findsOneWidget);
    expect(find.text('Compact'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('invoice-accent-#2563EB')));
    await tester.pump();

    final save = tester.widget<HexoraButton>(
      find.byKey(const ValueKey('billing-profile-save')),
    );
    expect(save.onPressed, isNotNull);
    expect(tester.takeException(), isNull);
  });
}
