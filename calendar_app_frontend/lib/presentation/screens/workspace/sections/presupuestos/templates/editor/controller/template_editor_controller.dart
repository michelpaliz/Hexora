part of '../../presupuesto_template_editor_screen.dart';

class _PresupuestoTemplateEditorScreenState
    extends State<PresupuestoTemplateEditorScreen> {
  final _name = TextEditingController();
  final _instagram = TextEditingController();
  final _website = TextEditingController();
  final _watermark = TextEditingController();
  final _title = TextEditingController();
  final _subtitle = TextEditingController();
  final _intro = TextEditingController();
  final _highSeasonFrequency = TextEditingController();
  final _lowSeasonFrequency = TextEditingController();
  Set<int> _highSeasonMonths = {6, 7, 8, 9};
  bool _seasonEdited = false;
  bool _seasonMonthsEdited = false;
  bool _serviceChosen = false;
  bool _serviceSelectionError = false;

  void _updateSeasons(VoidCallback change) {
    setState(() {
      _seasonEdited = true;
      change();
      _syncSeasonVariables();
    });
  }

  final _previewPageController = PageController();
  final Map<String, TextEditingController> _variables = {};
  final List<_TemplateSectionState> _sections = [];
  final Map<String, bool> _sectionExpansionState = <String, bool>{};
  String? _hoveredSectionKey;
  String? _hoveredDefaultTemplateKey;
  final List<_TemplateImageState> _images = [];
  final Set<String> _libraryImageBusySlots = <String>{};
  late final PresupuestoDocumentDraftFlow _documentFlow;
  final Map<String, String> _loadedDocumentVariables = {};
  final Map<String, _TemplateVariableField> _variableFieldDefinitions = {};
  List<String> _unresolvedKeys = const [];
  dynamic _variableFieldsSource = const <dynamic>[];
  String _variableSchemaKey = 'unselected';

  List<Map<String, dynamic>> _templates = const [];
  List<Map<String, dynamic>> _defaultTemplates = const [];
  Map<String, dynamic> _sourceContent = const {};
  Map<String, dynamic>? _selectedDefaultTemplate;
  String? _selectedDefaultKey;
  String? _selectedTemplateSnapshot;
  String? _templateId;
  String? _logoUrl;
  int _activeStep = 0;
  bool _loading = true;
  bool _saving = false;
  bool _creatingDocumentFromTemplate = false;
  bool _downloading = false;
  bool _previewing = false;
  bool _startedBlank = false;
  double _previewZoom = 0.86;
  int _previewPage = 0;
  String? _selectedPreviewSectionKey;
  String? _loadErrorMessage;
  String? _creatingDefaultKey;
  String? _deletingTemplateId;
  String? _previewingDefaultKey;
  String? _previewingSavedTemplateId;
  final ClientsApi _clientsApi = ClientsApi();
  String? _selectedClientId;
  String? _selectedClientName;
  bool _customClientName = false;

  @override
  void initState() {
    super.initState();
    _documentFlow = PresupuestoDocumentDraftFlow(
      api: widget.api,
      presupuestoId: widget.presupuestoId,
    );
    _load();
  }

  @override
  void dispose() {
    _name.dispose();
    _instagram.dispose();
    _website.dispose();
    _watermark.dispose();
    _title.dispose();
    _subtitle.dispose();
    _intro.dispose();
    _highSeasonFrequency.dispose();
    _lowSeasonFrequency.dispose();
    _previewPageController.dispose();
    for (final controller in _variables.values) {
      controller.dispose();
    }
    for (final section in _sections) {
      section.dispose();
    }
    for (final image in _images) {
      image.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadErrorMessage = null;
    });
    try {
      if (!widget.templateOnly) {
        final presupuestoId = _documentFlow.presupuestoId;
        if (presupuestoId != null) {
          final responses = await Future.wait<Map<String, dynamic>>([
            widget.api.getTemplateContent(presupuestoId),
            widget.api.getTemplateVariables(presupuestoId),
          ]);
          final payload = responses[0];
          final content = _asMap(payload['content']) ?? const {};
          _templateId =
              _string(content['templateId']) ?? _string(payload['templateId']);
          _hydrate(content);
          _applyLoadedDocumentVariables(responses[1]);
          _selectedClientId = _string(payload['clientId']) ??
              _string(content['clientId']) ??
              _string(widget.initialBudget?['clientId']);
          _selectedClientName = _selectedClientId == null
              ? null
              : _variables['CLIENTE']?.text.trim();
          _customClientName = _selectedClientId == null &&
              (_variables['CLIENTE']?.text.trim().isNotEmpty ?? false);
          _variableSchemaKey = 'document:$presupuestoId';
          return;
        }
        if (!widget.createDocumentDraft) {
          throw Exception(
              'Selecciona un presupuesto para editar el documento.');
        }
      }

      if (widget.createDocumentDraft && _documentFlow.presupuestoId == null) {
        final responses = await Future.wait<Map<String, dynamic>>([
          widget.api.listTemplatesByGroup(widget.groupId),
          widget.api.listDefaultTemplates(),
        ]);
        final templates = responses[0]['templates'];
        final defaults = responses[1]['templates'];
        _templates = templates is List
            ? templates
                .map(_asMap)
                .whereType<Map<String, dynamic>>()
                .toList(growable: false)
            : const [];
        _defaultTemplates = defaults is List
            ? defaults
                .map(_asMap)
                .whereType<Map<String, dynamic>>()
                .toList(growable: false)
            : const [];
        final starterTemplate = _templates.isNotEmpty ? _templates.first : null;
        _templateId =
            _string(starterTemplate?['_id']) ?? _string(starterTemplate?['id']);
        _selectedDefaultKey = null;
        _selectedDefaultTemplate = null;
        _variableSchemaKey =
            _templateId == null ? 'unselected' : 'template:$_templateId';
        _hydrate(starterTemplate ?? _newDocumentSource());
        return;
      }

      final payload = await widget.api.listTemplatesByGroup(widget.groupId);
      final defaultsPayload = await widget.api.listDefaultTemplates();
      final templates = payload['templates'];
      _templates = templates is List
          ? templates
              .map(_asMap)
              .whereType<Map<String, dynamic>>()
              .toList(growable: false)
          : const [];
      final defaults = defaultsPayload['templates'];
      _defaultTemplates = defaults is List
          ? defaults
              .map(_asMap)
              .whereType<Map<String, dynamic>>()
              .toList(growable: false)
          : const [];
      final defaultTemplate = _asMap(payload['defaultTemplate']);
      final savedContent = _savedContent(widget.initialBudget);
      final firstTemplate = _templates.isNotEmpty ? _templates.first : null;
      final source = <String, dynamic>{
        ...?defaultTemplate,
        ...?firstTemplate,
        ...?savedContent,
      };
      _templateId = _string(source['_id']) ??
          _string(source['id']) ??
          _string(source['templateId']);
      final matchingTemplate = _templateById(_templateId);
      if (matchingTemplate != null && savedContent == null) {
        _hydrate(matchingTemplate);
      } else {
        _hydrate(source);
      }
      if (widget.templateOnly && widget.createNewTemplate) {
        _templateId = null;
        _selectedDefaultKey = null;
        _selectedDefaultTemplate = null;
        _hydrate(_newTemplateSource());
      } else if (widget.createDocumentDraft) {
        _templateId = null;
        _hydrate(_newDocumentSource());
      }
    } on PresupuestosApiException catch (e) {
      _loadErrorMessage = e.message;
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      _loadErrorMessage = e.toString().replaceFirst('Exception: ', '');
      if (mounted) {
        showErrorSnack(context, _loadErrorMessage!);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, dynamic>? _templateById(String? id) {
    final needle = id?.trim();
    if (needle == null || needle.isEmpty) return null;
    for (final template in _templates) {
      final value = _string(template['_id']) ?? _string(template['id']);
      if (value == needle) return template;
    }
    return null;
  }

  Future<void> _selectTemplate(String? id) async {
    final template = _templateById(id);
    if (template == null) return;
    final currentId = _templateId?.trim();
    if (currentId != id &&
        !await _confirmTemplateReplacement(
          nextName: _string(template['name']) ?? 'la plantilla seleccionada',
        )) {
      return;
    }
    if (!mounted) return;
    setState(() {
      _templateId = id;
      _startedBlank = false;
      _selectedDefaultKey = null;
      _selectedDefaultTemplate = null;
      _hydrate(template);
    });
  }

  Future<void> _useDefaultTemplate(Map<String, dynamic> template) async {
    final key = _string(template['key']);
    if (key == null || key.isEmpty || _creatingDefaultKey != null) return;

    if (_selectedDefaultKey != key &&
        !await _confirmTemplateReplacement(
          nextName: _string(template['name']) ?? 'la plantilla seleccionada',
        )) {
      return;
    }
    if (!mounted) return;

    final content = _templateContent(template);
    final sharedVariables = <String, String>{};
    final currentClient = _variables['CLIENTE']?.text;
    if (_selectedDefaultKey != null &&
        currentClient != null &&
        _readVariableFieldDefinitions(content['variableFields'])
            .containsKey('CLIENTE')) {
      sharedVariables['CLIENTE'] = currentClient;
    }
    setState(() {
      _selectedDefaultKey = key;
      _startedBlank = false;
      _selectedDefaultTemplate = Map<String, dynamic>.from(template);
      _variableSchemaKey = 'default:$key';
      _templateId = null;
      _hydrate(content, preservedVariables: sharedVariables);
      _activeStep = 0;
    });
  }

  Future<bool> _confirmTemplateReplacement({required String nextName}) async {
    if (!_hasTemplateEdits()) return true;
    return await showHexoraDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Cambiar plantilla'),
            content: Text(
              'Los cambios sin guardar se reemplazarán por el contenido de "$nextName".',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: const Text('Cancelar'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(dialogContext).pop(true),
                child: const Text('Cambiar plantilla'),
              ),
            ],
          ),
        ) ??
        false;
  }

  bool _hasTemplateEdits() {
    final snapshot = _selectedTemplateSnapshot;
    if (snapshot == null) return false;
    return snapshot != jsonEncode(_payload(includeTemplateId: false));
  }

  Map<String, dynamic> _templateContent(Map<String, dynamic> template) {
    for (final key in const ['content', 'templateContent']) {
      final content = _asMap(template[key]);
      if (content != null) {
        final merged = <String, dynamic>{
          ...template,
          ...content,
          'key': template['key']
        };
        merged.remove('content');
        merged.remove('templateContent');
        return merged;
      }
    }
    return Map<String, dynamic>.from(template);
  }

  Map<String, dynamic>? _savedContent(Map<String, dynamic>? budget) {
    if (budget == null) return null;
    for (final key in const [
      'templateContent',
      'presupuestoTemplateContent',
      'documentTemplateContent',
    ]) {
      final value = _asMap(budget[key]);
      if (value != null) return value;
    }
    return null;
  }

  void _hydrate(
    Map<String, dynamic> source, {
    Map<String, String> preservedVariables = const {},
  }) {
    _sourceContent = Map<String, dynamic>.from(source);
    _hydrateSeasons(source);
    final cleaningTemplate = _isCleaningTemplateSource(source);
    final sourceName = _string(source['name']);
    final sourceTitle = _string(source['title']);
    _name.text = cleaningTemplate && _isGardenPoolText(sourceName)
        ? 'Limpieza anual de escaleras y zonas comunes'
        : sourceName ?? 'Plantilla presupuesto';
    final header = _asMap(source['header']) ?? const {};
    _instagram.text = _string(header['instagram']) ?? '';
    _website.text = _string(header['website']) ?? '';
    _logoUrl = _string(header['logoUrl']);
    _watermark.text = _string(source['watermark']) ?? '';
    _title.text = cleaningTemplate && _isGardenPoolText(sourceTitle)
        ? 'Limpieza anual de escaleras y zonas comunes'
        : sourceTitle ?? '';
    _subtitle.text = _string(source['subtitle']) ?? '';
    _intro.text = _string(source['intro']) ?? '';

    for (final controller in _variables.values) {
      controller.dispose();
    }
    _variables.clear();
    final variables = _asMap(source['variables']) ?? const {};
    _variableFieldsSource = source['variableFields'] ?? const <dynamic>[];
    _variableFieldDefinitions
      ..clear()
      ..addAll(_readVariableFieldDefinitions(_variableFieldsSource));
    final variableFieldValues = _readVariableFieldValues(_variableFieldsSource);
    for (final key in {..._seasonVariableKeys, 'SERVICIO_MANTENIMIENTO'}) {
      if (variables.containsKey(key) ||
          (key == 'SERVICIO_MANTENIMIENTO' && _hasSeasons)) {
        _variableFieldDefinitions.putIfAbsent(
            key, () => _readVariableFieldDefinitions([key])[key]!);
      }
    }
    _serviceChosen = false;
    _serviceSelectionError = false;
    for (final key in _variableFieldDefinitions.keys) {
      _variables[key] = TextEditingController(
        text: preservedVariables[key] ??
            (key == 'SERVICIO_MANTENIMIENTO'
                ? _string(variables[key])
                : null) ??
            variableFieldValues[key] ??
            _string(variables[key]) ??
            '',
      );
    }
    if (_documentFlow.presupuestoId == null && !widget.templateOnly) {
      _variables['SERVICIO_MANTENIMIENTO']?.clear();
    }
    _readSeasonFrequencies();
    _recalculateVariableFields();

    for (final section in _sections) {
      section.dispose();
    }
    _sections
      ..clear()
      ..addAll(_sectionStates(source['sections']));
    if (_sections.any((section) => section.generatedFrequency)) {
      for (final key in SeasonalFrequency.keys) {
        _variableFieldDefinitions.putIfAbsent(
            key, () => _readVariableFieldDefinitions([key])[key]!);
        _variables.putIfAbsent(key,
            () => TextEditingController(text: _string(variables[key]) ?? ''));
      }
      if (_documentFlow.presupuestoId == null && !widget.templateOnly) {
        _variables['SERVICIO_MANTENIMIENTO']!.clear();
        if (_variables['MESES_TEMPORADA_ALTA']!.text.trim().isEmpty) {
          _variables['MESES_TEMPORADA_ALTA']!.text =
              _seasonMonthsText(_highSeasonMonths);
        }
      }
      final high = SeasonalFrequency.monthIndexes(
          _variables['MESES_TEMPORADA_ALTA']!.text);
      if (high != null &&
          high.isNotEmpty &&
          _variables['MESES_TEMPORADA_BAJA']!.text.trim().isEmpty) {
        _variables['MESES_TEMPORADA_BAJA']!.text = SeasonalFrequency.monthList(
            List.generate(12, (i) => i).where((i) => !high.contains(i)));
      }
      _readSeasonFrequencies();
    }
    if (_documentFlow.presupuestoId == null && !widget.templateOnly) {
      _bindDefaultServiceDescriptions();
    }

    for (final image in _images) {
      image.dispose();
    }
    _images
      ..clear()
      ..addAll(_imageStates(_imageDefinitions(source)));
    _selectedTemplateSnapshot = jsonEncode(_payload(includeTemplateId: false));
  }

  dynamic _imageDefinitions(Map<String, dynamic> source) {
    final templateKey = _string(source['key']) ??
        _string(source['templateKey']) ??
        _string(source['presupuestoType']);
    if (_isCleaningTemplateSource(source)) {
      return const <dynamic>[];
    }
    if (source['images'] is List && (source['images'] as List).isNotEmpty) {
      return source['images'];
    }
    if (source['imageSlots'] is List &&
        (source['imageSlots'] as List).isNotEmpty) {
      return source['imageSlots'];
    }
    final pageLayout = _asMap(source['pageLayout']);
    if (pageLayout?['imageSlots'] is List &&
        (pageLayout!['imageSlots'] as List).isNotEmpty) {
      return pageLayout['imageSlots'];
    }
    final variables = _asMap(source['variables']) ?? const {};
    final isGardenTemplate = templateKey == 'garden_pool_annual_maintenance' ||
        variables.containsKey('PRECIO_PISCINA_PRIVADA') ||
        variables.containsKey('DIAS_TEMPORADA_ALTA');
    if (isGardenTemplate) {
      return List.generate(
        6,
        (index) => <String, dynamic>{
          'slot': 'photo_${index + 1}',
          'label': 'Foto ${index + 1}',
          'url': '',
          'blobName': '',
          'enabled': true,
        },
      );
    }
    return const <dynamic>[];
  }

  Map<String, _TemplateVariableField> _readVariableFieldDefinitions(
    dynamic value,
  ) {
    final definitions = <String, _TemplateVariableField>{};

    void add(String rawKey, dynamic rawDefinition) {
      final key = rawKey.trim();
      if (key.isEmpty) return;
      final definition = _asMap(rawDefinition) ?? const {};
      final label = _variableLabel(key, _string(definition['label']));
      final type = (_string(definition['type']) ??
              (key.contains('PRECIO') ||
                      key.contains('IMPORTE') ||
                      key.contains('TOTAL')
                  ? 'currency'
                  : const {'ZONAS_COMUNES', 'PRODUCTOS_INCLUIDOS'}.contains(key)
                      ? 'multiline'
                      : 'text'))
          .toLowerCase();
      final calculationMap = _asMap(definition['calculation']) ??
          (definition['operation'] != null ? definition : null);
      final calculation = calculationMap == null
          ? null
          : _VariableCalculation.fromMap(calculationMap);
      final isAutomaticDate = const {'FECHA', 'DIA', 'MES', 'ANO', 'AÑO'}
          .contains(key.toUpperCase());
      // A monthly amount without a formula must be entered and saved manually.
      final isManualMonthlyTotal =
          key == 'TOTAL_MENSUAL' && calculation == null;
      definitions[key] = _TemplateVariableField(
        key: key,
        label: label,
        group: _string(definition['group']) ??
            (type == 'currency'
                ? 'pricing'
                : key.contains('DURACION') || key.contains('PREAVISO')
                    ? 'contract'
                    : 'services'),
        inputType: type,
        isRequired: definition['required'] == true,
        hint: _string(definition['hint']) ??
            _string(definition['placeholder']) ??
            _variableHint(key),
        icon: _variableIcon(key),
        keyboardType: type == 'currency' || type == 'decimal'
            ? const TextInputType.numberWithOptions(decimal: true)
            : key == 'ANO' ||
                    type == 'year' ||
                    type == 'number' ||
                    type == 'integer'
                ? TextInputType.number
                : key == 'FECHA' || type == 'date'
                    ? TextInputType.datetime
                    : TextInputType.text,
        maxLines: type.contains('textarea') || type == 'multiline' ? 3 : 1,
        isAutomatic: ((definition['isAutomatic'] == true ||
                    definition['automatic'] == true) &&
                !isManualMonthlyTotal) ||
            isAutomaticDate,
        isUsedInTemplate: definition['isUsedInTemplate'] != false,
        readOnly: definition['readOnly'] == true ||
            isAutomaticDate ||
            (calculation?.readOnly ?? false),
        calculation: calculation,
      );
    }

    if (value is Map) {
      for (final entry in value.entries) {
        add(entry.key.toString(), entry.value);
      }
    } else if (value is List) {
      for (final item in value) {
        final definition = _asMap(item);
        final key = _string(definition?['key']) ??
            _string(definition?['name']) ??
            _string(definition?['variable']) ??
            (item is String ? _string(item) : null);
        if (key != null) add(key, definition);
      }
    }
    return definitions;
  }

  Map<String, String> _readVariableFieldValues(dynamic value) {
    final values = <String, String>{};

    void add(String rawKey, dynamic rawDefinition) {
      final key = rawKey.trim();
      if (key.isEmpty) return;
      final definition = _asMap(rawDefinition);
      final rawValue = definition == null
          ? rawDefinition
          : _displayedVariableValue(definition);
      if (rawValue != null) values[key] = rawValue.toString();
    }

    if (value is Map) {
      for (final entry in value.entries) {
        add(entry.key.toString(), entry.value);
      }
    } else if (value is List) {
      for (final item in value) {
        final definition = _asMap(item);
        final key = _string(definition?['key']) ??
            _string(definition?['name']) ??
            _string(definition?['variable']) ??
            (item is String ? _string(item) : null);
        if (key != null) add(key, definition);
      }
    }
    return values;
  }

  dynamic _displayedVariableValue(Map<String, dynamic> definition) {
    return definition['value'] ??
        definition['resolvedValue'] ??
        definition['automaticValue'] ??
        definition['defaultValue'];
  }

  String _variableLabel(String key, String? backendLabel) {
    const localized = <String, String>{
      'CLIENTE': 'Nombre del cliente',
      'FECHA': 'Fecha',
      'MES': 'Mes',
      'ANO': 'Año',
      'AÑO': 'Año',
      'DIA': 'Día',
      'FRECUENCIA_MENSUAL': 'Frecuencia mensual',
      'PRECIO_VISITA': 'Precio por visita',
      'TOTAL_MENSUAL': 'Total mensual',
      'IVA_PORCENTAJE': 'IVA (%)',
      'DURACION_CONTRATO': 'Duración del contrato',
      'FRECUENCIA_LIMPIEZA_GARAJE': 'Frecuencia de limpieza del garaje',
      'PRECIO_LIMPIEZA_GARAJE': 'Precio de limpieza del garaje',
      'PRECIO_HORA': 'Precio por hora',
      'PRECIO_PISCINA_PRIVADA': 'Precio piscina privada',
      'ZONAS_COMUNES': 'Zonas comunes',
      'PRODUCTOS_INCLUIDOS': 'Productos incluidos',
      'MESES_TEMPORADA_ALTA': 'Meses de temporada alta',
      'SERVICIO_MANTENIMIENTO': 'Servicio de mantenimiento',
      'MESES_TEMPORADA_BAJA': 'Meses de temporada baja',
      'DIAS_TEMPORADA_ALTA': 'Frecuencia en temporada alta',
      'FRECUENCIA_TEMPORADA_BAJA': 'Frecuencia en temporada baja',
      'IMPORTE_MENSUAL': 'Importe mensual',
      'PREAVISO': 'Preaviso',
    };
    final candidate = backendLabel?.replaceAll('[$key]', '').trim();
    final backendIsReadable = candidate != null &&
        candidate.isNotEmpty &&
        candidate != key &&
        !candidate.contains('_') &&
        candidate != candidate.toUpperCase();
    return backendIsReadable
        ? candidate
        : localized[key] ??
            '${key[0].toUpperCase()}${key.substring(1).replaceAll('_', ' ').toLowerCase()}';
  }

  String _variableHint(String key) {
    const hints = <String, String>{
      'ZONAS_COMUNES': 'Ej. portal, escaleras y jardines',
      'PRODUCTOS_INCLUIDOS': 'Ej. productos de limpieza y tratamiento del agua',
      'MESES_TEMPORADA_ALTA': 'Ej. Junio, julio y agosto',
      'SERVICIO_MANTENIMIENTO': 'Ej. mantenimiento del jardín y la piscina',
      'MESES_TEMPORADA_BAJA': 'Ej. Octubre a mayo',
      'DIAS_TEMPORADA_ALTA': 'Ej. 4 visitas por mes',
      'FRECUENCIA_TEMPORADA_BAJA': 'Ej. una visita por semana',
      'PREAVISO': 'Ej. 30 días',
      'CLIENTE': 'Ej. Comunidad Las Alondras',
      'FECHA': 'Ej. 31/07/2026',
      'MES': 'Ej. julio',
      'ANO': 'Ej. 2026',
      'FRECUENCIA_MENSUAL': 'Ej. 4 veces al mes',
      'PRECIO_VISITA': 'Ej. 480 €',
      'TOTAL_MENSUAL': 'Ej. 1.920 €',
      'IVA_PORCENTAJE': 'Ej. 21',
      'DURACION_CONTRATO': 'Ej. un (1) año',
      'FRECUENCIA_LIMPIEZA_GARAJE': 'Ej. una vez al año',
      'PRECIO_LIMPIEZA_GARAJE': 'Ej. 650 €',
    };
    return hints[key] ??
        (key.contains('PRECIO') || key.contains('IMPORTE')
            ? 'Ej. 25,00'
            : 'Escribe la información para el documento');
  }

  IconData _variableIcon(String key) {
    if (key == 'CLIENTE') return Icons.person_outline_rounded;
    if (key == 'FECHA') return Icons.calendar_today_outlined;
    if (key == 'MES') return Icons.calendar_view_month_outlined;
    if (key == 'ANO') return Icons.event_outlined;
    if (key.contains('PRECIO') ||
        key.contains('TOTAL') ||
        key.contains('IMPORTE')) {
      return Icons.euro_rounded;
    }
    if (key.contains('FRECUENCIA')) return Icons.event_repeat_rounded;
    if (key.contains('DURACION')) return Icons.description_outlined;
    return Icons.data_object_rounded;
  }

  List<_TemplateSectionState> _sectionStates(dynamic value) {
    final rows = value is List ? value : const [];
    final states = <_TemplateSectionState>[];
    for (var i = 0; i < rows.length; i++) {
      final row = _asMap(rows[i]) ?? const {};
      states.add(_TemplateSectionState.fromMap(row, fallbackOrder: i + 1));
    }
    states.sort((a, b) => a.order.compareTo(b.order));
    _enforcePinnedSectionOrder(states);
    return states;
  }

  List<_TemplateImageState> _imageStates(dynamic value) {
    final bySlot = <String, Map<String, dynamic>>{};
    if (value is List) {
      for (final item in value) {
        final row = _asMap(item);
        final slot = _string(row?['slot']);
        if (row != null && slot != null && slot.isNotEmpty) {
          bySlot[slot] = row;
        }
      }
    }
    if (bySlot.isEmpty) return const [];
    return bySlot.values.map(_TemplateImageState.fromMap).toList();
  }

  Future<void> _save({bool silent = false}) async {
    if (_saving || !_validateServiceSelection()) return;
    setState(() => _saving = true);
    try {
      if (widget.templateOnly) {
        await _persistTemplate();
      } else {
        final creating = _documentFlow.presupuestoId == null;
        if (creating &&
            !_startedBlank &&
            _selectedDefaultKey == null &&
            (_templateId ?? '').trim().isEmpty) {
          throw Exception('Selecciona un tipo de presupuesto para continuar.');
        }
        final content =
            _payload(includeTemplateId: _selectedDefaultKey == null);
        if (creating && (_selectedClientId ?? '').isNotEmpty) {
          content['clientId'] = _selectedClientId;
        }
        final presupuestoId = creating && _selectedDefaultKey != null
            ? (await _documentFlow.createFromDefault(
                key: _selectedDefaultKey!,
                groupId: widget.groupId,
                content: content,
              ))
                .presupuestoId
            : await _documentFlow.save(
                groupId: widget.groupId,
                content: content,
              );
        if (creating) {
          _rememberCurrentDocumentVariables();
          _selectedTemplateSnapshot = jsonEncode(content);
          final refreshed =
              await widget.api.getTemplateVariables(presupuestoId);
          _applyLoadedDocumentVariables(refreshed);
        } else {
          await _saveChangedDocumentVariables(presupuestoId);
        }
        await widget.onDocumentSaved?.call();
      }
      if (!silent && mounted) {
        showSuccessSnack(
          context,
          widget.templateOnly
              ? 'Plantilla guardada.'
              : 'Presupuesto guardado como borrador.',
        );
      }
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
      rethrow;
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
      rethrow;
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _persistTemplate() async {
    final templatePayload = {
      'name': _name.text.trim().isEmpty ? 'Plantilla presupuesto' : _name.text,
      ..._payload(includeTemplateId: false),
    };
    final existing = _templateId?.trim();
    if (existing != null && existing.isNotEmpty) {
      final updated =
          await widget.api.updateTemplate(existing, templatePayload);
      final template = _asMap(updated['template']) ??
          {
            '_id': existing,
            ...templatePayload,
          };
      _upsertTemplate(template);
      return;
    }
    final created = await widget.api.createTemplate({
      'groupId': widget.groupId,
      'isDefault': false,
      ...templatePayload,
    });
    final template = _asMap(created['template']) ?? created;
    final id = _string(template['_id']) ?? _string(template['id']);
    if (id == null || id.isEmpty) {
      throw Exception('No se pudo crear la plantilla.');
    }
    _templateId = id;
    _upsertTemplate(template);
  }

  Future<void> _createDocumentFromCurrentTemplate() async {
    if (_creatingDocumentFromTemplate) return;
    setState(() => _creatingDocumentFromTemplate = true);
    try {
      final draftFlow = PresupuestoDocumentDraftFlow(api: widget.api);
      await draftFlow.save(
        groupId: widget.groupId,
        content: _payload(includeTemplateId: false),
      );
      await widget.onDocumentSaved?.call();
      if (!mounted) return;
      showSuccessSnack(context, 'Presupuesto guardado como borrador.');
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted && _creatingDocumentFromTemplate) {
        setState(() => _creatingDocumentFromTemplate = false);
      }
    }
  }

  void _upsertTemplate(Map<String, dynamic> template) {
    final id = _string(template['_id']) ?? _string(template['id']);
    if (id == null || id.isEmpty) return;
    _templates = [
      template,
      ..._templates.where((item) {
        final existingId = _string(item['_id']) ?? _string(item['id']);
        return existingId != id;
      }),
    ];
  }

  Future<void> _previewPdf() async {
    if (!_validateServiceSelection()) return;
    if (_previewing) return;
    if (_mustSelectDefaultTemplate) {
      showErrorSnack(context, 'Selecciona un tipo de presupuesto primero.');
      return;
    }
    setState(() => _previewing = true);
    try {
      final existingDocumentId = _documentFlow.presupuestoId;
      if (!widget.templateOnly && existingDocumentId != null) {
        await _save(silent: true);
        if (!mounted || !await _confirmUnresolvedVariables('previsualizar')) {
          return;
        }
      }
      final response = widget.templateOnly || existingDocumentId == null
          ? await widget.api.previewLiveTemplatePdf(
              groupId: widget.groupId,
              template: _payload(includeTemplateId: false),
            )
          : await widget.api.previewTemplatePdf(
              existingDocumentId,
            );
      final bytes = InvoiceEditorPdf.validatePdf(response);
      if (!mounted) return;
      await PresupuestoPdfPreviewDialog.show(
        context,
        bytes: bytes,
        onDownload: () => launchFileDownload(
          bytes,
          fileName: _fileName('preview'),
          mimeType: 'application/pdf',
        ),
      );
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, _friendlyPdfError(e));
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _previewing = false);
    }
  }

  Future<bool> _confirmUnresolvedVariables(String action) async {
    if (_unresolvedKeys.isEmpty) return true;
    final keys = _unresolvedKeys.map((key) => '[$key]').join(', ');
    return await showHexoraDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            title: const Text('Variables sin completar'),
            content: Text(
              'Todavía quedan variables sin valor: $keys. Si continúas, aparecerán entre corchetes en el PDF.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: const Text('Volver a editar'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(dialogContext).pop(true),
                child: Text('Continuar y $action'),
              ),
            ],
          ),
        ) ??
        false;
  }

  String _friendlyPdfError(PresupuestosApiException e) {
    switch (e.statusCode) {
      case 401:
        return 'Tu sesion ha caducado. Vuelve a iniciar sesion e intentalo de nuevo.';
      case 403:
        return 'No tienes permiso para previsualizar este presupuesto.';
      case 404:
        return 'No se encontro el presupuesto solicitado.';
      case 500:
        return 'No se pudo generar el PDF en el servidor. Intentalo de nuevo en unos minutos.';
      default:
        return e.message;
    }
  }

  Future<void> _previewDefaultTemplate(Map<String, dynamic> template) async {
    final key = _string(template['key']);
    if (key == null || key.isEmpty || _previewingDefaultKey != null) return;
    setState(() => _previewingDefaultKey = key);
    try {
      final response = await widget.api.previewDefaultTemplatePdf(
        key: key,
        groupId: widget.groupId,
      );
      final bytes = InvoiceEditorPdf.validatePdf(response);
      if (!mounted) return;
      await PresupuestoPdfPreviewDialog.show(
        context,
        bytes: bytes,
        onDownload: () => launchFileDownload(
          bytes,
          fileName: 'presupuesto-plantilla-$key-preview.pdf',
          mimeType: 'application/pdf',
        ),
      );
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _previewingDefaultKey = null);
    }
  }

  Future<void> _previewSavedTemplate(String? templateId) async {
    final id = templateId?.trim();
    if (id == null || id.isEmpty || _previewingSavedTemplateId != null) return;
    setState(() => _previewingSavedTemplateId = id);
    try {
      final response = await widget.api.previewSavedTemplatePdf(id);
      await launchFileDownload(
        response.bodyBytes,
        fileName: 'presupuesto-plantilla-$id-preview.pdf',
        mimeType: 'application/pdf',
      );
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _previewingSavedTemplateId = null);
    }
  }

  Future<void> _deleteSavedTemplate(Map<String, dynamic> template) async {
    final id = _string(template['_id']) ?? _string(template['id']);
    if (id == null || id.isEmpty || _deletingTemplateId != null) return;
    final name = _string(template['name']) ?? 'Plantilla sin nombre';
    final discardsUnsavedChanges =
        (_templateId ?? '').trim() == id && _hasTemplateEdits();
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Eliminar plantilla'),
        content: Text(
          'Se eliminará solo la plantilla "$name". '
          '${discardsUnsavedChanges ? 'También se descartarán los cambios sin guardar. ' : ''}'
          'Los presupuestos ya creados conservan su contenido y PDF.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Eliminar plantilla'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _deletingTemplateId = id);
    try {
      final response = await widget.api.deleteTemplate(id);
      setState(() {
        _templates = _templates.where((item) {
          final existingId = _string(item['_id']) ?? _string(item['id']);
          return existingId != id;
        }).toList(growable: false);

        if ((_templateId ?? '').trim() == id) {
          final next = _templates.isNotEmpty ? _templates.first : null;
          _templateId = next == null
              ? null
              : (_string(next['_id']) ?? _string(next['id']));
          _hydrate(next ?? _newTemplateSource());
        }
      });

      final detached = response['detachedPresupuestos'];
      final detachedCount = detached is num ? detached.toInt() : null;
      final message = detachedCount == null
          ? 'Plantilla eliminada.'
          : 'Plantilla eliminada. $detachedCount presupuestos conservan su contenido.';
      if (mounted) showSuccessSnack(context, message);
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _deletingTemplateId = null);
    }
  }

  Future<void> _downloadPdf() async {
    if (!_validateServiceSelection()) return;
    if (_downloading) return;
    setState(() => _downloading = true);
    try {
      final presupuestoId = _documentFlow.presupuestoId;
      final response = widget.templateOnly || presupuestoId == null
          ? await widget.api.previewLiveTemplatePdf(
              groupId: widget.groupId,
              template: _payload(includeTemplateId: false),
            )
          : await (() async {
              await _save(silent: true);
              return widget.api.downloadTemplatePdf(presupuestoId);
            })();
      await launchFileDownload(
        response.bodyBytes,
        fileName: _fileName('editable'),
        mimeType: 'application/pdf',
      );
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _downloading = false);
    }
  }

  Future<void> _uploadImage(_TemplateImageState image) async {
    final picked = await FilePicker.platform.pickFiles(
      type: FileType.image,
      withData: true,
    );
    final file = picked?.files.single;
    final bytes = file?.bytes;
    if (file == null || bytes == null) return;
    try {
      final response = widget.templateOnly
          ? await widget.api.uploadTemplateImage(
              templateId: await _ensureTemplate(),
              bytes: bytes,
              fileName: file.name,
              slot: image.slot,
              label: image.label.text,
            )
          : await widget.api.uploadPresupuestoTemplateContentImage(
              presupuestoId: await _ensureDocumentDraft(),
              bytes: bytes,
              fileName: file.name,
              slot: image.slot,
              label: image.label.text,
            );
      final uploaded = _extractImage(response, image.slot);
      if (uploaded != null) {
        setState(() => image.apply(uploaded));
      }
      await _save(silent: true);
      if (mounted) showSuccessSnack(context, 'Imagen actualizada.');
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    }
  }

  Future<void> _chooseLibraryImage(_TemplateImageState image) async {
    if (_libraryImageBusySlots.contains(image.slot)) return;
    final selected = await showPresupuestoImageLibraryPicker(
      context,
      api: widget.api,
      groupId: widget.groupId,
    );
    if (selected == null || !mounted) return;

    setState(() => _libraryImageBusySlots.add(image.slot));
    try {
      final targetId = widget.templateOnly
          ? await _ensureTemplate()
          : await _ensureDocumentDraft();
      final response = await widget.api.attachImageLibraryAsset(
        targetId: targetId,
        imageId: selected.id,
        slot: image.slot,
        label: image.label.text,
        enabled: image.enabled,
      );
      final attached = _extractImage(response, image.slot);
      if (!mounted) return;
      setState(() {
        image.apply(
          attached ??
              <String, dynamic>{
                'url': selected.readUrl,
                'label': image.label.text.trim().isEmpty
                    ? selected.name
                    : image.label.text,
                'enabled': image.enabled,
              },
        );
      });
      showSuccessSnack(context, 'Imagen añadida desde la biblioteca.');
    } on PresupuestosApiException catch (e) {
      if (mounted) showErrorSnack(context, e.message);
    } catch (e) {
      if (mounted) {
        showErrorSnack(context, e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) {
        setState(() => _libraryImageBusySlots.remove(image.slot));
      }
    }
  }

  Future<String> _ensureTemplate() async {
    final existing = _templateId?.trim();
    if (existing != null && existing.isNotEmpty) return existing;
    await _persistTemplate();
    return _templateId!;
  }

  Future<String> _ensureDocumentDraft() async {
    final existing = _documentFlow.presupuestoId;
    if (existing != null) return existing;
    await _save(silent: true);
    final created = _documentFlow.presupuestoId;
    if (created == null) {
      throw Exception('No se pudo crear el presupuesto borrador.');
    }
    return created;
  }

  Map<String, dynamic>? _extractImage(
    Map<String, dynamic> response,
    String slot,
  ) {
    final image = _asMap(response['image']) ??
        _asMap(response['attachedImage']) ??
        _asMap(response['asset']);
    if (image != null) return image;
    final target = _asMap(response['target']) ??
        _asMap(response['template']) ??
        _asMap(response['presupuesto']);
    final images = target?['images'] ?? response['images'];
    if (images is List) {
      for (final item in images) {
        final row = _asMap(item);
        if (_string(row?['slot']) == slot) return row;
      }
    }
    return null;
  }

  Map<String, dynamic> _payload({bool includeTemplateId = true}) {
    _syncSeasonVariables();
    // A section renamed to "Anexo…" / "Condiciones de pago…" is pinned too.
    _enforcePinnedSectionOrder();
    for (var i = 0; i < _sections.length; i++) {
      _sections[i].order = i + 1;
    }
    final scheduleTotal = _scheduleTotal();
    return {
      ..._sourceContent,
      if (_hasSeasons && _seasonEdited)
        'seasonConfiguration': _seasonConfiguration(),
      'name': _name.text.trim().isEmpty ? 'Presupuesto' : _name.text.trim(),
      if (includeTemplateId && (_templateId ?? '').trim().isNotEmpty)
        'templateId': _templateId!.trim(),
      'header': {
        'instagram': _instagram.text.trim(),
        'website': _website.text.trim(),
        if ((_logoUrl ?? '').trim().isNotEmpty) 'logoUrl': _logoUrl,
      },
      'watermark': _watermark.text.trim(),
      'title': _title.text.trim(),
      'subtitle': _subtitle.text.trim(),
      'intro': _intro.text,
      'variables': {
        for (final entry in _variables.entries) entry.key: entry.value.text,
      },
      'sections': _sections.map((section) => section.toJson()).toList(),
      if (scheduleTotal != null)
        'totals': <String, dynamic>{
          'total': scheduleTotal,
          'grandTotal': scheduleTotal,
          'currency': 'EUR',
        },
      'images': _images.map((image) => image.toJson()).toList(),
    };
  }

  double? _scheduleTotal() {
    var total = 0.0;
    var found = false;
    for (final section in _sections) {
      final sectionTotal = section.table?.totalAmount();
      if (sectionTotal == null) continue;
      total += sectionTotal;
      found = true;
    }
    return found ? total : null;
  }

  void _applyLoadedDocumentVariables(Map<String, dynamic> payload) {
    final previousMaintenance = <String, String>{
      for (final key in {..._seasonVariableKeys, 'SERVICIO_MANTENIMIENTO'})
        if (_variables.containsKey(key)) key: _variables[key]!.text,
    };
    final rawVariables = payload['variables'];
    final rawFields = payload['variableFields'] ??
        (payload['variables'] is List ? payload['variables'] : null);
    final definitions = _readVariableFieldDefinitions(rawVariables)
      ..addAll(_readVariableFieldDefinitions(rawFields));
    final fieldValues = _readVariableFieldValues(rawFields);
    for (final key in previousMaintenance.keys) {
      definitions.putIfAbsent(
          key, () => _readVariableFieldDefinitions([key])[key]!);
    }
    final explicitValues = rawVariables is Map
        ? <String, String>{
            for (final entry in rawVariables.entries)
              entry.key.toString(): _asMap(entry.value) == null
                  ? entry.value?.toString() ?? ''
                  : _displayedVariableValue(_asMap(entry.value)!)?.toString() ??
                      '',
          }
        : _readVariableFieldValues(rawVariables);
    final rawUnresolved = payload['unresolvedKeys'];
    _unresolvedKeys = rawUnresolved is List
        ? rawUnresolved
            .map((item) => item.toString().trim())
            .where((key) => key.isNotEmpty)
            .toList(growable: false)
        : const [];
    for (final key in _unresolvedKeys) {
      definitions.putIfAbsent(
        key,
        () => _readVariableFieldDefinitions(<String>[key])[key]!,
      );
    }

    for (final controller in _variables.values) {
      controller.dispose();
    }
    _variables.clear();
    _variableFieldDefinitions
      ..clear()
      ..addAll(definitions);
    _variableFieldsSource = rawFields ?? const <dynamic>[];
    _sourceContent = <String, dynamic>{
      ..._sourceContent,
      'variableFields': _variableFieldsSource,
    };
    for (final key in definitions.keys) {
      _variables[key] = TextEditingController(
        text: (previousMaintenance.containsKey(key)
                ? explicitValues[key]
                : null) ??
            fieldValues[key] ??
            _string(explicitValues[key]) ??
            previousMaintenance[key] ??
            '',
      );
    }
    _readSeasonFrequencies();
    _recalculateVariableFields();

    final values = <String, String>{
      for (final entry in _variables.entries) entry.key: entry.value.text,
    };
    _loadedDocumentVariables
      ..clear()
      ..addAll(values);
  }

  void _rememberCurrentDocumentVariables() {
    _loadedDocumentVariables
      ..clear()
      ..addEntries(
        _variables.entries.map(
          (entry) => MapEntry(entry.key, entry.value.text.trim()),
        ),
      );
  }

  Future<void> _saveChangedDocumentVariables(String presupuestoId) async {
    final changes = <String, dynamic>{};
    for (final entry in _variables.entries) {
      final definition = _variableFieldDefinitions[entry.key];
      final key = entry.key.toUpperCase();
      if (definition?.readOnly == true ||
          (definition?.isAutomatic == true && key != 'CLIENTE') ||
          const {'FECHA', 'DIA', 'MES', 'ANO', 'AÑO'}.contains(key)) {
        continue;
      }
      final value = entry.value.text.trim();
      if (_loadedDocumentVariables[entry.key] == value) continue;
      changes[entry.key] = value.isEmpty ? null : value;
    }
    if (changes.isEmpty) return;
    await widget.api.updateTemplateVariables(
      presupuestoId,
      variables: changes,
    );
    final refreshed = await widget.api.getTemplateVariables(presupuestoId);
    _applyLoadedDocumentVariables(refreshed);
  }

  String _fileName(String suffix) {
    final number =
        (widget.presupuestoNumber ?? _documentFlow.presupuestoId ?? 'documento')
            .replaceAll('/', '-')
            .trim();
    return 'presupuesto-$number-$suffix.pdf';
  }

  /// Index of the first pinned section, i.e. how far free sections may move.
  int get _firstPinnedSectionIndex {
    final i = _sections.indexWhere((s) => s.isPinned);
    return i < 0 ? _sections.length : i;
  }

  /// Keeps free sections in their current order, followed by pinned sections
  /// (payment conditions, then annex). Stable for everything else.
  void _enforcePinnedSectionOrder([List<_TemplateSectionState>? list]) {
    final target = list ?? _sections;
    final free = target.where((s) => !s.isPinned).toList();
    final pinned = target.where((s) => s.isPinned).toList();
    final order = {for (var i = 0; i < pinned.length; i++) pinned[i]: i};
    pinned.sort((a, b) {
      final byRank = a.pinnedRank.compareTo(b.pinnedRank);
      return byRank != 0 ? byRank : order[a]!.compareTo(order[b]!);
    });
    target
      ..clear()
      ..addAll(free)
      ..addAll(pinned);
  }

  void _moveSection(int index, int delta) {
    final target = index + delta;
    if (target < 0 || target >= _sections.length) return;
    if (_sections[index].isPinned || target >= _firstPinnedSectionIndex) {
      return;
    }
    setState(() {
      final item = _sections.removeAt(index);
      _sections.insert(target, item);
    });
  }

  String? _primaryPriceKey() {
    for (final key in const [
      'TOTAL_MENSUAL',
      'IMPORTE_MENSUAL',
      'PRECIO_VISITA',
      'PRECIO_HORA',
    ]) {
      if (_variables.containsKey(key)) return key;
    }
    return null;
  }

  List<String> _generatedFrequencyItems() => SeasonalFrequency.render({
        for (final entry in _variables.entries) entry.key: entry.value.text,
      });

  void _editFrequencyControls() {
    final index = _editorSteps().indexWhere((step) => step.title == 'Datos');
    if (index >= 0) setState(() => _activeStep = index);
  }

  String _primaryPriceValue() {
    final key = _primaryPriceKey();
    return key == null ? '' : (_variables[key]?.text.trim() ?? '');
  }

  String _variableValue(String key) => _variables[key]?.text.trim() ?? '';

  void _recalculateVariableFields({String? changedKey}) {
    for (final field in _variableFieldDefinitions.values) {
      final calculation = field.calculation;
      final target = _variables[field.key];
      if (calculation == null || target == null) continue;
      if (calculation.operation != 'multiply' || calculation.operands.isEmpty) {
        continue;
      }
      var result = 1.0;
      var valid = true;
      for (final operand in calculation.operands) {
        final value = _parseLocalizedNumber(_variables[operand]?.text ?? '');
        if (value == null) {
          valid = false;
          break;
        }
        result *= value;
      }
      final next = valid
          ? _formatCalculatedValue(
              result,
              format: calculation.format,
              currency: calculation.currency,
            )
          : '';
      if (target.text != next) target.text = next;
    }
    if (changedKey != null) _syncVariableToTables(changedKey);
  }

  void _syncVariableToTables(String key) {
    // Monthly frequencies are intentionally edited row by row. The global
    // visit price, however, is the default price for every monthly row.
    if (key != 'PRECIO_VISITA') return;
    final value = _variables[key]?.text ?? '';
    for (final section in _sections) {
      final table = section.table;
      if (table == null) continue;
      table.applyVariableValue(key, value);
    }
  }

  Future<void> _selectVariableDate(String key) async {
    final controller = _variables[key];
    if (controller == null) return;
    final parts = controller.text.trim().split('/');
    final parsed = parts.length == 3
        ? DateTime.tryParse('${parts[2]}-${parts[1]}-${parts[0]}')
        : DateTime.tryParse(controller.text.trim());
    final selected = await showDatePicker(
      context: context,
      initialDate: parsed ?? DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (selected == null || !mounted) return;
    controller.text =
        '${selected.day.toString().padLeft(2, '0')}/${selected.month.toString().padLeft(2, '0')}/${selected.year}';
    setState(() {});
  }

  String _variableDisplayLabel(_TemplateVariableField field) =>
      const ['TOTAL_MENSUAL', 'IMPORTE_MENSUAL'].contains(field.key)
          ? 'Importe mensual'
          : field.label.replaceAll('[${field.key}]', '').trim();

  Future<List<GroupClient>> _searchActiveClients(String search) {
    final override = widget.clientSearch;
    if (override != null) return override(search);
    return _clientsApi.list(
      groupId: widget.groupId,
      search: search,
      active: true,
    );
  }

  void _addSection() {
    setState(() {
      _sections.add(_TemplateSectionState.fromMap({
        'key': 'section_${_sections.length + 1}',
        'order': _sections.length + 1,
        'title': 'Nueva seccion',
        'body': '',
        'items': <String>[],
        'enabled': true,
      }));
      _enforcePinnedSectionOrder();
    });
  }

  void _removeSection(int index) {
    if (index < 0 || index >= _sections.length) return;
    setState(() {
      final section = _sections.removeAt(index);
      section.dispose();
    });
  }

  Future<void> _newTemplate() async {
    if (!await _confirmTemplateReplacement(
        nextName: 'una plantilla en blanco')) {
      return;
    }
    if (!mounted) return;
    setState(() {
      _templateId = null;
      _startedBlank = true;
      _selectedDefaultKey = null;
      _selectedDefaultTemplate = null;
      _hydrate(_newTemplateSource());
    });
  }

  Future<void> _openTemplateAiChat() async {
    if (!widget.templateOnly) return;
    final previousSnapshot = _selectedTemplateSnapshot;
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => _TemplateAiChatDialog(
        initialTemplate: _payload(includeTemplateId: false),
        send: (message, currentTemplate, history) =>
            widget.api.chatAboutTemplate(
          groupId: widget.groupId,
          message: message,
          currentTemplate: currentTemplate,
          history: history,
          locale: Localizations.localeOf(context).languageCode,
        ),
        onApply: (draft) {
          setState(() {
            _hydrate(draft);
            _selectedTemplateSnapshot = previousSnapshot;
          });
        },
      ),
    );
  }

  Map<String, dynamic> _newTemplateSource() => {
        'name': 'Nueva plantilla',
        'header': {'instagram': '', 'website': '', 'logoUrl': _logoUrl},
        'watermark': '',
        'title': 'Presupuesto para [CLIENTE]',
        'subtitle': '[MES] de [ANO]',
        'intro': '',
        'variableFields': <Map<String, dynamic>>[],
        'variables': <String, dynamic>{},
        'sections': <Map<String, dynamic>>[],
        'images': List.generate(
          6,
          (index) => {
            'slot': 'photo_${index + 1}',
            'label': 'Foto ${index + 1}',
            'url': '',
            'blobName': '',
            'enabled': true,
          },
        ),
      };

  Map<String, dynamic> _newDocumentSource() => {
        ..._newTemplateSource(),
        'name': 'Nuevo presupuesto',
        'title': 'Presupuesto para [CLIENTE]',
        'variables': <String, dynamic>{},
        'images': <Map<String, dynamic>>[],
      };

  @override
  Widget build(BuildContext context) =>
      _TemplateEditorLayout(this).build(context);

  bool _isDark(ThemeData theme) => _TemplateEditorLayout(this)._isDark(theme);

  Color _editorInsetBg(ThemeData theme) =>
      _TemplateEditorLayout(this)._editorInsetBg(theme);

  Color _editorSoftAccentBg(ThemeData theme) =>
      _TemplateEditorLayout(this)._editorSoftAccentBg(theme);

  Color _editorBorder(ThemeData theme, {double alpha = 1}) =>
      _TemplateEditorLayout(this)._editorBorder(theme, alpha: alpha);

  bool get _mustSelectDefaultTemplate =>
      !widget.templateOnly &&
      widget.createDocumentDraft &&
      _documentFlow.presupuestoId == null &&
      !_startedBlank &&
      _selectedDefaultKey == null &&
      (_templateId ?? '').trim().isEmpty;

  String? get _selectedTemplateName {
    if (_startedBlank) return 'En blanco';
    final defaultName = _string(_selectedDefaultTemplate?['name']);
    if (defaultName != null && defaultName.isNotEmpty) return defaultName;
    final saved = _templateById(_templateId);
    final savedName = _string(saved?['name']);
    return savedName == null || savedName.isEmpty ? null : savedName;
  }

  List<_EditorStep> _editorSteps() {
    final steps = <_EditorStep>[];
    final canChooseTemplate = widget.templateOnly ||
        (widget.createDocumentDraft && _documentFlow.presupuestoId == null);
    final baseChildren = <Widget>[
      if (canChooseTemplate) _buildDefaultTemplatesCard(),
      if ((widget.templateOnly || widget.createDocumentDraft) &&
          _templates.isNotEmpty)
        _buildTemplateSelectorCard(allowDelete: widget.templateOnly),
      _buildTemplateContentCard(),
    ];
    steps.add(
      _EditorStep(
        title: 'Plantilla base',
        subtitle: 'Texto y formato reutilizable del documento.',
        icon: Icons.account_tree_outlined,
        children: baseChildren,
      ),
    );
    steps.addAll([
      _EditorStep(
        title: 'Datos',
        subtitle: 'Nombre, cliente, precio y textos principales.',
        icon: Icons.edit_note_rounded,
        children: [_buildMainCopyCard()],
      ),
      _EditorStep(
        title: 'Secciones',
        subtitle: 'Bloques del PDF, servicios incluidos y condiciones.',
        icon: Icons.view_agenda_outlined,
        children: [_buildSectionsCard()],
      ),
      if (_images.isNotEmpty)
        _EditorStep(
          title: 'Imagenes',
          subtitle: 'Fotos que apareceran en el documento.',
          icon: Icons.collections_outlined,
          children: [_buildImagesCard()],
        ),
    ]);
    return steps;
  }

  Widget _buildDefaultTemplatesCard() =>
      _TemplateSelection(this)._buildDefaultTemplatesCard();

  Widget _buildTemplateSelectorCard({bool allowDelete = true}) =>
      _TemplateSelection(this)
          ._buildTemplateSelectorCard(allowDelete: allowDelete);

  Widget _buildTemplateContentCard() =>
      _TemplateVariableFields(this)._buildTemplateContentCard();

  Widget _buildMainCopyCard() =>
      _TemplateVariableFields(this)._buildMainCopyCard();

  bool _isRedundantPricingField(_TemplateVariableField field) {
    if (!_variables.containsKey('TOTAL_MENSUAL')) return false;
    if (field.key == 'IMPORTE_MENSUAL') return true;
    return !field.isUsedInTemplate &&
        const {'FRECUENCIA_MENSUAL', 'PRECIO_VISITA'}.contains(field.key);
  }

  Widget _buildSectionsCard() =>
      _TemplateSectionEditors(this)._buildSectionsCard();

  bool _isVariableFieldVisible(_TemplateVariableField field) {
    if (field.key != 'FRECUENCIA_LIMPIEZA_GARAJE' &&
        field.key != 'PRECIO_LIMPIEZA_GARAJE') {
      return true;
    }
    final relatedSections = _sections.where(
      (section) =>
          section.isGarageCleaning || section.referencesVariable(field.key),
    );
    return relatedSections.isEmpty ||
        relatedSections.any((section) => section.enabled);
  }

  Widget _buildLivePreviewCard() =>
      _TemplateDocumentPreview(this)._buildLivePreviewCard();

  String _resolvePreviewTags(String source) {
    var resolved = source;
    for (final entry in _variables.entries) {
      final value = entry.value.text.trim();
      if (value.isEmpty) continue;
      resolved = resolved.replaceAll('[${entry.key}]', value);
    }
    return resolved;
  }

  Widget _buildImagesCard() => _TemplateImageEditor(this)._buildImagesCard();

  Widget _card({
    required String title,
    required Widget child,
    String? subtitle,
    IconData? icon,
    Widget? trailing,
  }) =>
      _TemplateEditorControls(this)._card(
          title: title,
          child: child,
          subtitle: subtitle,
          icon: icon,
          trailing: trailing);

  Widget _field(
    TextEditingController controller,
    String label, {
    Key? fieldKey,
    int maxLines = 1,
    int? minLines,
    String? hint,
    bool dense = false,
    IconData? prefixIcon,
    TextInputType? keyboardType,
    TextCapitalization textCapitalization = TextCapitalization.none,
    bool markdown = false,
    bool enabled = true,
    bool readOnly = false,
    VoidCallback? onTap,
    ValueChanged<String>? onChanged,
    String? disabledMessage,
    bool showLabel = true,
  }) =>
      _TemplateEditorControls(this)._field(controller, label,
          fieldKey: fieldKey,
          maxLines: maxLines,
          minLines: minLines,
          hint: hint,
          dense: dense,
          prefixIcon: prefixIcon,
          keyboardType: keyboardType,
          textCapitalization: textCapitalization,
          markdown: markdown,
          enabled: enabled,
          readOnly: readOnly,
          onTap: onTap,
          onChanged: onChanged,
          disabledMessage: disabledMessage,
          showLabel: showLabel);

  void _wrapSelection(TextEditingController controller, String marker) {
    final text = controller.text;
    final selection = controller.selection;
    final hasSelection = selection.isValid &&
        selection.start >= 0 &&
        selection.end <= text.length;
    final start = hasSelection ? selection.start : text.length;
    final end = hasSelection ? selection.end : text.length;
    final selected = text.substring(start, end);
    final markerLength = marker.length;
    final alreadyWrapped = start >= markerLength &&
        end + markerLength <= text.length &&
        text.substring(start - markerLength, start) == marker &&
        text.substring(end, end + markerLength) == marker;

    if (alreadyWrapped) {
      final withoutClosing = text.replaceRange(end, end + markerLength, '');
      final unwrapped =
          withoutClosing.replaceRange(start - markerLength, start, '');
      controller.value = TextEditingValue(
        text: unwrapped,
        selection: TextSelection(
          baseOffset: start - markerLength,
          extentOffset: end - markerLength,
        ),
      );
    } else {
      final replacement = '$marker$selected$marker';
      controller.value = TextEditingValue(
        text: text.replaceRange(start, end, replacement),
        selection: selected.isEmpty
            ? TextSelection.collapsed(offset: start + markerLength)
            : TextSelection(
                baseOffset: start + markerLength,
                extentOffset: end + markerLength,
              ),
      );
    }
    setState(() {});
  }

  void _insertVariableToken(
    TextEditingController controller,
    String variableKey,
  ) {
    final text = controller.text;
    final selection = controller.selection;
    final hasSelection = selection.isValid &&
        selection.start >= 0 &&
        selection.end <= text.length;
    final start = hasSelection ? selection.start : text.length;
    final end = hasSelection ? selection.end : text.length;
    final token = '[$variableKey]';
    controller.value = TextEditingValue(
      text: text.replaceRange(start, end, token),
      selection: TextSelection.collapsed(offset: start + token.length),
    );
    setState(() {});
  }

  void _focusPreviewSection(String sectionKey) {
    final enabled = _sections.where((section) => section.enabled).toList();
    final index = enabled.indexWhere((section) => section.key == sectionKey);
    if (index < 0) return;
    final targetPage = 1 + (index ~/ 3);
    setState(() {
      _selectedPreviewSectionKey = sectionKey;
      _previewPage = targetPage;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_previewPageController.hasClients) return;
      _previewPageController.animateToPage(
        targetPage,
        duration: HexoraMotion.duration(context, HexoraMotion.normal),
        curve: HexoraMotion.enter,
      );
    });
  }

  void _insertLineBreak(TextEditingController controller) {
    final text = controller.text;
    final selection = controller.selection;
    final hasSelection = selection.isValid &&
        selection.start >= 0 &&
        selection.end <= text.length;
    final start = hasSelection ? selection.start : text.length;
    final end = hasSelection ? selection.end : text.length;
    controller.value = TextEditingValue(
      text: text.replaceRange(start, end, '\n'),
      selection: TextSelection.collapsed(offset: start + 1),
    );
    setState(() {});
  }

  void _duplicateSection(int index) {
    if (index < 0 || index >= _sections.length) return;
    final source = _sections[index];
    final existingKeys = _sections.map((section) => section.key).toSet();
    var newKey = '${source.key}_copy';
    var suffix = 2;
    while (existingKeys.contains(newKey)) {
      newKey = '${source.key}_copy$suffix';
      suffix++;
    }
    final title = source.title.text.trim();
    final duplicated = _TemplateSectionState.fromMap({
      ...source.toJson(),
      'key': newKey,
      'title': title.isEmpty ? 'Seccion (copia)' : '$title (copia)',
    });
    setState(() {
      _sections.insert(index + 1, duplicated);
      _enforcePinnedSectionOrder();
    });
  }

  // Keep State.setState calls on the existing lifecycle owner.
  void _updateEditorState(VoidCallback action) => setState(action);
}
