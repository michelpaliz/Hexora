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
      expect(
          find.descendant(
              of: find.byType(Dialog), matching: find.text('Review sending')),
          findsOneWidget);
      expect(find.text('Customer <customer@example.com>'), findsOneWidget);
      expect(find.text('Invoice message'), findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-business-signature')),
          findsOneWidget);
      expect(find.byKey(const ValueKey('invoice-send-review-filter')),
          findsOneWidget);
      expect(find.text('1 email · 1 invoice'), findsOneWidget);
      expect(find.text('Send 1 email'), findsOneWidget);
      await tester.enterText(
        find.byKey(const ValueKey('invoice-send-review-search')),
        'no review match',
      );
      await tester.pumpAndSettle();
      expect(find.text('No emails match these filters.'), findsOneWidget);
      expect(find.text('1 email · 1 invoice'), findsOneWidget);
      await tester.enterText(
        find.byKey(const ValueKey('invoice-send-review-search')),
        '',
      );
      await tester.pumpAndSettle();
      final include = find.byKey(const ValueKey('invoice-send-include-client'));
      await tester.tap(include);
      await tester.pumpAndSettle();
      expect(find.text('0 emails · 0 invoices'), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.byKey(const ValueKey('invoice-send-review-confirm')),
            )
            .onPressed,
        isNull,
      );
      expect(mail.sends, 0);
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
          matching: find.text('Review sending'),
        ),
        findsOneWidget,
      );
      expect(find.text('Customer <customer@example.com>'), findsNothing);
      await tester.tap(
        find.byKey(const ValueKey('invoice-send-review-client')),
      );
      await tester.pumpAndSettle();
      expect(find.text('Customer <customer@example.com>'), findsOneWidget);
      expect(find.text('Back to emails'), findsOneWidget);
      await tester.tap(find.text('Back to emails'));
      await tester.pumpAndSettle();
      expect(find.text('Customer <customer@example.com>'), findsNothing);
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
        () => MockClient((request) async {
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
            }));
  });
}
