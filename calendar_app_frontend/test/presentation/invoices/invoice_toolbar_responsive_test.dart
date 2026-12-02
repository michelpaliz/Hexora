import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_invoices_view.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_workspace_chrome.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('invoice status tabs fit in a narrow desktop toolbar',
      (tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1120, 800);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);

    const invoice = Invoice(
      id: 'draft-1',
      invoiceNumber: '',
      groupId: 'group',
      clientId: 'client',
      status: 'draft',
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.forPlatform(
          Brightness.light,
          platform: TargetPlatform.windows,
        ),
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: GroupInvoicesInvoicesView(
            drafts: const [invoice],
            invoices: const [],
            clients: [GroupClient(id: 'client', name: 'Cliente')],
            billingProfile: null,
            group: Group(
              id: 'group',
              name: 'Negocio',
              ownerId: 'owner',
              userRoles: const {},
              userIds: const [],
              createdTime: DateTime(2026),
              description: '',
            ),
            selectedInvoice: null,
            onSelectInvoice: (_) {},
            onDeleteInvoice: (_) {},
            onEditDraft: (_) {},
            onIssueDraft: (_) async {},
            onCreateInvoice: () {},
            onRefresh: () {},
            sortState: const InvoiceSortState(
              by: InvoiceSortBy.date,
              dir: InvoiceSortDir.desc,
            ),
            onSortBySelected: (_) {},
            initialTabIndex: 0,
            showHeaderTabs: false,
            toolbarLeading: HexoraDocumentStatusTabs(
              tabs: const [
                HexoraDocumentStatusTab(
                  label: 'Borradores',
                  count: 3,
                  icon: Icons.drafts_outlined,
                ),
                HexoraDocumentStatusTab(
                  label: 'Facturas',
                  count: 439,
                  icon: Icons.receipt_long_outlined,
                ),
              ],
              selectedIndex: 1,
              onSelected: (_) {},
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));

    expect(find.text('Borradores'), findsOneWidget);
    expect(find.text('Facturas'), findsOneWidget);
    expect(find.textContaining('Envíos pendientes'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
