import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'package:hexora/presentation/shared/widgets/documents/pdf_inline_preview.dart';

class DocumentAiAttachment {
  const DocumentAiAttachment(this.name, this.bytes);
  final String name;
  final Uint8List bytes;
}

typedef DocumentLinesAiSender = Future<Map<String, dynamic>> Function(
  String message,
  List<Map<String, dynamic>> currentLines,
  List<Map<String, String>> history,
  DocumentAiAttachment? attachment,
);

typedef DocumentLinesAiPreview = Future<Uint8List> Function(
  List<Map<String, dynamic>> proposedLines,
);

class DocumentLinesAiChatDialog extends StatefulWidget {
  const DocumentLinesAiChatDialog({
    super.key,
    required this.documentName,
    required this.initialLines,
    required this.send,
    required this.onApply,
    this.preview,
    this.issued = false,
    this.showTax = false,
  });

  final String documentName;
  final List<Map<String, dynamic>> initialLines;
  final DocumentLinesAiSender send;
  final ValueChanged<List<Map<String, dynamic>>> onApply;
  final DocumentLinesAiPreview? preview;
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
  DocumentAiAttachment? _attachment;
  bool _previewing = false;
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
        .toList();
  }

  @override
  void dispose() {
    _message.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _message.text.trim();
    if ((text.isEmpty && _attachment == null) || _sending) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final response = await widget.send(text, _lines, _messages, _attachment);
      if (!mounted) return;
      final rawLines = response['draftLines'];
      if (rawLines is! List) throw Exception('Invalid AI response');
      final next = rawLines
          .whereType<Map>()
          .map((line) => Map<String, dynamic>.from(line))
          .toList();
      setState(() {
        _messages.add({'role': 'user', 'text': text.isNotEmpty
            ? text : (_attachment?.name ?? '')});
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
        _attachment = null;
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
    final discount = widget.showTax && _amount(line['discountRate']) > 0
        ? ' · −${line['discountRate']}%' : '';
    final tax = widget.showTax ? ' · IVA ${line['taxRate'] ?? 21}%' : '';
    final total = _lineTotal(line).toStringAsFixed(2);
    return '$quantity × $price$discount$tax · $total €';
  }

  double _amount(dynamic value) =>
      double.tryParse((value ?? '').toString().replaceAll(',', '.')) ?? 0;

  double _lineTotal(Map<String, dynamic> line) {
    final base = _amount(line['quantity'] ?? line['qty'] ?? 1) *
        _amount(line['unitPrice']);
    final discounted = base * (1 - (widget.showTax
        ? _amount(line['discountRate']) / 100 : 0));
    return discounted * (1 + (widget.showTax
        ? _amount(line['taxRate']) / 100 : 0));
  }

  bool get _proposalComplete => _lines.isNotEmpty && _lines.every((line) =>
      (line['description'] ?? '').toString().trim().isNotEmpty &&
      _amount(line['quantity'] ?? line['qty']) > 0 &&
      _amount(line['unitPrice']) >= 0 &&
      line['unitPrice'] != null && line['needsPrice'] != true &&
      (!widget.showTax ||
          (_amount(line['taxRate']) >= 0 && _amount(line['taxRate']) <= 100 &&
           _amount(line['discountRate']) >= 0 &&
           _amount(line['discountRate']) <= 100)));

  Future<void> _pickAttachment() async {
    final selected = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: const ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
      withData: true,
    );
    if (!mounted || selected == null || selected.files.isEmpty) return;
    final file = selected.files.first;
    if (file.bytes == null || file.bytes!.isEmpty ||
        file.bytes!.length > 5 * 1024 * 1024) {
      setState(() => _error = _isEs
          ? 'El archivo debe ser PDF o imagen y ocupar menos de 5 MB.'
          : 'Choose a PDF or image smaller than 5 MB.');
      return;
    }
    setState(() {
      _attachment = DocumentAiAttachment(file.name, file.bytes!);
      _error = null;
    });
  }

  Future<void> _editLine(int index) async {
    final line = _lines[index];
    final description = TextEditingController(text: (line['description'] ?? '').toString());
    final quantity = TextEditingController(text: (line['quantity'] ?? line['qty'] ?? 1).toString());
    final price = TextEditingController(text: line['needsPrice'] == true
        ? '' : (line['unitPrice'] ?? '').toString());
    final unit = TextEditingController(text: (line['unitLabel'] ?? line['unit'] ?? '').toString());
    final discount = TextEditingController(text: (line['discountRate'] ?? 0).toString());
    final tax = TextEditingController(text: (line['taxRate'] ?? 21).toString());
    final formKey = GlobalKey<FormState>();
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isEs ? 'Editar línea propuesta' : 'Edit proposed line'),
        content: SizedBox(
          width: 460,
          child: Form(
            key: formKey,
            child: SingleChildScrollView(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                TextFormField(controller: description, maxLines: 2,
                  decoration: InputDecoration(labelText: _isEs ? 'Concepto' : 'Description'),
                  validator: (value) => (value ?? '').trim().isEmpty
                      ? (_isEs ? 'Indica el concepto.' : 'Enter a description.') : null),
                TextFormField(controller: quantity,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(labelText: _isEs ? 'Cantidad' : 'Quantity'),
                  validator: (value) => _amount(value) > 0 ? null
                      : (_isEs ? 'Indica una cantidad válida.' : 'Enter a valid quantity.')),
                TextFormField(controller: unit,
                  decoration: InputDecoration(labelText: _isEs ? 'Unidad' : 'Unit')),
                TextFormField(controller: price,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: InputDecoration(labelText: _isEs ? 'Precio unitario' : 'Unit price'),
                  validator: (value) => (value ?? '').trim().isNotEmpty &&
                      double.tryParse(value!.replaceAll(',', '.')) != null &&
                      _amount(value) >= 0 ? null
                      : (_isEs ? 'Indica el precio.' : 'Enter a price.')),
                if (widget.showTax) ...[
                  TextFormField(controller: discount,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(labelText: _isEs ? 'Descuento %' : 'Discount %'),
                    validator: (value) => _amount(value) >= 0 && _amount(value) <= 100
                        ? null : (_isEs ? 'Usa 0–100 %.' : 'Use 0–100%.')),
                  TextFormField(controller: tax,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'IVA %'),
                    validator: (value) => _amount(value) >= 0 && _amount(value) <= 100
                        ? null : (_isEs ? 'Usa 0–100 %.' : 'Use 0–100%.')),
                ],
              ]),
            ),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext),
              child: Text(_isEs ? 'Cancelar' : 'Cancel')),
          FilledButton(onPressed: () {
            if (!formKey.currentState!.validate()) return;
            Navigator.pop(dialogContext, {
              ...line,
              'description': description.text.trim(),
              'quantity': _amount(quantity.text),
              'qty': _amount(quantity.text),
              'unit': widget.showTax
                  ? (unit.text.trim().isEmpty ? 'unit' : unit.text.trim())
                  : ((line['unitLabel'] ?? line['unit'] ?? '').toString().trim() == unit.text.trim()
                      ? (line['unit'] ?? 'unit').toString()
                      : (const {'unit', 'hour', 'day', 'service', 'item'}
                              .contains(unit.text.trim().toLowerCase())
                          ? unit.text.trim().toLowerCase()
                          : 'other')),
              'unitLabel': unit.text.trim(),
              'unitPrice': _amount(price.text),
              'needsPrice': false,
              if (widget.showTax) 'discountRate': _amount(discount.text),
              if (widget.showTax) 'taxRate': _amount(tax.text),
            });
          }, child: Text(_isEs ? 'Aplicar' : 'Apply')),
        ],
      ),
    );
    description.dispose(); quantity.dispose(); price.dispose();
    unit.dispose(); discount.dispose(); tax.dispose();
    if (!mounted || result == null) return;
    setState(() {
      _lines[index] = result;
      _hasApplicableDraft = true;
    });
  }

  Future<void> _previewProposal() async {
    final preview = widget.preview;
    if (preview == null || !_proposalComplete || _previewing) return;
    setState(() { _previewing = true; _error = null; });
    try {
      final bytes = await preview(_lines);
      if (!mounted) return;
      await showDialog<void>(context: context,
        builder: (dialogContext) => Dialog(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 850, maxHeight: 780),
            child: Column(children: [
              ListTile(
                title: Text(_isEs ? 'PDF de la propuesta · sin guardar'
                    : 'Proposal PDF · unsaved'),
                trailing: IconButton(icon: const Icon(Icons.close),
                    onPressed: () => Navigator.pop(dialogContext)),
              ),
              Expanded(child: LayoutBuilder(builder: (_, size) =>
                  PdfInlinePreview(bytes: bytes, height: size.maxHeight))),
            ]),
          ),
        ));
    } catch (error) {
      if (mounted) setState(() => _error = _friendlyError(error));
    } finally {
      if (mounted) setState(() => _previewing = false);
    }
  }

  Widget _chatPanel(ColorScheme cs) => ListView(
    controller: _scroll,
    children: [
      if (_messages.isEmpty)
        Text(_isEs
            ? 'Ejemplo: añade 12 horas de mantenimiento a 35 € por hora.'
            : 'Example: add 12 hours of maintenance at €35 per hour.'),
      for (final message in _messages)
        Align(
          alignment: message['role'] == 'user'
              ? Alignment.centerRight : Alignment.centerLeft,
          child: Container(
            margin: const EdgeInsets.only(top: 8),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: message['role'] == 'user'
                  ? cs.primaryContainer : cs.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(message['text'] ?? ''),
          ),
        ),
    ],
  );

  Widget _proposalPanel(ColorScheme cs) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        _isEs ? 'Líneas propuestas (${_lines.length})'
            : 'Proposed lines (${_lines.length})',
        style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w800),
      ),
      const SizedBox(height: 4),
      Text(_isEs ? 'Toca una línea para revisarla o editarla.'
          : 'Tap a line to review or edit it.',
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: cs.onSurfaceVariant)),
      const SizedBox(height: 8),
      Expanded(
        child: ListView.separated(
          itemCount: _lines.length,
          separatorBuilder: (_, __) => const Divider(height: 1),
          itemBuilder: (_, index) {
            final line = _lines[index];
            return ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(radius: 13, child: Text('${index + 1}')),
              title: Text((line['description'] ?? '').toString(),
                  maxLines: 2, overflow: TextOverflow.ellipsis),
              subtitle: Text(line['needsPrice'] == true
                  ? (_isEs ? 'Falta el precio · toca para editar'
                      : 'Price needed · tap to edit')
                  : _lineSummary(line),
                  style: line['needsPrice'] == true
                      ? TextStyle(color: cs.error) : null),
              trailing: const Icon(Icons.edit_outlined, size: 18),
              onTap: _sending ? null : () => _editLine(index),
            );
          },
        ),
      ),
      const Divider(height: 12),
      Text('${_isEs ? 'Total propuesto' : 'Proposed total'}: '
          '${_lines.fold<double>(0, (sum, line) => sum + _lineTotal(line)).toStringAsFixed(2)} €',
          textAlign: TextAlign.end,
          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w700)),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final title = _isEs
        ? '${widget.issued ? 'Editar' : 'Crear'} ${widget.documentName} con IA'
        : '${widget.issued ? 'Edit' : 'Create'} ${widget.documentName} with AI';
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
                child: LayoutBuilder(builder: (_, size) {
                  if (size.maxWidth >= 680) {
                    return Row(children: [
                      Expanded(child: _chatPanel(cs)),
                      const VerticalDivider(width: 24),
                      Expanded(child: _proposalPanel(cs)),
                    ]);
                  }
                  return Column(children: [
                    Expanded(child: _chatPanel(cs)),
                    const Divider(height: 16),
                    Expanded(child: _proposalPanel(cs)),
                  ]);
                }),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: cs.error)),
              ],
              const SizedBox(height: 12),
              if (_attachment != null) Align(
                alignment: Alignment.centerLeft,
                child: InputChip(
                  label: Text(_attachment!.name,
                      overflow: TextOverflow.ellipsis),
                  onDeleted: _sending ? null : () => setState(() => _attachment = null),
                ),
              ),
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
                  IconButton(
                    tooltip: _isEs ? 'Adjuntar PDF o imagen' : 'Attach PDF or image',
                    onPressed: _sending ? null : _pickAttachment,
                    icon: const Icon(Icons.attach_file_rounded),
                  ),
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
                ],
              ),
              const SizedBox(height: 8),
              Wrap(alignment: WrapAlignment.end, spacing: 8, runSpacing: 8,
                children: [
                  if (widget.preview != null) OutlinedButton.icon(
                    onPressed: _sending || !_hasApplicableDraft ||
                            !_proposalComplete || _previewing
                        ? null : _previewProposal,
                    icon: _previewing
                        ? const SizedBox(width: 16, height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.picture_as_pdf_outlined),
                    label: Text(_isEs ? 'Vista previa PDF' : 'PDF preview'),
                  ),
                  HexoraButton(
                    onPressed: _sending || !_hasApplicableDraft || !_proposalComplete
                        ? null : () {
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
