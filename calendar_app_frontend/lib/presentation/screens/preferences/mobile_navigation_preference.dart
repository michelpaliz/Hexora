import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/mobile_nav_registry.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';

class MobileNavigationPreference extends StatefulWidget {
  const MobileNavigationPreference({super.key});

  @override
  State<MobileNavigationPreference> createState() =>
      _MobileNavigationPreferenceState();
}

class _MobileNavigationPreferenceState extends State<MobileNavigationPreference> {
  String? _userId;
  String? _businessId;
  Stream<List<Group>>? _groups;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final userId = context.watch<UserDomain>().user?.id;
    if (_userId != userId) {
      _userId = userId;
      _businessId = null;
      _groups = userId == null
          ? null
          : context.read<GroupDomain>().watchGroupsForUser(userId);
    }
  }

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    if (_groups == null) {
      return Text(es ? 'Inicia sesión para personalizar el menú.'
          : 'Sign in to customize the menu.');
    }
    return StreamBuilder<List<Group>>(
      stream: _groups,
      builder: (context, snapshot) {
        final currentGroup = context.watch<GroupDomain>().currentGroup;
        final businesses = snapshot.data ??
            (currentGroup == null ? const <Group>[] : <Group>[currentGroup]);
        if (businesses.isEmpty) {
          return Text(es ? 'Crea o selecciona un negocio para personalizar el menú.'
              : 'Create or select a business to customize the menu.');
        }
        final currentId = currentGroup?.id;
        final selectedId = [_businessId, currentId]
            .whereType<String>()
            .firstWhere(
              (id) => businesses.any((group) => group.id == id),
              orElse: () => businesses.first.id,
            );
        final group = businesses.firstWhere((item) => item.id == selectedId);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(es ? 'Elige el negocio cuyo menú móvil quieres configurar.'
                : 'Choose the business whose mobile menu you want to configure.'),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              value: selectedId,
              isExpanded: true,
              decoration: InputDecoration(
                labelText: es ? 'Negocio' : 'Business',
                border: const OutlineInputBorder(),
              ),
              items: [
                for (final item in businesses)
                  DropdownMenuItem(value: item.id,
                    child: Text(item.name, overflow: TextOverflow.ellipsis)),
              ],
              onChanged: (id) => setState(() => _businessId = id),
            ),
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                icon: const Icon(Icons.tune_rounded),
                label: Text(es ? 'Personalizar menú inferior'
                    : 'Customize bottom navigation'),
                onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(
                  builder: (_) => MobileNavigationEditor(
                    group: group, userId: _userId!,
                  ),
                )),
              ),
            ),
          ],
        );
      },
    );
  }
}

class MobileNavigationEditor extends StatefulWidget {
  const MobileNavigationEditor({super.key, required this.group, required this.userId});

  final Group group;
  final String userId;

  @override
  State<MobileNavigationEditor> createState() => _MobileNavigationEditorState();
}

class _MobileNavigationEditorState extends State<MobileNavigationEditor> {
  List<String> _selected = List.of(MobileNavRegistry.defaults);
  bool _loading = true;
  bool _saving = false;
  String? _error;

  bool get _es => Localizations.localeOf(context).languageCode == 'es';

  bool get _canSeeAdmin {
    if (widget.group.ownerId == widget.userId) return true;
    return GroupRole.fromWire(widget.group.userRoles[widget.userId]).rank >=
        GroupRole.coAdmin.rank;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final preferences = context.read<UserPreferencesProvider>();
    try {
      await preferences.bindUser(widget.userId);
      await preferences.loadMobileNavigation(widget.group.id);
    } catch (_) {
      if (mounted) setState(() => _error = _es
          ? 'No se pudo sincronizar. Se muestra la última configuración guardada en este dispositivo.'
          : 'Could not sync. Showing the last configuration saved on this device.');
    }
    if (!mounted) return;
    setState(() {
      _selected = List.of(preferences.mobileNavigationFor(widget.group.id) ??
          MobileNavRegistry.visibleModules(null, _canSeeAdmin, widget.group)
              .map((module) => module.id));
      _loading = false;
    });
  }

  void _move(int from, int to) {
    if (to < 0 || to >= _selected.length) return;
    setState(() {
      final item = _selected.removeAt(from);
      _selected.insert(to, item);
    });
  }

