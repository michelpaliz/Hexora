import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_dialog.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_footer.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/base/base_event_logic.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/event_form_work_visit.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/widgets/section_card_work_type.dart';
import 'package:hexora/presentation/screens/events/screens/actions/shared/form/type/event_types/work/widgets/work_visit/sections/date_time_section.dart';
import 'package:hexora/theme/themes/app_theme.dart';

final _group = Group(
  id: 'g1',
  name: 'Business',
  ownerId: 'owner',
  userRoles: const {'owner': 'owner'},
  userIds: const ['owner'],
  createdTime: DateTime(2026),
  description: '',
);

User _user(String id, String name) => User(
      id: id,
      name: name,
      email: '$id@example.test',
      userName: id,
      groupIds: const [],
      emailVerified: true,
    );

/// Stand-in for AddEventScreen in fit-content mode: the real work-visit form
/// in a top-aligned scroll view with the shared footer below it.
class _Editor extends StatefulWidget {
  const _Editor({
    super.key,
    required this.slot,
    this.withCatalog = true,
    this.members = const [],
  });

  final AddEventEditorSlot slot;
  final bool withCatalog;
  final List<User> members;

  @override
  State<_Editor> createState() => _EditorState();
}

class _EditorState extends BaseEventLogic<_Editor> {
  @override
  bool get requireTitle => false;

  @override
  void initState() {
    super.initState();
    setStartDate(DateTime(2026, 12, 3, 9));
    setEndDate(DateTime(2026, 12, 3, 10, 30));
    users.addAll([_user('owner', 'Owner'), ...widget.members]);
    if (widget.withCatalog) {
      setAvailableClients(const [ClientLite(id: 'c1', name: 'Acme')]);
      setAvailableServices(const [ServiceLite(id: 's1', name: 'Cleaning')]);
    } else {
      setAvailableClients(const []);
      setAvailableServices(const []);
    }
  }

  @override
  Future<bool> addEvent(BuildContext context) async => true;

  @override
  Widget build(BuildContext context) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Flexible(
            child: SingleChildScrollView(
              key: const ValueKey('event-form-scroll'),
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 20),
              child: EventFormWorkVisit(
                logic: this,
                ownerUserId: 'owner',
                onSubmit: () async {},
                showSubmitButton: false,
              ),
            ),
          ),
          ValueListenableBuilder<bool>(
            valueListenable: canSubmit,
            builder: (context, ready, _) => AddEventFooter(
              hint: ready ? '' : 'Completa: cliente, servicio principal',
              ready: ready,
              submitLabel: 'Añadir evento',
              onSubmit: () {},
              onCancel: widget.slot.onCancel,
              flat: widget.slot.fitContent,
            ),
          ),
        ],
      );
}

Future<void> _open(
  WidgetTester tester, {
  Size size = const Size(1440, 900),
  bool withCatalog = true,
  List<User> members = const [],
  Brightness brightness = Brightness.light,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.forPlatform(brightness, platform: TargetPlatform.windows),
    locale: const Locale('es'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: Builder(
        builder: (context) => Center(
          child: TextButton(
            onPressed: () => showAddEventDialog(
              context,
              group: _group,
              debugEditorBuilder: (_, slot) => _Editor(
                key: const ValueKey('editor'),
                slot: slot,
                withCatalog: withCatalog,
                members: members,
              ),
            ),
            child: const Text('open'),
          ),
        ),
      ),
    ),
  ));
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

Rect _dialogRect(WidgetTester tester) => tester.getRect(find
    .descendant(
      of: find.byKey(const ValueKey('add-event-dialog')),
      matching: find.byType(AnimatedContainer),
    )
    .first);

