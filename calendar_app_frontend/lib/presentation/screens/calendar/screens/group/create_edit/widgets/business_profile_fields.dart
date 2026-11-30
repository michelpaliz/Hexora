import 'package:flutter/material.dart';

class BusinessProfileFields extends StatefulWidget {
  const BusinessProfileFields({
    super.key,
    required this.sector,
    required this.activities,
    required this.onSectorChanged,
    required this.onActivitiesChanged,
  });

  final String? sector;
  final List<String> activities;
  final ValueChanged<String?> onSectorChanged;
  final ValueChanged<List<String>> onActivitiesChanged;

  @override
  State<BusinessProfileFields> createState() => _BusinessProfileFieldsState();
}

class _BusinessProfileFieldsState extends State<BusinessProfileFields> {
  final _activityController = TextEditingController();
  String? _sector;
  late List<String> _activities;

  static const _sectors = <(String, String, String)>[
    ('gardening_maintenance', 'Jardinería y mantenimiento', 'Gardening and maintenance'),
    ('construction_renovation', 'Construcción y reformas', 'Construction and renovation'),
    ('cleaning_services', 'Limpieza y servicios', 'Cleaning and services'),
    ('professional_services', 'Servicios profesionales', 'Professional services'),
    ('retail', 'Comercio', 'Retail'),
    ('hospitality', 'Hostelería y restauración', 'Hospitality and food service'),
    ('technology', 'Tecnología', 'Technology'),
    ('real_estate', 'Gestión inmobiliaria', 'Real estate management'),
    ('other', 'Otra actividad', 'Other'),
  ];

  bool get _spanish => Localizations.localeOf(context).languageCode == 'es';

  @override
  void initState() {
    super.initState();
    _sector = widget.sector;
    _activities = widget.activities.toSet().take(12).toList();
  }

  @override
  void didUpdateWidget(covariant BusinessProfileFields oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.sector != widget.sector) _sector = widget.sector;
    if (oldWidget.activities != widget.activities) {
      _activities = widget.activities.toSet().take(12).toList();
    }
  }

  @override
  void dispose() {
    _activityController.dispose();
    super.dispose();
  }

  void _addActivity() {
    final value = _activityController.text.trim();
    if (value.isEmpty || _activities.length >= 12 ||
        _activities.any((item) => item.toLowerCase() == value.toLowerCase())) {
      return;
    }
    final updated = [..._activities, value.length > 80 ? value.substring(0, 80) : value];
    setState(() => _activities = updated);
    widget.onActivitiesChanged(updated);
    _activityController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final es = _spanish;
    final validValue = _sectors.any((item) => item.$1 == _sector)
        ? _sector
        : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DropdownButtonFormField<String>(
          value: validValue,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: es ? 'Sector principal (opcional)' : 'Primary sector (optional)',
            helperText: es
                ? 'Puedes dejarlo sin seleccionar y cambiarlo más adelante.'
                : 'You can leave this blank and change it later.',
            border: const OutlineInputBorder(),
          ),
          items: [
            DropdownMenuItem(
              value: '',
              child: Text(es ? 'Sin seleccionar' : 'Not selected'),
            ),
            ..._sectors.map((sector) => DropdownMenuItem(
            value: sector.$1,
            child: Text(es ? sector.$2 : sector.$3, overflow: TextOverflow.ellipsis),
          )),
          ],
          onChanged: (value) {
            final selected = value?.isEmpty == true ? null : value;
            setState(() => _sector = selected);
            widget.onSectorChanged(selected);
          },
        ),
        const SizedBox(height: 12),
        Text(es ? 'Actividades (opcional)' : 'Activities (optional)',
            style: Theme.of(context).textTheme.labelLarge),
        const SizedBox(height: 4),
        Text(es
            ? 'Añade los servicios que ofrece tu negocio, por ejemplo jardinería, piscinas o limpieza.'
            : 'Add services your business provides, such as gardening, pools, or cleaning.',
            style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 8),
        Row(children: [
          Expanded(child: TextField(
            controller: _activityController,
            maxLength: 80,
            decoration: InputDecoration(
              hintText: es ? 'Añadir una actividad' : 'Add an activity',
              counterText: '',
              border: const OutlineInputBorder(),
              isDense: true,
            ),
            onSubmitted: (_) => _addActivity(),
          )),
          const SizedBox(width: 8),
          IconButton.filledTonal(
            tooltip: es ? 'Añadir actividad' : 'Add activity',
            onPressed: _activities.length >= 12 ? null : _addActivity,
            icon: const Icon(Icons.add_rounded),
          ),
        ]),
        if (_activities.isNotEmpty) ...[
          const SizedBox(height: 6),
          Wrap(spacing: 6, runSpacing: 4, children: _activities.map((activity) => InputChip(
            label: Text(activity),
            onDeleted: () {
              final updated = _activities.where((value) => value != activity).toList();
              setState(() => _activities = updated);
              widget.onActivitiesChanged(updated);
            },
          )).toList()),
        ],
      ],
    );
  }
}
