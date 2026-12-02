part of '../../presupuesto_template_editor_screen.dart';

typedef _TemplateAiSender = Future<Map<String, dynamic>> Function(
  String message,
  Map<String, dynamic> currentTemplate,
  List<Map<String, String>> history,
);

class _TemplateAiChatDialog extends StatefulWidget {
  const _TemplateAiChatDialog({
    required this.initialTemplate,
    required this.send,
    required this.onApply,
  });

  final Map<String, dynamic> initialTemplate;
  final _TemplateAiSender send;
  final ValueChanged<Map<String, dynamic>> onApply;

  @override
  State<_TemplateAiChatDialog> createState() => _TemplateAiChatDialogState();
}

class _TemplateAiChatDialogState extends State<_TemplateAiChatDialog> {
  final _message = TextEditingController();
  final _scroll = ScrollController();
  final List<Map<String, String>> _history = [];
  late Map<String, dynamic> _draft;
  bool _sending = false;
  bool _hasApplicableDraft = false;
  String? _error;

  bool get _isEs => Localizations.localeOf(context).languageCode == 'es';

  @override
  void initState() {
    super.initState();
    _draft = Map<String, dynamic>.from(widget.initialTemplate);
  }

  @override
  void dispose() {
    _message.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send([String? suggestion]) async {
    final request = (suggestion ?? _message.text).trim();
    if (request.isEmpty || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final response = await widget.send(request, _draft, _history);
      final next = _asMap(response['draftTemplate']);
      if (next == null) {
        throw Exception('La IA devolvió una plantilla no válida.');
      }
      if (!mounted) return;
      setState(() {
        _history.add({'role': 'user', 'text': request});
        _history.add({
          'role': 'assistant',
          'text': _string(response['reply']) ??
              (_isEs ? 'Revisa la propuesta.' : 'Review the proposal.'),
        });
        if (response['outOfScope'] != true) {
          _draft = Map<String, dynamic>.from(next);
          _hasApplicableDraft = true;
        }
        _message.clear();
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) {
          _scroll.animateTo(
            _scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOut,
          );
        }
      });
    } catch (error) {
      if (mounted) {
        setState(
            () => _error = error.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  List<Map<String, dynamic>> get _sections {
    final raw = _draft['sections'];
    if (raw is! List) return const [];
    return raw.whereType<Map>().map(Map<String, dynamic>.from).toList();
  }

  Widget _conversation(ColorScheme colors) {
    final suggestions = _isEs
        ? const [
            'Crea una plantilla profesional para servicios de limpieza.',
            'Añade alcance, precio, condiciones de pago y aceptación.',
            'Haz el texto más breve y profesional.',
          ]
        : const [
            'Create a professional cleaning services template.',
            'Add scope, pricing, payment terms and acceptance.',
            'Make the copy shorter and more professional.',
          ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: ListView(
            controller: _scroll,
            children: [
              if (_history.isEmpty) ...[
                Text(
                  _isEs
                      ? 'Describe el servicio y la estructura que necesitas. La IA prepara un borrador reutilizable; tú lo revisas antes de guardarlo.'
                      : 'Describe the service and structure you need. AI prepares a reusable draft for your review before saving.',
                ),
                const SizedBox(height: 12),
                for (final suggestion in suggestions)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 7),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: ActionChip(
                        avatar:
                            const Icon(Icons.auto_awesome_rounded, size: 16),
                        label: Text(suggestion),
                        onPressed: _sending ? null : () => _send(suggestion),
                      ),
                    ),
                  ),
              ],
              for (final item in _history)
                Align(
                  alignment: item['role'] == 'user'
                      ? Alignment.centerRight
                      : Alignment.centerLeft,
                  child: Container(
                    constraints: const BoxConstraints(maxWidth: 430),
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: item['role'] == 'user'
                          ? HexoraChatStyle.outgoing(context)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (item['role'] != 'user')
                            const Padding(
                                padding: EdgeInsets.only(bottom: 6),
                                child: HexoraAIAvatar()),
                          if (item['role'] == 'user')
                            const Padding(
                                padding: EdgeInsets.only(bottom: 6),
                                child: HexoraChatUserAvatar()),
                          Text(item['text'] ?? '',
                              style: Theme.of(context).textTheme.bodyMedium),
                        ]),
                  ),
                ),
              if (_sending) const HexoraChatLoading(),
            ],
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: 6),
          Text(_error!, style: TextStyle(color: colors.error)),
        ],
        const SizedBox(height: 8),
        HexoraChatComposerSurface(
            child: TextField(
          controller: _message,
          enabled: !_sending,
          minLines: 1,
          maxLines: 4,
          onSubmitted: (_) => _send(),
          decoration: InputDecoration(
            hintText: _isEs
                ? 'Ej. crea una plantilla para mantenimiento mensual…'
                : 'E.g. create a monthly maintenance template…',
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            filled: false,
            suffixIcon: IconButton(
              tooltip: _isEs ? 'Enviar mensaje' : 'Send message',
              onPressed: _sending ? null : _send,
              icon: _sending
                  ? const Padding(
                      padding: EdgeInsets.all(10),
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.send_rounded),
            ),
          ),
        )),
      ],
    );
  }

  Widget _outline(ColorScheme colors) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          _string(_draft['name']) ??
              (_isEs ? 'Plantilla sin nombre' : 'Untitled template'),
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w800,
              ),
        ),
        const SizedBox(height: 4),
        Text(
          _string(_draft['title']) ?? '',
          style: TextStyle(color: colors.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        Text(
          _isEs
              ? 'Estructura propuesta (${_sections.length} secciones)'
              : 'Proposed structure (${_sections.length} sections)',
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w800,
              ),
        ),
        const SizedBox(height: 6),
        Expanded(
          child: _sections.isEmpty
              ? Center(
                  child: Text(
                    _isEs
                        ? 'Pide a la IA que cree o mejore la plantilla.'
                        : 'Ask AI to create or improve the template.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: colors.onSurfaceVariant),
                  ),
                )
              : ListView.separated(
                  itemCount: _sections.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (_, index) {
                    final section = _sections[index];
                    final body = _string(section['body']) ?? '';
                    final items = section['items'] is List
                        ? (section['items'] as List).length
                        : 0;
                    return ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: CircleAvatar(
                        radius: 13,
                        child: Text('${index + 1}'),
                      ),
                      title: Text(_string(section['title']) ?? 'Sección'),
                      subtitle: Text(
                        body.isNotEmpty
                            ? body
                            : '$items ${_isEs ? 'elementos' : 'items'}',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Dialog(
      backgroundColor: HexoraChatStyle.canvas(context),
      insetPadding: const EdgeInsets.all(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1050, maxHeight: 780),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              HexoraChatHeader(
                leading: const HexoraAIAvatar(),
                title: _isEs
                    ? 'Diseñar plantilla con IA'
                    : 'Design template with AI',
                subtitle: _hasApplicableDraft
                    ? (_isEs
                        ? 'Plantilla reutilizable · Cambios pendientes de aplicar'
                        : 'Reusable template · Changes pending application')
                    : (_isEs
                        ? 'Diseña contenido y estructura reutilizables'
                        : 'Design reusable content and structure'),
                actions: [
                  IconButton(
                    tooltip: _isEs ? 'Cerrar asistente' : 'Close assistant',
                    onPressed: _sending ? null : () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Expanded(
                child: DocumentAiWorkspace(
                  chat: _conversation(colors),
                  draft: _outline(colors),
                  lineCount: _sections.length,
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 8,
                runSpacing: 8,
                children: [
                  TextButton(
                    onPressed: _sending ? null : () => Navigator.pop(context),
                    child: Text(_isEs ? 'Cancelar' : 'Cancel'),
                  ),
                  FilledButton.icon(
                    onPressed: _sending || !_hasApplicableDraft
                        ? null
                        : () {
                            widget.onApply(_draft);
                            Navigator.pop(context);
                          },
                    icon: const Icon(Icons.check_rounded),
                    label: Text(
                      _isEs ? 'Aplicar al editor' : 'Apply to editor',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