void main() {
  testWidgets('desktop dialog is 800px wide and sizes to the form',
      (tester) async {
    await _open(tester);
    final dialog = _dialogRect(tester);
    expect(dialog.width, 800);
    expect(dialog.height, lessThan(900 * 0.9),
        reason: 'no longer forced to 90% of the viewport');

    // Header is compact and the first label follows right after it.
    final header =
        tester.getRect(find.byKey(const ValueKey('add-event-dialog-header')));
    expect(header.height, lessThanOrEqualTo(52));
    final titleLabel = tester.getRect(find.text('Título del evento'));
    expect(titleLabel.top - header.bottom, lessThanOrEqualTo(22));

    // Footer closes the dialog: no empty band under the form.
    final submit =
        tester.getRect(find.byKey(const ValueKey('event-form-submit')));
    expect(dialog.bottom - submit.bottom, lessThanOrEqualTo(16));

    // 24px gutters on both sides of the inputs.
    final title =
        tester.getRect(find.byKey(const ValueKey('event-form-title')));
    expect(title.left - dialog.left, 24);
    expect(dialog.right - title.right, 24);
    expect(tester.takeException(), isNull);
  });

  testWidgets('fields follow the new order and pair up on desktop',
      (tester) async {
    await _open(tester);
    double top(String key) => tester.getRect(find.byKey(ValueKey(key))).top;
    final title =
        tester.getRect(find.byKey(const ValueKey('event-form-title')));
    expect(title.height, inInclusiveRange(44, 48));

    expect(top('event-form-client'), top('event-form-service'));
    expect(top('event-form-start'), top('event-form-end'));
    expect(title.top, lessThan(top('event-form-client')));
    expect(top('event-form-client'), lessThan(top('event-form-start')));
    expect(top('event-form-start'),
        lessThan(tester.getRect(find.text('Asignado a')).top));
    expect(tester.getRect(find.text('Asignado a')).top,
        lessThan(top('event-form-advanced-options')));

    for (final key in ['event-form-start', 'event-form-end']) {
      final field = find.descendant(
          of: find.byKey(ValueKey(key)), matching: find.byType(InkWell));
      expect(tester.getSize(field).height, inInclusiveRange(44, 48));
    }
    expect(find.text('Duración: 1 h 30 min'), findsOneWidget);
    expect(find.text('Delegar visita'), findsNothing);
  });

  testWidgets('more options start collapsed and grow the dialog up to 90%',
      (tester) async {
    await _open(tester, size: const Size(1280, 720));
    expect(find.text('Fotos obligatorias'), findsNothing);
    final collapsed = _dialogRect(tester);

    await tester.tap(find.text('Más opciones'));
    await tester.pumpAndSettle();
    expect(find.text('Fotos obligatorias'), findsOneWidget);
    final expanded = _dialogRect(tester);
    expect(expanded.height, greaterThan(collapsed.height));
    expect(expanded.height, lessThanOrEqualTo(720 * 0.9 + 0.5));
    expect(tester.takeException(), isNull);

    // The form scrolls inside the cap; header and footer stay put.
    final scrollable = find.descendant(
      of: find.byKey(const ValueKey('event-form-scroll')),
      matching: find.byType(Scrollable),
    ).first;
    expect(tester.state<ScrollableState>(scrollable).position.maxScrollExtent,
        greaterThan(0));
    await tester.scrollUntilVisible(
      find.text('Recordatorio · 10 minutos antes'),
      120,
      scrollable: scrollable,
    );
    expect(find.byKey(const ValueKey('event-form-submit')).hitTestable(),
        findsOneWidget);
  });

  testWidgets('empty catalog explains why client and service are disabled',
      (tester) async {
    await _open(tester, withCatalog: false);
    expect(find.byIcon(Icons.lock_outline), findsNothing);
    expect(find.text('Sin clientes'), findsOneWidget);
    expect(find.text('Sin servicios'), findsOneWidget);
    expect(find.textContaining('aún no tiene clientes'), findsOneWidget);
    expect(find.textContaining('aún no tiene servicios'), findsOneWidget);

    await tester.tap(find.text('Sin clientes'));
    await tester.pumpAndSettle();
    expect(find.text('Buscar...'), findsNothing, reason: 'nothing to pick');
    final submit = tester
        .widget<FilledButton>(find.byKey(const ValueKey('event-form-submit')));
    expect(submit.onPressed, isNull);
  });

  testWidgets('choosing client and service enables the primary action',
      (tester) async {
    await _open(tester);
    FilledButton submit() => tester
        .widget<FilledButton>(find.byKey(const ValueKey('event-form-submit')));
    expect(submit().onPressed, isNull);

    // Hint and actions share one row.
    final hint =
        tester.getRect(find.byKey(const ValueKey('event-form-submit-hint')));
    final button =
        tester.getRect(find.byKey(const ValueKey('event-form-submit')));
    expect(hint.center.dy, closeTo(button.center.dy, 1));
    expect(hint.right, lessThan(button.left));

    await tester.tap(find.text('Selecciona un cliente'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Acme'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Selecciona un servicio'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cleaning'));
    await tester.pumpAndSettle();
    expect(submit().onPressed, isNotNull);
    expect(find.text('Acme'), findsOneWidget);
    expect(find.text('Cleaning'), findsOneWidget);
  });

  testWidgets('no other members shows plain text without a chevron',
      (tester) async {
    await _open(tester);
    final row = find.byKey(const ValueKey('event-form-assignee-static'));
    expect(row, findsOneWidget);
    expect(find.byKey(const ValueKey('event-form-assignee')), findsNothing);
    expect(find.textContaining('No hay otros miembros disponibles'),
        findsOneWidget);
    expect(find.byIcon(Icons.chevron_right), findsNothing);
  });

  testWidgets('members can be assigned from the field', (tester) async {
    await _open(tester, members: [_user('w1', 'Alex Worker')]);
    expect(find.textContaining('Elige quién realizará esta visita'),
        findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('event-form-assignee')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Alex Worker'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmar (1)'));
    await tester.pumpAndSettle();
    expect(
        find.descendant(
          of: find.byKey(const ValueKey('event-form-assignee')),
          matching: find.text('Alex Worker'),
        ),
        findsOneWidget);
    final editor =
        tester.state<_EditorState>(find.byKey(const ValueKey('editor')));
    expect(editor.selectedUsers.map((u) => u.id), ['w1']);
  });

  testWidgets('cancel and close both dismiss the dialog', (tester) async {
    await _open(tester);
    await tester.tap(find.byKey(const ValueKey('event-form-cancel')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('add-event-dialog')), findsNothing);

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Cerrar'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('add-event-dialog')), findsNothing);
  });

  for (final brightness in Brightness.values) {
    testWidgets('dark and light themes lay out without overflow ($brightness)',
        (tester) async {
      await _open(tester, brightness: brightness);
      await tester.tap(find.text('Más opciones'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('small desktop window stacks paired fields inside the dialog',
      (tester) async {
    await _open(tester, size: const Size(720, 760));
    final dialog = _dialogRect(tester);
    expect(dialog.width, lessThanOrEqualTo(720 - 48));
    expect(tester.takeException(), isNull);
  });

  testWidgets('compact viewports use the full-screen editor', (tester) async {
    await _open(tester, size: const Size(390, 800));
    expect(find.byType(Dialog), findsOneWidget);
    final full = tester.widget<Dialog>(find.byType(Dialog));
    expect(full.insetPadding, EdgeInsets.zero, reason: 'Dialog.fullscreen');
    double top(String key) => tester.getRect(find.byKey(ValueKey(key))).top;
    expect(top('event-form-client'), lessThan(top('event-form-service')),
        reason: 'stacked on a phone');
    expect(top('event-form-start'), lessThan(top('event-form-end')));
    // The footer stacks its hint above the actions on a phone.
    final hint =
        tester.getRect(find.byKey(const ValueKey('event-form-submit-hint')));
    final button =
        tester.getRect(find.byKey(const ValueKey('event-form-submit')));
    expect(hint.bottom, lessThanOrEqualTo(button.top));
    expect(
        tester.getRect(find.byKey(const ValueKey('event-form-submit'))).bottom,
        lessThanOrEqualTo(800));
    expect(tester.takeException(), isNull);
  });

  test('duration labels', () {
    expect(
        DateTimeSection.formatDuration(const Duration(minutes: 45)), '45 min');
    expect(DateTimeSection.formatDuration(const Duration(hours: 1)), '1 h');
    expect(DateTimeSection.formatDuration(const Duration(minutes: 90)),
        '1 h 30 min');
    expect(DateTimeSection.formatDuration(const Duration(days: 2, hours: 3)),
        '2 d 3 h');
    expect(DateTimeSection.formatDuration(Duration.zero), '0 min');
  });

  testWidgets('end before start is flagged in the schedule', (tester) async {
    await tester.pumpWidget(MaterialApp(
      locale: const Locale('es'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: DateTimeSection(
          title: 'Horario',
          cardBuilder: SectionCard.new,
          startDate: DateTime(2026, 12, 3, 10),
          endDate: DateTime(2026, 12, 3, 9),
          onStartTap: () {},
          onEndTap: () {},
        ),
      ),
    ));
    final l = AppLocalizations.of(tester.element(find.byType(Scaffold)))!;
    expect(find.text(l.endDateMustBeAfterStartDate), findsOneWidget);
    expect(find.textContaining('Duración'), findsNothing);
  });
}
