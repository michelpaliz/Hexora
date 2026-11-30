import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/invoice/invoice_concept_utils.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/sections/invoice_editor_controller.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_editor_app_bar.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_dates_step.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/form/invoice_content_section.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_editor_components.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_client_step.dart';
import 'package:hexora/presentation/shared/widgets/documents/document_wizard_navigation.dart';
import 'package:hexora/presentation/shared/widgets/documents/hexora_pdf_viewer.dart';
import 'package:hexora/presentation/shared/widgets/documents/pdf_print_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/review/invoice_review_layout.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/review/invoice_review_summary.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/presentation/shared/widgets/motion/hexora_step_transition.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_scope.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/pdf_preview_launcher.dart'
    as pdf_launcher;
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';

part 'invoice_editor_view.dart';
part 'view_sections/invoice_editor_header_section.dart';
part 'view_sections/draft_banner.dart';
part 'view_sections/header_compact_summary.dart';
part 'view_sections/pending_drafts_list.dart';
part 'view_sections/step_widgets.dart';

class InvoiceEditorScreen extends StatefulWidget {
  final Group group;
  final List<GroupClient> clients;
  final String? initialClientId;
  final Invoice? initialInvoice;
  final bool embedded;
  final ValueChanged<bool>? onClose;
  final VoidCallback? onDataChanged;
  final ValueChanged<bool>? onUnsavedStateChanged;
  final ValueChanged<Invoice>? onSavedInvoiceChanged;

  const InvoiceEditorScreen({
    super.key,
    required this.group,
    required this.clients,
    this.initialClientId,
    this.initialInvoice,
    this.embedded = false,
    this.onClose,
    this.onDataChanged,
    this.onUnsavedStateChanged,
    this.onSavedInvoiceChanged,
  });

  @override
  State<InvoiceEditorScreen> createState() => _InvoiceEditorScreenState();
}

