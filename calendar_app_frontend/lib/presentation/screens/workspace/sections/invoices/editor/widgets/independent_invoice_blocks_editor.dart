import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_concept_utils.dart';
import 'package:hexora/services/invoicing/models/manual_editor_capabilities.dart';
import 'blocks_table/block_card.dart';
import 'invoice_form_sheet/invoice_blocks_editor.dart';
import 'invoice_context_help.dart';

class IndependentInvoiceBlocksEditor extends StatefulWidget {
  final List<InvoiceBlockDraft> blocks;
  final VoidCallback onChanged;
  final List<ManualEditorBlockTypeCapability> availableBlockTypes;
  const IndependentInvoiceBlocksEditor(
      {super.key,
      required this.blocks,
      required this.onChanged,
      required this.availableBlockTypes});
  @override
  State<IndependentInvoiceBlocksEditor> createState() =>
      IndependentInvoiceBlocksEditorState();
}

class IndependentInvoiceBlocksEditorState
    extends State<IndependentInvoiceBlocksEditor> {
  final _collapsed = <String>{};
  String? _selected;
  bool get _es => Localizations.localeOf(context).languageCode == 'es';
  String tr(String es, String en) => _es ? es : en;
  List<InvoiceBlockDraft> get roots =>
      widget.blocks.where((b) => b.parentGroupId == null).toList();
  List<InvoiceBlockDraft> members(InvoiceBlockDraft group) =>
      widget.blocks.where((b) => b.parentGroupId == group.blockId).toList();
  List<InvoiceBlockDraft> get groups =>
      roots.where((b) => b.isExplicitGroup).toList();
  @override
  void didUpdateWidget(covariant IndependentInvoiceBlocksEditor oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(widget.blocks, oldWidget.blocks)) {
      _collapsed.clear();
      _selected = null;
    }
  }

  void changed() {
    widget.onChanged();
    if (mounted) setState(() {});
  }

  Future<bool> confirm(String title, String message) async =>
      await showDialog<bool>(
          context: context,
          builder: (context) =>
              AlertDialog(title: Text(title), content: Text(message), actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context, false),
                    child: Text(tr('Cancelar', 'Cancel'))),
                FilledButton(
                    onPressed: () => Navigator.pop(context, true),
                    child: Text(tr('Confirmar', 'Confirm')))
              ])) ==
      true;
  String title(InvoiceBlockDraft group) => group.groupKind == 'date'
      ? DateFormat.yMMMd(Localizations.localeOf(context).toString())
          .format(DateTime.parse(group.groupValue!))
      : group.title.text;
  String kindLabel(String? kind) => switch (kind) {
        'date' => tr('Fecha', 'Date'),
        'unit' => tr('Vivienda / unidad', 'Property / unit'),
        _ => tr('Personalizado', 'Custom')
      };
  IconData kindIcon(String? kind) => switch (kind) {
        'date' => Icons.calendar_today_outlined,
        'unit' => Icons.home_outlined,
        _ => Icons.folder_outlined
      };
  String inheritedValue(InvoiceBlockDraft item, String? kind) => kind == 'date'
      ? cleanInvoiceServiceDate(item.serviceDateCtrl.text) ?? ''
      : item.conceptTitleCtrl.text.trim();
  void inherit(InvoiceBlockDraft item, InvoiceBlockDraft group) {
    if (group.groupKind == 'date') {
      item.serviceDateCtrl.text = group.groupValue!;
    }
    if (group.groupKind == 'unit') {
      item.conceptTitleCtrl.text = group.groupValue!;
    }
    item.syncConceptMetadata();
  }

  Future<InvoiceBlockDraft?> createGroup() async {
    final group = await _groupDialog();
    if (!mounted || group == null) return null;
    widget.blocks.add(group);
    changed();
    return group;
  }

  Future<InvoiceBlockDraft?> _groupDialog({InvoiceBlockDraft? existing}) async {
    var kind = existing?.groupKind ?? 'date';
    var date = DateTime.tryParse(existing?.groupValue ?? '') ?? DateTime.now();
    final input = TextEditingController(
        text: existing == null
            ? ''
            : existing.groupKind == 'unit'
                ? existing.groupValue
                : existing.title.text);
    final form = GlobalKey<FormState>();
    final route = DialogRoute<InvoiceBlockDraft>(
        context: context,
        builder: (context) => StatefulBuilder(
            builder: (context, update) => AlertDialog(
                    title: Text(existing == null
                        ? tr('Nuevo grupo', 'New group')
                        : tr('Editar grupo', 'Edit group')),
                    content: SizedBox(
                        width: 350,
                        child: Form(
                            key: form,
                            child: Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (existing == null)
                                    DropdownButtonFormField<String>(
                                        initialValue: kind,
                                        decoration: InputDecoration(
                                            labelText: tr(
                                                'Tipo de grupo', 'Group type')),
                                        items: [
                                          for (final value in [
                                            'date',
                                            'unit',
                                            'custom'
                                          ])
                                            DropdownMenuItem(
                                                value: value,
                                                child: Text(kindLabel(value)))
                                        ],
                                        onChanged: (value) => update(() {
                                              kind = value!;
                                              input.clear();
                                            })),
                                  const SizedBox(height: 12),
                                  if (kind == 'date')
                                    OutlinedButton.icon(
                                        icon: const Icon(
                                            Icons.calendar_today_outlined),
                                        label: Text(DateFormat.yMMMd(
                                                Localizations.localeOf(context)
                                                    .toString())
                                            .format(date)),
                                        onPressed: () async {
                                          final selected = await showDatePicker(
                                              context: context,
                                              initialDate: date,
                                              firstDate: DateTime(
                                                  date.year < 1900
                                                      ? date.year
                                                      : 1900),
                                              lastDate: DateTime(
                                                  date.year > 2200
                                                      ? date.year + 1
                                                      : 2200),
                                              initialEntryMode:
                                                  DatePickerEntryMode
                                                      .calendarOnly);
                                          if (selected != null &&
                                              context.mounted) {
                                            update(() => date = selected);
                                          }
                                        })
                                  else
                                    TextFormField(
                                        controller: input,
                                        autofocus: true,
                                        maxLength: 100,
                                        decoration: InputDecoration(
                                            labelText: kind == 'unit'
                                                ? kindLabel(kind)
                                                : tr('Nombre del grupo',
                                                    'Group name'),
                                            hintText: kind == 'unit'
                                                ? 'B30'
                                                : tr(
                                                    'Materiales', 'Materials')),
                                        validator: (value) =>
                                            (value ?? '').trim().isEmpty
                                                ? tr('Introduce un valor',
                                                    'Enter a value')
                                                : null),
                                  const SizedBox(height: 8),
                                  InvoiceContextHint(kind == 'date'
                                      ? tr(
                                          'Los nuevos conceptos heredarán la fecha seleccionada.',
                                          'New items inherit the selected date.')
                                      : kind == 'unit'
                                          ? tr(
                                              'Los nuevos conceptos heredarán esta vivienda / unidad.',
                                              'New items inherit this property / unit.')
                                          : tr(
                                              'El grupo no modifica los datos de sus conceptos.',
                                              'This group does not change item metadata.')),
                                ]))),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: Text(tr('Cancelar', 'Cancel'))),
                      FilledButton(
                          onPressed: () {
                            if (!(form.currentState?.validate() ?? false)) {
                              return;
                            }
                            final value = kind == 'date'
                                ? DateFormat('yyyy-MM-dd').format(date)
                                : input.text.trim();
                            Navigator.pop(
                                context,
                                InvoiceBlockDraft(
                                    type: InvoiceBlockType.section,
                                    blockId: existing?.blockId,
                                    groupKind: kind,
                                    groupValue: kind == 'custom' ? null : value,
                                    title: value,
                                    isBillable: false));
                          },
                          child: Text(existing == null
                              ? tr('Crear', 'Create')
                              : tr('Guardar', 'Save')))
                    ])));
    route.completed.then((_) => input.dispose());
    return Navigator.of(context).push(route);
  }

  Future<void> editGroup(InvoiceBlockDraft group) async {
    final proposal = await _groupDialog(existing: group);
    if (!mounted || proposal == null) return;
    final followers = members(group)
        .where((b) =>
            b.isItem &&
            (inheritedValue(b, group.groupKind).isEmpty ||
                inheritedValue(b, group.groupKind) == group.groupValue))
        .toList();
    if (group.groupKind != 'custom' &&
        group.groupValue != proposal.groupValue &&
        followers.isNotEmpty) {
      final ok = await confirm(
          tr('Actualizar datos heredados', 'Update inherited values'),
          tr('Se actualizarán ${followers.length} conceptos. Los valores modificados individualmente se conservarán.',
              '${followers.length} items will be updated. Individually edited values will be preserved.'));
      if (!mounted || !ok) {
        proposal.dispose();
        return;
      }
      for (final item in followers) {
        inherit(item, proposal);
      }
    }
    group.title.text = proposal.title.text;
    group.groupValue = proposal.groupValue;
    proposal.dispose();
    changed();
  }

  void addItem([InvoiceBlockDraft? group]) {
    final item = InvoiceBlockDraft.item()..parentGroupId = group?.blockId;
    if (group != null) {
      inherit(item, group);
      final children = members(group);
      widget.blocks.insert(
          widget.blocks.indexOf(children.isEmpty ? group : children.last) + 1,
          item);
      _collapsed.remove(group.blockId);
    } else {
      widget.blocks.add(item);
    }
    _selected = item.blockId;
    changed();
  }

  void reorder(List<InvoiceBlockDraft> siblings, int oldIndex, int newIndex,
      {InvoiceBlockDraft? parent}) {
    if (oldIndex < 0 ||
        oldIndex >= siblings.length ||
        newIndex < 0 ||
        newIndex > siblings.length) {
      return;
    }
    if (newIndex > oldIndex) newIndex--;
    if (newIndex == oldIndex) return;
    final selected = _selected;
    final original = List<InvoiceBlockDraft>.of(widget.blocks);
    final moved = siblings.removeAt(oldIndex);
    siblings.insert(newIndex, moved);
    if (parent == null) {
      final ordered = <InvoiceBlockDraft>[];
      for (final root in siblings) {
        ordered.add(root);
        if (root.isExplicitGroup) {
          ordered
              .addAll(original.where((b) => b.parentGroupId == root.blockId));
        }
      }
      widget.blocks
        ..clear()
        ..addAll(ordered);
    } else {
      final start = widget.blocks.indexOf(parent) + 1;
      widget.blocks.replaceRange(start, start + siblings.length, siblings);
    }
    _selected = selected;
    changed();
  }

  Future<void> moveItem(InvoiceBlockDraft item, {bool outside = false}) async {
    final choice = outside
        ? 'root'
        : await showDialog<String>(
            context: context,
            builder: (context) => SimpleDialog(
                    title: Text(tr('Mover a grupo', 'Move to group')),
                    children: [
                      SimpleDialogOption(
                          onPressed: () => Navigator.pop(context, 'root'),
                          child: Text(tr('Fuera del grupo', 'Outside groups'))),
                      for (final group in groups
                          .where((g) => g.blockId != item.parentGroupId))
                        SimpleDialogOption(
                            onPressed: () => Navigator.pop(
                                context, 'group:${group.blockId}'),
                            child: Text(
                                '${kindLabel(group.groupKind)} · ${title(group)}')),
                      SimpleDialogOption(
                          onPressed: () => Navigator.pop(context, 'new'),
                          child: Text(tr('Nuevo grupo', 'New group'))),
                    ]));
    if (!mounted ||
        choice == null ||
        (choice == 'root' && item.parentGroupId == null)) {
      return;
    }
    InvoiceBlockDraft? destination;
    if (choice == 'new') {
      destination = await createGroup();
      if (!mounted || destination == null) return;
    } else if (choice != 'root') {
      destination =
          groups.where((g) => 'group:${g.blockId}' == choice).firstOrNull;
      if (destination == null) return;
    }
    if (destination != null && destination.groupKind != 'custom') {
      final oldValue = inheritedValue(item, destination.groupKind);
      if (oldValue.isNotEmpty && oldValue != destination.groupValue) {
        final ok = await confirm(
            tr('Actualizar datos del concepto', 'Update item metadata'),
            tr('Mover este concepto cambiará ${kindLabel(destination.groupKind).toLowerCase()} de «$oldValue» a «${destination.groupValue}». Sus importes se conservarán.',
                'Moving this item changes ${kindLabel(destination.groupKind).toLowerCase()} from “$oldValue” to “${destination.groupValue}”. Its amounts stay the same.'));
        if (!mounted || !ok) return;
      }
      inherit(item, destination);
    }
    final oldParent =
        groups.where((g) => g.blockId == item.parentGroupId).firstOrNull;
    widget.blocks.remove(item);
    item.parentGroupId = destination?.blockId;
    if (destination != null) {
      final children = members(destination);
      widget.blocks.insert(
          widget.blocks
                  .indexOf(children.isEmpty ? destination : children.last) +
              1,
          item);
      _collapsed.remove(destination.blockId);
    } else if (oldParent != null) {
      final children = members(oldParent);
      widget.blocks.insert(
          widget.blocks.indexOf(children.isEmpty ? oldParent : children.last) +
              1,
          item);
    } else {
      widget.blocks.add(item);
    }
    changed();
  }

  void ungroup(InvoiceBlockDraft group) {
    for (final item in members(group)) {
      item.parentGroupId = null;
    }
    widget.blocks.remove(group);
    _collapsed.remove(group.blockId);
    group.dispose();
    changed();
  }

  Future<void> deleteGroup(InvoiceBlockDraft group) async {
    final children = members(group);
    if (children.isNotEmpty) {
      final action = await showDialog<String>(
          context: context,
          builder: (context) => AlertDialog(
                  title: Text(tr('Eliminar grupo', 'Delete group')),
                  content: Text(tr(
                      'Este grupo contiene ${children.length} bloques. Puedes conservarlos como bloques independientes o eliminarlos junto con el grupo.',
                      'This group contains ${children.length} blocks. Keep them as standalone blocks or delete them with the group.')),
                  actions: [
                    TextButton(
                        onPressed: () => Navigator.pop(context),
                        child: Text(tr('Cancelar', 'Cancel'))),
                    TextButton(
                        onPressed: () => Navigator.pop(context, 'keep'),
                        child: Text(tr('Conservar conceptos', 'Keep items'))),
                    TextButton(
                        onPressed: () => Navigator.pop(context, 'delete'),
                        child: Text(tr('Eliminar todo', 'Delete all')))
                  ]));
      if (!mounted || action == null) return;
      if (action == 'keep') {
        ungroup(group);
        return;
      }
    }
    for (final block in [group, ...children]) {
      widget.blocks.remove(block);
      block.dispose();
    }
    _collapsed.remove(group.blockId);
    changed();
  }

  void duplicate(InvoiceBlockDraft item) {
    final copy = InvoiceBlockDraft(
        type: item.type,
        parentGroupId: item.parentGroupId,
        conceptTitle: item.conceptTitleCtrl.text,
        conceptItems: item.conceptItemsCtrl.text.split('\n'),
        serviceDate: item.serviceDateCtrl.text,
        description: item.description.text,
        qty: item.qtyCtrl.text,
        unit: item.unitCtrl.text,
        unitPrice: item.unitPriceCtrl.text,
        discountRate: item.discountRateCtrl.text,
        taxRate: item.taxRateCtrl.text,
        isBillable: item.isBillable);
    widget.blocks.insert(widget.blocks.indexOf(item) + 1, copy);
    changed();
  }

  Widget dragHandle(int index, String message) => Tooltip(
      message: message,
      child: ReorderableDragStartListener(
          index: index,
          child: Padding(
              padding: const EdgeInsets.all(8),
              child: Icon(Icons.drag_indicator,
                  size: 18,
                  color: Theme.of(context).colorScheme.onSurfaceVariant))));
  Widget card(InvoiceBlockDraft item, int index,
      List<InvoiceBlockDraft> siblings, InvoiceBlockDraft? parent) {
    final inherited = parent != null &&
        parent.groupKind != 'custom' &&
        inheritedValue(item, parent.groupKind) == parent.groupValue;
    final hint = parent == null
        ? tr('Concepto independiente', 'Standalone item')
        : inherited
            ? parent.groupKind == 'date'
                ? tr('Fecha heredada del grupo', 'Date inherited from group')
                : tr('Vivienda heredada del grupo',
                    'Property inherited from group')
            : tr('Datos propios · grupo conservado',
                'Own metadata · same group');
    void deleteItem() {
      widget.blocks.remove(item);
      item.dispose();
      changed();
    }

    Widget actions() => PopupMenuButton<String>(
        tooltip: tr('Opciones del bloque', 'Block options'),
        onSelected: (value) {
          if (value == 'up') {
            reorder(siblings, index, index - 1, parent: parent);
          }
          if (value == 'down') {
            reorder(siblings, index, index + 2, parent: parent);
          }
          if (value == 'delete') deleteItem();
          if (value == 'move') moveItem(item);
          if (value == 'outside') moveItem(item, outside: true);
          if (value == 'duplicate') duplicate(item);
        },
        itemBuilder: (_) => [
              PopupMenuItem(
                  value: 'up',
                  enabled: index > 0,
                  child: Text(tr('Mover arriba', 'Move up'))),
              PopupMenuItem(
                  value: 'down',
                  enabled: index < siblings.length - 1,
                  child: Text(tr('Mover abajo', 'Move down'))),
              if (item.isItem) ...[
                PopupMenuItem(
                    value: 'move',
                    child: Text(tr('Mover a grupo', 'Move to group'))),
                if (item.parentGroupId != null)
                  PopupMenuItem(
                      value: 'outside',
                      child: Text(tr('Sacar concepto del grupo',
                          'Move item outside group'))),
                PopupMenuItem(
                    value: 'duplicate',
                    child: Text(tr('Duplicar concepto', 'Duplicate item'))),
              ],
              PopupMenuItem(
                  value: 'delete', child: Text(tr('Eliminar', 'Delete'))),
            ],
        icon: const Icon(Icons.more_vert, size: 18));
    return BlockCard(
        key: ValueKey(item.blockId),
        index: index,
        total: siblings.length,
        block: item,
        selected: _selected == item.blockId,
        availableBlockTypes: widget.availableBlockTypes,
        groupingMode: 'explicit',
        contextHint: hint,
        propertyContext: parent?.groupKind == 'unit',
        inheritedGroupKind: inherited ? parent.groupKind : null,
        compactActions: actions(),
        extraActions: Row(mainAxisSize: MainAxisSize.min, children: [
          dragHandle(
              index, tr('Arrastrar para cambiar el orden', 'Drag to reorder')),
          actions(),
        ]),
        onSelect: () => setState(() => _selected = item.blockId),
        onDelete: deleteItem,
        onMoveUp: () => reorder(siblings, index, index - 1, parent: parent),
        onMoveDown: () => reorder(siblings, index, index + 2, parent: parent),
        onChanged: changed,
        onAddChecklistItem: () {
          item.checklistItems.add(InvoiceChecklistItemDraft());
          changed();
        },
        onRemoveChecklistItem: (i) {
          item.checklistItems.removeAt(i).dispose();
          changed();
        });
  }

  Widget groupCard(
      InvoiceBlockDraft group, int index, List<InvoiceBlockDraft> siblings) {
    final children = members(group);
    final count = children.where((b) => b.isItem).length;
    final subtotal = children.where((b) => b.isBillableItem).fold<num>(
        0,
        (sum, b) =>
            sum +
            (b.qty ?? 1) *
                (b.unitPrice ?? 0) *
                (1 - (b.discountRate ?? 0) / 100));
    final collapsed = _collapsed.contains(group.blockId);
    final cs = Theme.of(context).colorScheme;
    return Container(
        key: ValueKey(group.blockId),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.all(6),
        decoration: BoxDecoration(
            color: cs.primaryContainer.withValues(alpha: .22),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: cs.primary.withValues(alpha: .2))),
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          LayoutBuilder(builder: (context, constraints) {
            final wide = constraints.maxWidth > 650;
            return Row(children: [
              if (wide)
                dragHandle(
                    index,
                    tr('Arrastrar grupo para cambiar el orden',
                        'Drag group to reorder')),
              if (wide) ...[
                IconButton(
                    tooltip: tr('Mover grupo arriba', 'Move group up'),
                    onPressed: index == 0
                        ? null
                        : () => reorder(siblings, index, index - 1),
                    icon: const Icon(Icons.arrow_upward, size: 17)),
                IconButton(
                    tooltip: tr('Mover grupo abajo', 'Move group down'),
                    onPressed: index == siblings.length - 1
                        ? null
                        : () => reorder(siblings, index, index + 2),
                    icon: const Icon(Icons.arrow_downward, size: 17)),
              ],
              IconButton(
                  tooltip: collapsed
                      ? tr('Expandir grupo', 'Expand group')
                      : tr('Contraer grupo', 'Collapse group'),
                  onPressed: () => setState(() => collapsed
                      ? _collapsed.remove(group.blockId)
                      : _collapsed.add(group.blockId)),
                  icon: Icon(
                      collapsed ? Icons.chevron_right : Icons.expand_more)),
              Icon(kindIcon(group.groupKind), size: 18),
              const SizedBox(width: 8),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    Text(title(group),
                        style: Theme.of(context)
                            .textTheme
                            .bodyMedium
                            ?.copyWith(fontWeight: FontWeight.w600)),
                    Text(
                        '${kindLabel(group.groupKind)} · $count ${tr('conceptos', 'items')}',
                        style: Theme.of(context).textTheme.bodySmall),
                    if (!wide)
                      Text(
                          '${NumberFormat.currency(locale: Localizations.localeOf(context).toString(), symbol: '€').format(subtotal)} · ${tr('Sin IVA', 'Before VAT')}',
                          style: Theme.of(context).textTheme.bodySmall),
                  ])),
              if (wide)
                Tooltip(
                    message: tr('Subtotal del grupo sin IVA',
                        'Group subtotal before VAT'),
                    child: Text(NumberFormat.currency(
                            locale: Localizations.localeOf(context).toString(),
                            symbol: '€')
                        .format(subtotal))),
              IconButton(
                  tooltip: tr('Añadir concepto al grupo', 'Add item to group'),
                  onPressed: () => addItem(group),
                  icon: const Icon(Icons.add)),
              PopupMenuButton<String>(
                  tooltip: tr('Opciones del grupo', 'Group options'),
                  onSelected: (action) {
                    if (action == 'edit') editGroup(group);
                    if (action == 'up') reorder(siblings, index, index - 1);
                    if (action == 'down') reorder(siblings, index, index + 2);
                    if (action == 'ungroup') ungroup(group);
                    if (action == 'delete') deleteGroup(group);
                  },
                  itemBuilder: (_) => [
                        PopupMenuItem(
                            value: 'edit',
                            child: Text(tr('Editar grupo', 'Edit group'))),
                        PopupMenuItem(
                            value: 'up',
                            enabled: index > 0,
                            child: Text(tr('Mover arriba', 'Move up'))),
                        PopupMenuItem(
                            value: 'down',
                            enabled: index < siblings.length - 1,
                            child: Text(tr('Mover abajo', 'Move down'))),
                        PopupMenuItem(
                            value: 'ungroup',
                            child: Text(tr('Desagrupar · conservar conceptos',
                                'Ungroup · keep items'))),
                        PopupMenuItem(
                            value: 'delete',
                            child: Text(tr('Eliminar grupo', 'Delete group'))),
                      ]),
            ]);
          }),
          if (!collapsed) ...[
            ReorderableListView(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                buildDefaultDragHandles: false,
                onReorder: (a, b) => reorder(children, a, b, parent: group),
                children: [
                  for (var i = 0; i < children.length; i++)
                    card(children[i], i, children, group)
                ]),
            Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                    onPressed: () => addItem(group),
                    icon: const Icon(Icons.add, size: 17),
                    label: Text(
                        tr('Añadir concepto al grupo', 'Add item to group')))),
          ],
        ]));
  }

  @override
  Widget build(BuildContext context) {
    final root = roots;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(
            child: Text(
                tr('Conceptos y grupos independientes',
                    'Independent items and groups'),
                style: Theme.of(context).textTheme.bodySmall)),
        InvoiceContextHelp(tr(
            'Puedes combinar conceptos independientes y grupos. Desagrupar conserva todos los conceptos y sus datos. Cambiar una fecha o vivienda individual no cambia su grupo.',
            'Combine standalone items and groups. Ungrouping preserves all items and metadata. Editing an individual date or property does not change group membership.'))
      ]),
      ReorderableListView(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          buildDefaultDragHandles: false,
          onReorder: (a, b) => reorder(root, a, b),
          children: [
            for (var i = 0; i < root.length; i++)
              root[i].isExplicitGroup
                  ? groupCard(root[i], i, root)
                  : card(root[i], i, root, null)
          ]),
      Wrap(spacing: 8, children: [
        TextButton.icon(
            onPressed: () => addItem(),
            icon: const Icon(Icons.add),
            label: Text(tr('Concepto independiente', 'Standalone item'))),
        TextButton.icon(
            onPressed: createGroup,
            icon: const Icon(Icons.create_new_folder_outlined),
            label: Text(tr('Nuevo grupo', 'New group')))
      ]),
    ]);
  }
}