  Future<void> _save() async {
    if (_saving) return;
    setState(() { _saving = true; _error = null; });
    try {
      await context.read<UserPreferencesProvider>()
          .saveMobileNavigation(widget.group.id, _selected);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(
          _es ? 'Menú inferior guardado.' : 'Bottom navigation saved.')));
    } catch (_) {
      if (mounted) setState(() => _error = _es
          ? 'No se pudo guardar. El menú anterior sigue activo.'
          : 'Could not save. The previous menu remains active.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final es = _es;
    final cs = Theme.of(context).colorScheme;
    final available = MobileNavRegistry.modules.where((module) =>
        module.available(_canSeeAdmin, widget.group) && !_selected.contains(module.id)).toList();
    return Scaffold(
      backgroundColor: Theme.of(context).brightness == Brightness.light
          ? const Color(0xFFF2F7FC) : cs.surface,
      appBar: HexoraMobileAppBar(
        title: es ? 'Personalizar menú inferior' : 'Customize bottom navigation',
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : Column(children: [
              Expanded(child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(es
                      ? 'Elige hasta cuatro accesos. Inicio permanece siempre en primer lugar.'
                      : 'Choose up to four shortcuts. Home always stays first.'),
                  const SizedBox(height: 14),
                  _surface(cs, Column(children: [
                    ListTile(
                      dense: true,
                      leading: const Icon(Icons.home_outlined),
                      title: Text(es ? 'Inicio' : 'Home'),
                      subtitle: Text(es ? 'Acceso fijo' : 'Fixed access'),
                      trailing: const Icon(Icons.lock_outline_rounded),
                    ),
                    if (_selected.isNotEmpty) const Divider(height: 1),
                    ReorderableListView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      buildDefaultDragHandles: false,
                      itemCount: _selected.length,
                      onReorder: (oldIndex, newIndex) {
                        if (newIndex > oldIndex) newIndex--;
                        _move(oldIndex, newIndex);
                      },
                      itemBuilder: (context, index) {
                        final id = _selected[index];
                        final module = MobileNavRegistry.byId(id)!;
                        final enabled = module.available(_canSeeAdmin, widget.group);
                        return ListTile(
                          key: ValueKey(id), dense: true,
                          leading: ReorderableDragStartListener(
                            index: index,
                            child: const Icon(Icons.drag_handle_rounded),
                          ),
                          title: Text(module.label(context), maxLines: 1,
                              overflow: TextOverflow.ellipsis),
                          subtitle: enabled ? null : Text(es ? 'Sin acceso actual' : 'Currently unavailable'),
                          trailing: PopupMenuButton<String>(
                            tooltip: es ? 'Acciones del acceso' : 'Shortcut actions',
                            onSelected: (action) {
                              if (action == 'up') _move(index, index - 1);
                              if (action == 'down') _move(index, index + 1);
                              if (action == 'remove') {
                                setState(() => _selected.removeAt(index));
                              }
                            },
                            itemBuilder: (_) => [
                              PopupMenuItem(value: 'up', enabled: index > 0,
                                  child: Text(es ? 'Subir' : 'Move up')),
                              PopupMenuItem(value: 'down',
                                  enabled: index < _selected.length - 1,
                                  child: Text(es ? 'Bajar' : 'Move down')),
                              PopupMenuItem(value: 'remove',
                                  child: Text(es ? 'Quitar' : 'Remove')),
                            ],
                          ),
                        );
                      },
                    ),
                  ])),
                  const SizedBox(height: 16),
                  Text(es ? 'Accesos disponibles' : 'Available shortcuts',
                      style: Theme.of(context).textTheme.titleSmall),
                  const SizedBox(height: 8),
                  _surface(cs, Column(children: [
                    for (final module in available)
                      ListTile(
                        dense: true,
                        leading: Icon(module.icon),
                        title: Text(module.label(context)),
                        trailing: IconButton(
                          tooltip: es ? 'Añadir' : 'Add',
                          onPressed: _selected.length >= 4 ? null
                              : () => setState(() => _selected.add(module.id)),
                          icon: const Icon(Icons.add_rounded),
                        ),
                      ),
                  ])),
                  const SizedBox(height: 12),
                  TextButton.icon(
                    onPressed: () => setState(() =>
                        _selected = MobileNavRegistry.visibleModules(null, _canSeeAdmin, widget.group)
                            .map((module) => module.id).toList()),
                    icon: const Icon(Icons.restart_alt_rounded),
                    label: Text(es ? 'Restaurar configuración predeterminada'
                        : 'Restore default configuration'),
                  ),
                  if (_error != null) Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(_error!, style: TextStyle(color: cs.error)),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _saving ? null : _save,
                    child: Text(es ? 'Guardar cambios' : 'Save changes'),
                  ),
                ],
              )),
              _preview(context),
            ]),
    );
  }

  Widget _surface(ColorScheme cs, Widget child) => Container(
    decoration: BoxDecoration(
      color: cs.surface,
      borderRadius: BorderRadius.circular(12),
      border: Border.all(color: cs.outlineVariant.withValues(alpha: .5)),
    ),
    child: child,
  );

  Widget _preview(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final visible = MobileNavRegistry.visibleModules(_selected, _canSeeAdmin, widget.group);
    final preview = [
      (Icons.home_outlined, _es ? 'Inicio' : 'Home'),
      for (final module in visible) (module.icon, module.label(context)),
    ];
    return SafeArea(
      top: false,
      child: Container(
        height: 64,
        decoration: BoxDecoration(color: cs.surface,
          border: Border(top: BorderSide(color: cs.outlineVariant))),
        child: Row(children: [
          for (final item in preview)
            Expanded(child: Column(mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(item.$1, size: 20, color: cs.primary),
                const SizedBox(height: 3),
                Text(item.$2, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 10)),
              ],
            )),
        ]),
      ),
    );
  }
}
