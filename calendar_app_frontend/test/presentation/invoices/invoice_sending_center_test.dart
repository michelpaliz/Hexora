import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/invoice_sends_screen.dart';
import 'package:hexora/services/auth/token/i_token_store.dart';
import 'package:hexora/services/auth/token/token_service.dart';
import 'package:hexora/services/auth/token/token_store.dart';
import 'package:hexora/services/mail/domain/mail_domain.dart';
import 'package:hexora/services/mail/models/mail_requests.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';

class _Tokens implements TokenStore {
  @override
  Future<String?> readAccess() async => 'test';
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Mail extends ChangeNotifier implements MailDomain {
  int sends = 0;
  Completer<void>? pendingSend;
  @override
  void setGroupScope(String? groupId) {}
  @override
  Future<void> sendMessage(MailSendRequest request) async {
    sends++;
    await pendingSend?.future;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

MockClient _mailApi() => MockClient((request) async {
              if (request.url.path.endsWith('/mail/account')) {
                return http.Response(
                    jsonEncode({
                      'configured': true,
                      'emailAddress': 'billing@example.com',
                      'displayName': 'Billing'
                    }),
                    200);
              }
              if (request.url.path.endsWith('/mail/footers/preview')) {
                return http.Response(
                  jsonEncode({'previewHtml': '<p>Billing signature</p>'}),
                  200,
                );
              }
              return http.Response(
                  jsonEncode({
                    'items': [
                      {
                        'key': 'invoice',
                        'template': {
                          'id': 'template',
                          'category': 'invoice_single',
                          'locale': 'en',
                          'isDefault': true,
                          'name': 'Invoice message',
                          'subject': 'Invoice'
                        }
                      }
                    ]
                  }),
                  200);
            });

void main() {
  testWidgets('opening and cancelling sending review never sends email',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1400, 1000);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    TokenService.configureStore(_Tokens());
    addTearDown(() => TokenService.configureStore(SecureTokenStore()));
    final mail = _Mail();
    addTearDown(mail.dispose);
    await http.runWithClient(() async {
      await tester.pumpWidget(ChangeNotifierProvider<MailDomain>.value(
          value: mail,
          child: MaterialApp(
            theme: AppTheme.forPlatform(Brightness.light,
                platform: TargetPlatform.windows),
            locale: const Locale('en'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Scaffold(
                body: InvoiceSendsScreen(
                    groupId: 'group',
                    invoices: const [
                      Invoice(
                          id: 'invoice',
                          invoiceNumber: 'INV-1',
                          groupId: 'group',
                          clientId: 'client',
                          status: 'issued',
                          documentLanguage: 'en',
                          total: 100)
                    ],
                    clients: [
                      GroupClient(
                          id: 'client',
                          name: 'Customer',
                          email: 'customer@example.com')
                    ],
                    onRefresh: () async {},
                    onEditClient: (_) async {})),
          )));
      await tester.pumpAndSettle();
      expect(find.text('Customer'), findsOneWidget);
      expect(mail.sends, 0);
      expect(find.text('INV-1'), findsNothing);
      await tester.tap(find.byTooltip('View invoices'));
      await tester.pumpAndSettle();
      expect(find.text('INV-1'), findsOneWidget);
      await tester.tap(find.byTooltip('Hide invoices'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'no match');
      await tester.pumpAndSettle();
      expect(find.text('Customer'), findsNothing);
      await tester.enterText(find.byType(TextField), 'INV-1');
      await tester.pumpAndSettle();
      expect(find.text('Customer'), findsOneWidget);
      await tester.enterText(find.byType(TextField), '');
      final selectPage = find.byKey(const Key('invoice-sends-select-page'));
      await tester.tap(selectPage);
      await tester.pumpAndSettle();
      expect(tester.widget<Checkbox>(selectPage).value, isTrue);
      await tester.tap(selectPage);
      await tester.pumpAndSettle();
      expect(tester.widget<Checkbox>(selectPage).value, isFalse);
      await tester.tap(find.byType(Checkbox).at(1));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.send_outlined));
      await tester.pumpAndSettle();
      // A single prepared email opens the compact review without the
      // customer list, search, filters or pagination.
      expect(
          find.descendant(
              of: find.byType(Dialog), matching: find.text('Review email')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-review-single')),
          findsOneWidget);
      final singleDialog = tester.getSize(find.descendant(
          of: find.byType(Dialog), matching: find.byType(Material)).first);
      expect(singleDialog.width, lessThanOrEqualTo(900));
      expect(singleDialog.height, lessThan(1000 - 48));
      expect(find.text('Customer <customer@example.com>'), findsOneWidget);
      expect(find.text('Invoice message'), findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-subject')), findsOneWidget);
      expect(find.text('Ready to send'), findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-attachment-invoice')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-business-signature')),
          findsOneWidget);
      expect(find.text('Billing signature'), findsNothing,
          reason: 'the signature preview starts collapsed');
      expect(find.byKey(const ValueKey('invoice-send-review-filter')),
          findsNothing);
      expect(find.byKey(const ValueKey('invoice-send-review-search')),
          findsNothing);
      expect(find.byKey(const ValueKey('invoice-send-review-next')),
          findsNothing);
      expect(
          find.descendant(
              of: find.byType(Dialog), matching: find.text('1 / 1')),
          findsNothing);
      expect(find.text('1 email · 1 invoice'), findsOneWidget);
      expect(find.text('Send email'), findsOneWidget);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(mail.sends, 0);
      expect(tester.takeException(), isNull);
      tester.view.physicalSize = const Size(390, 844);
      await tester.pumpAndSettle();
      expect(find.text('Customer'), findsOneWidget);
      await tester.tap(find.byTooltip('View invoices'));
      await tester.pumpAndSettle();
      expect(find.text('INV-1'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.send_outlined));
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byType(Dialog),
          matching: find.text('Review email'),
        ),
        findsOneWidget,
      );
      // On a phone the single email opens straight on its preview.
      expect(find.text('Customer <customer@example.com>'), findsOneWidget);
      expect(find.text('Back to emails'), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(mail.sends, 0);
      mail.pendingSend = Completer<void>();
      await tester.tap(find.byIcon(Icons.send_outlined));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const ValueKey('invoice-send-review-confirm')),
      );
      await tester.pump();
      expect(
        find.byKey(const ValueKey('invoice-send-progress-panel')),
        findsOneWidget,
      );
      expect(find.text('Sending invoices…'), findsOneWidget);
      expect(find.text('0 of 1 email processed · 1 invoice'), findsOneWidget);
      expect(
        tester
            .widget<Text>(
              find.byKey(const ValueKey('invoice-send-status-client')),
            )
            .data,
        contains('Sending'),
      );
      mail.pendingSend!.complete();
      await tester.pumpAndSettle();
      expect(find.text('Sending completed'), findsOneWidget);
      expect(find.text('View history'), findsOneWidget);
      expect(mail.sends, 1);
      expect(tester.takeException(), isNull);
    },
        _mailApi);
  });

  testWidgets('several emails keep the customer list beside the preview',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1400, 1000);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    TokenService.configureStore(_Tokens());
    addTearDown(() => TokenService.configureStore(SecureTokenStore()));
    final mail = _Mail();
    addTearDown(mail.dispose);
    await http.runWithClient(() async {
      await tester.pumpWidget(ChangeNotifierProvider<MailDomain>.value(
          value: mail,
          child: MaterialApp(
            theme: AppTheme.forPlatform(Brightness.light,
                platform: TargetPlatform.windows),
            locale: const Locale('en'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Scaffold(
                // Sending progress is kept per business across screens.
                body: InvoiceSendsScreen(
                    groupId: 'group-multi',
                    invoices: const [
                      Invoice(
                          id: 'invoice-a',
                          invoiceNumber: 'INV-1',
                          groupId: 'group-multi',
                          clientId: 'a',
                          status: 'issued',
                          documentLanguage: 'en',
                          total: 100),
                      Invoice(
                          id: 'invoice-b',
                          invoiceNumber: 'INV-2',
                          groupId: 'group-multi',
                          clientId: 'b',
                          status: 'issued',
                          documentLanguage: 'en',
                          total: 200),
                    ],
                    clients: [
                      GroupClient(
                          id: 'a', name: 'Alpha', email: 'alpha@example.com'),
                      GroupClient(
                          id: 'b', name: 'Beta', email: 'beta@example.com'),
                    ],
                    onRefresh: () async {},
                    onEditClient: (_) async {})),
          )));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('invoice-sends-select-page')));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.send_outlined));
      await tester.pumpAndSettle();

      expect(
          find.descendant(
              of: find.byType(Dialog), matching: find.text('Review sending')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-review-multiple')),
          findsOneWidget);
      final list = tester.getSize(
          find.byKey(const ValueKey('invoice-send-review-list-panel')));
      final preview = tester.getSize(
          find.byKey(const ValueKey('invoice-send-review-preview-panel')));
      expect(list.width / (list.width + preview.width), closeTo(.3, .02));
      expect(find.byKey(const ValueKey('invoice-send-review-search')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-review-filter')),
          findsOneWidget);
      expect(find.text('1 / 2'), findsOneWidget);
      expect(find.text('Send 2 emails'), findsOneWidget);
      final closeRect = tester.getRect(find.descendant(
          of: find.byType(Dialog), matching: find.byIcon(Icons.close_rounded)));
      final confirmRect = tester.getRect(
          find.byKey(const ValueKey('invoice-send-review-confirm')));
      expect((closeRect.right - confirmRect.right).abs(), lessThan(24),
          reason: 'the footer spans the dialog with actions on the right');

      await tester.tap(find.byKey(const ValueKey('invoice-send-review-next')));
      await tester.pumpAndSettle();
      expect(find.text('Beta <beta@example.com>'), findsOneWidget);
      expect(find.text('2 / 2'), findsOneWidget);

      // Excluding a customer keeps the dialog layout and size.
      final dialogSize = tester.getSize(
          find.byKey(const ValueKey('invoice-send-review-multiple')));
      await tester.tap(find.byKey(const ValueKey('invoice-send-include-a')));
      await tester.pumpAndSettle();
      expect(find.text('Send 1 email'), findsOneWidget);
      expect(find.text('1 email · 1 invoice'), findsOneWidget);
      expect(
          tester.getSize(
              find.byKey(const ValueKey('invoice-send-review-multiple'))),
          dialogSize);
      expect(find.byKey(const ValueKey('invoice-send-review-list-panel')),
          findsOneWidget);

      // Searching narrows the list but never switches to single mode.
      await tester.enterText(
          find.byKey(const ValueKey('invoice-send-review-search')), 'Beta');
      await tester.pumpAndSettle();
      expect(
          tester
              .widget<Text>(
                  find.byKey(const ValueKey('invoice-send-review-title')))
              .data,
          'Review sending');
      expect(find.byKey(const ValueKey('invoice-send-review-list-panel')),
          findsOneWidget);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();

      // Phones switch between the recipient list and the selected preview.
      tester.view.physicalSize = const Size(390, 844);
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.send_outlined));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('invoice-send-review-list-panel')),
          findsNothing);
      expect(find.text('Alpha <alpha@example.com>'), findsNothing);
      await tester.tap(find.byKey(const ValueKey('invoice-send-review-a')));
      await tester.pumpAndSettle();
      expect(find.text('Alpha <alpha@example.com>'), findsOneWidget);
      await tester.tap(find.text('Back to emails'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('invoice-send-review-b')),
          findsOneWidget);
      expect(find.text('Send 2 emails'), findsOneWidget);
      expect(tester.takeException(), isNull);

      await tester.tap(find.text('Send 2 emails'));
      await tester.pumpAndSettle();
      expect(mail.sends, 2);
    }, _mailApi);
  });
}