class _InvoiceEditorScreenState extends State<InvoiceEditorScreen>
    with SingleTickerProviderStateMixin {
  late final InvoiceEditorController _c;
  bool _changed = false;
  String? _lastSavedInvoiceId;
  String? _lastSavedInvoiceStatus;
  String? _lastReportedSavedInvoiceId;
  bool _lastReportedUnsaved = false;
  int _lastDataRevision = 0;
  late final TabController _tabController;
  String _lineInputMode = 'manual';
  bool _lineMethodsExpanded = false;
  bool _wizardRailCollapsed = false;

  @override
  void initState() {
    super.initState();
    _c = InvoiceEditorController(
      group: widget.group,
      clients: widget.clients,
      initialClientId: widget.initialClientId,
      initialInvoice: widget.initialInvoice,
    );
    _c.addListener(_handleControllerChange);
    _lineMethodsExpanded = _c.currentStepIndex == 2;
    _tabController = TabController(
      length: 4,
      vsync: this,
      initialIndex: _c.currentStepIndex.clamp(0, 3),
    );
    _tabController.addListener(_handleTabChange);
    final initialInvoice = widget.initialInvoice;
    if (initialInvoice != null && widget.onSavedInvoiceChanged != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) widget.onSavedInvoiceChanged?.call(initialInvoice);
      });
    }
  }

  @override
  void dispose() {
    _tabController.removeListener(_handleTabChange);
    _tabController.dispose();
    _c.removeListener(_handleControllerChange);
    _c.dispose();
    super.dispose();
  }

  void _handleControllerChange() {
    final saved = _c.savedInvoice;
    if (!_changed && saved != null) {
      _changed = true;
    }
    if (saved != null && saved.id != _lastReportedSavedInvoiceId) {
      _lastReportedSavedInvoiceId = saved.id;
      widget.onSavedInvoiceChanged?.call(saved);
    }
    if (saved != null && widget.onDataChanged != null) {
      if (saved.id != _lastSavedInvoiceId ||
          saved.status != _lastSavedInvoiceStatus ||
          _lastDataRevision != _c.dataRevision) {
        _lastSavedInvoiceId = saved.id;
        _lastSavedInvoiceStatus = saved.status;
        _lastDataRevision = _c.dataRevision;
        widget.onDataChanged!();
      }
    }
    if (_lastReportedUnsaved != _c.draftDirty) {
      _lastReportedUnsaved = _c.draftDirty;
      WorkspaceTabScope.maybeOf(context)?.setDirty(
        dirty: _c.draftDirty,
        onSave: _c.draftDirty ? _saveWorkspaceDraft : null,
      );
      widget.onUnsavedStateChanged?.call(_c.draftDirty);
    }
  }

  Future<bool> _saveWorkspaceDraft() async {
    if (!mounted || _c.saving) return false;
    await _c.handleSaveDraft(context, confirmIfEditing: false);
    return mounted && !_c.draftDirty;
  }

  void _closeNow() {
    if (widget.onClose != null) {
      widget.onClose!(_changed);
      return;
    }
    Navigator.of(context).pop(_changed);
  }

  Future<void> _requestClose() async {
    if (!_c.draftDirty || _c.saving) {
      _closeNow();
      return;
    }
    final l = AppLocalizations.of(context)!;
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final result = await showHexoraDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isEs ? 'Tienes cambios sin guardar' : 'Unsaved changes'),
        content: Text(
          isEs
              ? 'Puedes quedarte, salir sin guardar o guardar el borrador antes de salir.'
              : 'You can stay, leave without saving, or save the draft before leaving.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop('stay'),
            child: Text(isEs ? 'Quedarme' : 'Stay'),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop('leave'),
            child: Text(isEs ? 'Salir sin guardar' : 'Leave without saving'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop('save'),
            child: Text(isEs ? 'Guardar y salir' : 'Save & leave'),
          ),
        ],
      ),
    );
    if (!mounted || result == null || result == 'stay') return;
    if (result == 'save') {
      await _c.handleSaveDraft(context, confirmIfEditing: false);
      if (!mounted || _c.draftDirty) return;
    }
    _closeNow();
  }

  Future<void> _openInvoiceLanguageDialog() async {
    if (_c.editingIssued) return;
    try {
      await _c.prepareInvoiceLanguageOptions(context);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(error.toString().replaceFirst('Exception: ', '')),
      ));
      return;
    }
    if (!mounted) return;
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    var selected = _c.usesBusinessDefaultLanguage
        ? 'default'
        : (_c.documentLanguage ?? 'default');
    final result = await showHexoraDialog<String>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(isEs ? 'Idioma de la factura' : 'Invoice language'),
          content: SizedBox(
            width: 430,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                RadioListTile<String>(
                  value: 'default',
                  groupValue: selected,
                  title: Text(isEs
                      ? 'Predeterminado de la empresa'
                      : 'Business default'),
                  subtitle: Text(
                    _c.businessDefaultInvoiceLanguage == 'en'
                        ? 'English'
                        : 'Español',
                  ),
                  onChanged: (value) => setDialogState(() => selected = value!),
                ),
                RadioListTile<String>(
                  value: 'es',
                  groupValue: selected,
                  title: const Text('Español'),
                  onChanged: (value) => setDialogState(() => selected = value!),
                ),
                RadioListTile<String>(
                  value: 'en',
                  groupValue: selected,
                  title: const Text('English'),
                  onChanged: (value) => setDialogState(() => selected = value!),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    isEs
                        ? 'Este cambio solo afecta a esta factura.'
                        : 'This change only affects this invoice.',
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(selected),
              child: Text(isEs ? 'Aplicar' : 'Apply'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || result == null) return;
    try {
      await _c.changeDocumentLanguage(context, result);
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(error.toString().replaceFirst('Exception: ', '')),
      ));
    }
  }

  void _handleTabChange() {
    _c.setCurrentStepIndex(_tabController.index);
    final shouldExpandLineMethods = _tabController.index == 2;
    if (_lineMethodsExpanded != shouldExpandLineMethods && mounted) {
      setState(() => _lineMethodsExpanded = shouldExpandLineMethods);
    }
    if (kIsWeb && _tabController.index != 3) {
      _c.releasePreviewSurface();
    }
    if (_tabController.index == 3 &&
        _c.canPreviewDraft &&
        !_c.previewedPdf &&
        mounted) {
      _c.previewPdf(context);
    }
  }

  void _goToStep(int index) {
    final next = index.clamp(0, 3);
    // Line-entry methods belong to the lines step and are visible only while
    // that parent step is active. Preserve the selected method, but collapse
    // the nested navigation when moving to another step.
    if (_lineMethodsExpanded != (next == 2)) {
      setState(() => _lineMethodsExpanded = next == 2);
    }
    _c.setCurrentStepIndex(next);
    _tabController.animateTo(
      next,
      duration: HexoraMotion.duration(context, HexoraMotion.navigation),
      curve: HexoraMotion.enter,
    );
  }

  void _selectLineInputMode(String mode) {
    if (!const {'manual', 'photo', 'json'}.contains(mode)) return;
    setState(() {
      _lineInputMode = mode;
      _lineMethodsExpanded = true;
    });
    if (_tabController.index != 2) _goToStep(2);
  }

  void _toggleLineMethods() {
    setState(() => _lineMethodsExpanded = !_lineMethodsExpanded);
  }

  void _toggleWizardRail() {
    setState(() => _wizardRailCollapsed = !_wizardRailCollapsed);
  }

  @override
  Widget build(BuildContext context) {
    return _InvoiceEditorView(state: this);
  }
}
