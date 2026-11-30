import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';

typedef DocumentLinesAiSender = Future<Map<String, dynamic>> Function(
  String message,
  List<Map<String, dynamic>> currentLines,
  List<Map<String, String>> history,
);

class DocumentLinesAiChatDialog extends StatefulWidget {
  const DocumentLinesAiChatDialog({
    super.key,
    required this.documentName,
    required this.initialLines,
    required this.send,
    required this.onApply,
    this.issued = false,
    this.showTax = false,
  });

  final String documentName;
  final List<Map<String, dynamic>> initialLines;
  final DocumentLinesAiSender send;
  final ValueChanged<List<Map<String, dynamic>>> onApply;
  final bool issued;
  final bool showTax;

  @override
  State<DocumentLinesAiChatDialog> createState() =>
      _DocumentLinesAiChatDialogState();
}

class _DocumentLinesAiChatDialogState extends State<DocumentLinesAiChatDialog> {
  final _message = TextEditingController();
  final _scroll = ScrollController();
  final List<Map<String, String>> _messages = [];
  late List<Map<String, dynamic>> _lines;
  bool _sending = false;
  bool _hasApplicableDraft = false;
  String? _error;

  bool get _isEs => Localizations.localeOf(context).languageCode == 'es';

  String _friendlyError(Object error) {
    final raw = error.toString().replaceFirst('Exception: ', '').trim();
    final lower = raw.toLowerCase();
    if (lower.contains('failed to fetch') ||
        lower.contains('clientexception') ||
        lower.contains('socketexception') ||
        lower.contains('connection') ||
        lower.contains('network')) {
      return _isEs
          ? 'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
          : 'Could not connect to the server. Check your connection and try again.';
    }
    if (lower.contains('unauthorized') || lower.contains('not authenticated')) {
      return _isEs
          ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
          : 'Your session has expired. Please sign in again.';
    }
    if (raw.isEmpty || lower.contains('internal server error')) {
      return _isEs
          ? 'No se pudo preparar la revisión. Inténtalo de nuevo.'
          : 'The revision could not be prepared. Please try again.';
    }
    if (lower.contains('invalid ai response') ||
        lower.contains('format exception')) {
      return _isEs
          ? 'No se pudo interpretar la respuesta de la IA. Inténtalo de nuevo.'
          : 'The AI response could not be read. Please try again.';
    }
    return raw;
  }

  @override
  void initState() {
    super.initState();
    _lines = widget.initialLines
        .map((line) => Map<String, dynamic>.from(line))
        .toList(growable: false);
  }

  @override
  void dispose() {
    _message.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _message.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final response = await widget.send(text, _lines, _messages);
      if (!mounted) return;
      final rawLines = response['draftLines'];
      if (rawLines is! List) throw Exception('Invalid AI response');
      final next = rawLines
          .whereType<Map>()
          .map((line) => Map<String, dynamic>.from(line))
          .toList(growable: false);
      setState(() {
        _messages.add({'role': 'user', 'text': text});
        _messages.add({
          'role': 'assistant',
          'text': (response['reply'] ?? '').toString(),
        });
        if (response['outOfScope'] != true) {
          _lines = next;
          _hasApplicableDraft = true;
        } else {
          _hasApplicableDraft = false;
        }
        _message.clear();
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) {
          _scroll.animateTo(
            _scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
          );
        }
      });
    } catch (error) {
      if (mounted) {
        setState(() => _error = _friendlyError(error));
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  String _lineSummary(Map<String, dynamic> line) {
    final quantity = line['quantity'] ?? line['qty'] ?? 1;
    final price = line['unitPrice'] ?? 0;
    final tax = widget.showTax ? ' · IVA ${line['taxRate'] ?? 21}%' : '';
    return '$quantity × $price$tax';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final title = _isEs
        ? 'Editar ${widget.documentName} con IA'
        : 'Edit ${widget.documentName} with AI';
    return Dialog(
      insetPadding: const EdgeInsets.all(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 900, maxHeight: 760),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.auto_awesome_rounded, color: cs.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(title,
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                            )),
                  ),
                  IconButton(
                    onPressed: _sending ? null : () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              Text(
                widget.issued
                    ? (_isEs
                        ? 'La IA propondrá cambios sobre las líneas actuales. Al guardar el documento se pedirá el motivo y se registrará una nueva versión.'
                        : 'AI will revise the current lines. Saving the document will require a reason and record a new version.')
                    : (_isEs
                        ? 'Describe los cambios y revisa todas las líneas antes de aplicarlas.'
                        : 'Describe the changes and review every line before applying them.'),
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 12),
              Expanded(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: ListView(
                        controller: _scroll,
                        children: [
                          if (_messages.isEmpty)
                            Text(_isEs
                                ? 'Ejemplo: cambia 112 horas a 110 y añade una línea de transporte por 60 €.'
                                : 'Example: change 112 hours to 110 and add a transport line for €60.'),
                          for (final message in _messages)
                            Align(
                              alignment: message['role'] == 'user'
                                  ? Alignment.centerRight
                                  : Alignment.centerLeft,
                              child: Container(
                                margin: const EdgeInsets.only(top: 8),
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: message['role'] == 'user'
                                      ? cs.primaryContainer
                                      : cs.surfaceContainerHighest,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(message['text'] ?? ''),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const VerticalDivider(width: 24),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            _isEs
                                ? 'Líneas propuestas (${_lines.length})'
                                : 'Proposed lines (${_lines.length})',
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 8),
                          Expanded(
                            child: ListView.separated(
                              itemCount: _lines.length,
                              separatorBuilder: (_, __) => const Divider(),
                              itemBuilder: (_, index) {
                                final line = _lines[index];
                                return ListTile(
                                  dense: true,
                                  contentPadding: EdgeInsets.zero,
                                  leading: CircleAvatar(
                                    radius: 13,
                                    child: Text('${index + 1}'),
                                  ),
                                  title: Text(
                                    (line['description'] ?? '').toString(),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  subtitle: Text(_lineSummary(line)),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: cs.error)),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _message,
                      enabled: !_sending,
                      minLines: 1,
                      maxLines: 3,
                      onSubmitted: (_) => _send(),
                      decoration: InputDecoration(
                        hintText: _isEs
                            ? 'Escribe los cambios que necesitas…'
                            : 'Describe the changes you need…',
                        border: const OutlineInputBorder(),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    onPressed: _sending ? null : _send,
                    icon: _sending
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.send_rounded),
                  ),
                  const SizedBox(width: 12),
                  HexoraButton(
                    onPressed:
                        _sending || !_hasApplicableDraft || _lines.isEmpty
                            ? null
                            : () {
                                widget.onApply(_lines);
                                Navigator.pop(context);
                              },
                    icon: Icons.playlist_add_check_rounded,
                    label: _isEs ? 'Aplicar al editor' : 'Apply to editor',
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
