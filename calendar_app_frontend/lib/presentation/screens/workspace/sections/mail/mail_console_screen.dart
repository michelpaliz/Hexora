import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/mail/mail_attachment.dart';
import 'package:hexora/models/mail/mail_folder.dart';
import 'package:hexora/models/mail/mail_message.dart';
import 'package:hexora/models/mail/mail_thread.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/services/auth/auth_service.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:hexora/services/errors/error_classes/error_classes.dart';
import 'package:hexora/services/mail/domain/mail_domain.dart';
import 'package:hexora/services/mail/models/mail_requests.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/mail/console/hexora_email_template.dart';
import 'package:hexora/presentation/screens/workspace/sections/mail/widgets/mail_html_content.dart';
import 'package:hexora/presentation/screens/workspace/sections/mail/mail_compose_screen.dart';
import 'package:hexora/presentation/shared/widgets/collapsible_sidebar.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

part 'console/mail_console_conversation_pane.dart';
part 'console/mail_console_mobile_conversation.dart';
part 'console/mail_console_empty_card.dart';
part 'console/mail_console_thread_row.dart';
part 'console/mail_console_mobile_thread_row.dart';
part 'console/mail_console_thread_toolbar.dart';
part 'console/mail_console_utils.dart';
part 'console/mail_console_view.dart';
part 'console/mail_console_footer_manager.dart';
part 'console/mail_console_templates_manager.dart';
part 'console/mail_account_setup.dart';

VoidCallback _asyncCallback(Future<void> Function() action) {
  return () {
    unawaited(action());
  };
}

ValueChanged<T> _asyncValueChanged<T>(Future<void> Function(T value) action) {
  return (value) {
    unawaited(action(value));
  };
}

class MailConsoleScreen extends StatefulWidget {
  const MailConsoleScreen({
    super.key,
    this.group,
    this.initialFolder = MailFolder.inbox,
    this.initialThreadKey,
    this.embedded = false,
  });

  final Group? group;
  final MailFolder initialFolder;
  final String? initialThreadKey;
  final bool embedded;

  static MailConsoleScreen fromRoute(BuildContext context) {
    final name = ModalRoute.of(context)?.settings.name;
    final uri = name == null ? null : Uri.tryParse(name);
    final folderParam = uri?.queryParameters['folder'];
    final threadKey = uri?.queryParameters['thread'];
    final folder = MailFolderWire.fromWire(folderParam) ?? MailFolder.inbox;
    return MailConsoleScreen(
      initialFolder: folder,
      initialThreadKey: threadKey,
    );
  }

  @override
  State<MailConsoleScreen> createState() => _MailConsoleScreenState();
}

class _MailConsoleScreenState extends State<MailConsoleScreen> {
  late MailFolder _folder;
  String? _selectedThreadKey;
  String? _lastRoute;
  final ScrollController _threadScroll = ScrollController();
  final FocusNode _threadListFocus = FocusNode();
  FocusNode? _replyFocusNode;
  TextEditingController? _replySubjectController;
  final TextEditingController _replyCtrl = TextEditingController();
  MailMessage? _replyTarget;
  String? _replyDraftMessageId;
  TextEditingController? _threadSearchCtrl;

  FocusNode get _replyFocus => _replyFocusNode ??= FocusNode();
  TextEditingController get _replySubjectCtrl =>
      _replySubjectController ??= TextEditingController();

  bool _leftCollapsed = false;
  int _desktopListFilter = 0;
  bool _showCompose = false;
  bool _showFooterManager = false;
  bool _showTemplateManager = false;
  bool _mailAccountLoading = true;
  bool _mailAccountConfigured = false;
  bool _showMailAccountSetup = false;
  String? _mailAccountError;
  Map<String, dynamic>? _mailAccount;
  String? _mailAccountGroupId;

  GroupClient? _client;

  String? _selectedInvoiceId;

  bool _sendingReply = false;
  bool _downloadingAttachment = false;
  int _threadSelectionRevision = 0;

  bool _isCurrentThreadRequest(int revision, String? threadKey) =>
      mounted &&
      revision == _threadSelectionRevision &&
      threadKey == _selectedThreadKey;

  Timer? _threadSearchDebounce;

  TextEditingController get _threadSearchController =>
      _threadSearchCtrl ??= TextEditingController();

  void update(VoidCallback fn) {
    if (!mounted) return;
    setState(fn);
  }

  void _openMailAccountSetup() {
    if (!_canUseEmail) return;
    update(() {
      _selectedThreadKey = null;
      _showCompose = false;
      _showFooterManager = false;
      _showTemplateManager = false;
      _showMailAccountSetup = true;
    });
  }

  final TextEditingController _footerNameCtrl = TextEditingController();
  final TextEditingController _footerTextCtrl = TextEditingController();
  final TextEditingController _footerHtmlCtrl = TextEditingController();
  bool _footerDefault = true;
  bool _footerFormExpanded = true;
  String? _footerPreviewName;
  String? _footerPreviewText;
  String? _footerPreviewHtml;
  bool _footerPreviewDefault = false;
  bool _footerPreviewLoading = false;
  String? _footerPreviewError;
  DateTime? _footerPreviewedAt;

  final TextEditingController _templateNameCtrl = TextEditingController();
  final TextEditingController _templateSubjectCtrl = TextEditingController();
  final TextEditingController _templateTextCtrl = TextEditingController();
  final TextEditingController _templateHtmlCtrl = TextEditingController();
  bool _templateDefault = false;
  bool _templatesLoading = false;
  bool _templateSaving = false;
  bool _templateDeleting = false;
  String? _templateError;
  List<Map<String, dynamic>> _templates = const [];
  String? _selectedTemplateId;
  String? _templateDocumentType;
  String? _templateDocumentMode;
  String? _templateLocale;
  final TextEditingController _templateSearchCtrl = TextEditingController();
  String? _templateCategoryFilter;
  bool _templatePreviewing = false;
  bool _templateHtmlExpanded = false;
  bool _creatingTemplate = false;
  String _templateBaseline = '';

  bool get _templateHasUnsavedChanges =>
      _templateFingerprint() != _templateBaseline;

  String _templateFingerprint() => jsonEncode(<String, Object?>{
        'name': _templateNameCtrl.text,
        'subject': _templateSubjectCtrl.text,
        'text': _templateTextCtrl.text,
        'html': _templateHtmlCtrl.text,
        'default': _templateDefault,
        'type': _templateDocumentType,
        'mode': _templateDocumentMode,
        'locale': _templateLocale,
      });

  void _captureTemplateBaseline() {
    _templateBaseline = _templateFingerprint();
  }

  void _onTemplateFieldChanged() {
    if (mounted && _showTemplateManager) setState(() {});
  }

  @override
  void initState() {
    super.initState();
    _templateNameCtrl.addListener(_onTemplateFieldChanged);
    _templateSubjectCtrl.addListener(_onTemplateFieldChanged);
    _templateTextCtrl.addListener(_onTemplateFieldChanged);
    _templateHtmlCtrl.addListener(_onTemplateFieldChanged);
    _templateSearchCtrl.addListener(_onTemplateFieldChanged);
    _folder = widget.initialFolder;
    _selectedThreadKey = widget.initialThreadKey;
    _threadScroll.addListener(_onThreadScroll);
    _threadSearchCtrl ??= TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final domain = context.read<MailDomain>();
      domain.setGroupScope(_currentGroupId());
      final currentQuery = (domain.threadsState.query ?? '').trim();
      if (currentQuery.isNotEmpty) {
        _threadSearchCtrl?.text = currentQuery;
      }
      if (_canUseEmail) _loadMailAccount();
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // GroupDashboardState changes while this embedded screen is kept alive.
    // Re-scope the shared mail domain after the provider update and reload only
    // the newly active business mailbox.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final domain = context.read<MailDomain>();
      final before = domain.scopeGroupId;
      final current = _currentGroupId();
      domain.setGroupScope(current);
      if (before != domain.scopeGroupId && _canUseEmail) _loadMailAccount();
    });
  }

  @override
  void dispose() {
    _threadScroll.removeListener(_onThreadScroll);
    _threadScroll.dispose();
    _threadListFocus.dispose();
    _replyFocusNode?.dispose();
    _replySubjectController?.dispose();
    _replyCtrl.dispose();
    _threadSearchCtrl?.dispose();
    _threadSearchDebounce?.cancel();
    _footerNameCtrl.dispose();
    _footerTextCtrl.dispose();
    _footerHtmlCtrl.dispose();
    _templateNameCtrl.dispose();
    _templateSubjectCtrl.dispose();
    _templateTextCtrl.dispose();
    _templateHtmlCtrl.dispose();
    _templateSearchCtrl.dispose();
    // Clear mail bar actions from parent dashboard AppBar (mobile embedded only)
    if (widget.embedded) {
      try {
        context.read<GroupDashboardState>().setMailBarActions(null);
      } catch (_) {}
    }
    super.dispose();
  }

  void _onThreadScroll() {
    if (!_threadScroll.hasClients) return;
    final position = _threadScroll.position;
    if (position.maxScrollExtent - position.pixels > 220) return;
    final domain = context.read<MailDomain>();
    final state = domain.threadsState;
    if (state.folder != _folder) return;
    if (state.loading || state.loadingMore) return;
    if (!state.hasMore) return;
    _loadThreads(refresh: false);
  }

  void _loadThreads({required bool refresh}) {
    if (!mounted || !_canUseEmail) return;
    final query = (_threadSearchCtrl?.text ?? '').trim();
    context.read<MailDomain>().loadThreads(
          folder: _folder,
          refresh: refresh,
          query: query,
        );
  }

  void _onThreadSearchChanged(String value) {
    _threadSearchCtrl ??= TextEditingController();
    _threadSearchDebounce?.cancel();
    _threadSearchDebounce = Timer(const Duration(milliseconds: 320), () {
      if (!mounted) return;
      _loadThreads(refresh: true);
    });
    setState(() {});
  }

  void _clearThreadSearch() {
    _threadSearchDebounce?.cancel();
    if ((_threadSearchCtrl?.text ?? '').isEmpty) return;
    _threadSearchCtrl?.clear();
    _loadThreads(refresh: true);
    setState(() {});
  }

  void _selectFolder(MailFolder folder) {
    if (_folder == folder &&
        !_showCompose &&
        !_showFooterManager &&
        !_showTemplateManager &&
        !_showMailAccountSetup) {
      return;
    }
    setState(() {
      _folder = folder;
      _selectedThreadKey = null;
      _showCompose = false;
      _showFooterManager = false;
      _showTemplateManager = false;
      _showMailAccountSetup = false;
    });
    _syncRoute();
    if (_canUseEmail) _loadThreads(refresh: true);
  }

  void _navigateThread(int delta) {
    final threads = context.read<MailDomain>().threadsState.threads;
    if (threads.isEmpty) return;
    final currentIdx = _selectedThreadKey == null
        ? -1
        : threads.indexWhere((t) => t.threadKey == _selectedThreadKey);
    final newIdx = (currentIdx + delta).clamp(0, threads.length - 1);
    if (newIdx == currentIdx && _selectedThreadKey != null) return;
    _selectThread(threads[newIdx].threadKey);
  }

  Future<void> _selectThread(String threadKey) async {
    if (!mounted) return;
    final revision = ++_threadSelectionRevision;
    setState(() {
      _showFooterManager = false;
      _showTemplateManager = false;
      _showCompose = false;
      _showMailAccountSetup = false;
      _selectedThreadKey = threadKey;
      _replyTarget = null;
      _replyDraftMessageId = null;
      _client = null;

      _selectedInvoiceId = null;
    });
    _replySubjectCtrl.clear();
    _replyCtrl.clear();
    _syncRoute();
    if (!_isCurrentThreadRequest(revision, threadKey)) return;
    final domain = context.read<MailDomain>();
    await domain.loadThreadDetail(threadKey);
    if (!_isCurrentThreadRequest(revision, threadKey)) return;
    final detail = domain.threadState(threadKey).thread;
    if (detail != null) {
      _autoMarkLatestRead(detail);
      await _loadClientAndInvoices(detail);
    }
  }

  void _autoMarkLatestRead(MailThreadDetail detail) {
    final unread = detail.messages.where((m) => m.unread).toList();
    if (unread.isEmpty) return;
    unread.sort((a, b) {
      final aDate = a.date ?? DateTime.fromMillisecondsSinceEpoch(0);
      final bDate = b.date ?? DateTime.fromMillisecondsSinceEpoch(0);
      return bDate.compareTo(aDate);
    });
    final latest = unread.first;
    context.read<MailDomain>().markRead(latest.id);
  }

  Future<void> _loadClientAndInvoices(MailThreadDetail detail) async {
    if (!mounted) return;
    final revision = _threadSelectionRevision;
    final threadKey = _selectedThreadKey;
    final email = _pickCustomerEmail(detail.messages);
    if (email == null || email.isEmpty) {
      setState(() {
        _client = null;

        _selectedInvoiceId = null;
      });
      return;
    }
    await _lookupClient(email);
    if (!_isCurrentThreadRequest(revision, threadKey)) return;
    final clientId = _client?.id;
    if (clientId != null && clientId.isNotEmpty) {
      await _loadInvoices(clientId);
    }
  }

  String? _pickCustomerEmail(List<MailMessage> messages) {
    final authEmail = context.read<AuthService>().currentUser?.email ?? '';
    final candidates = <String>{};
    for (final message in messages) {
      if (message.from?.address != null && message.from!.address.isNotEmpty) {
        candidates.add(message.from!.address);
      }
      for (final to in message.to) {
        if (to.address.isNotEmpty) candidates.add(to.address);
      }
    }
    if (authEmail.isNotEmpty) {
      candidates.removeWhere((e) => e.toLowerCase() == authEmail.toLowerCase());
    }
    if (candidates.isEmpty) return null;
    return candidates.first;
  }

  Future<void> _lookupClient(String email) async {
    if (!mounted) return;
    final revision = _threadSelectionRevision;
    final threadKey = _selectedThreadKey;
    try {
      final groupId = _currentGroupId();
      if (groupId == null || groupId.isEmpty) {
        setState(() => _client = null);
        return;
      }
      final uri = _clientsListUri(groupId);
      final r = await AuthenticatedHttpClient.get(uri, client: _http());
      if (!_isCurrentThreadRequest(revision, threadKey)) return;
      if (r.statusCode < 200 || r.statusCode >= 300) {
        throw Exception(r.body.isNotEmpty ? r.body : r.reasonPhrase);
      }
      final decoded = jsonDecode(r.body);
      final list =
          decoded is List ? decoded : (decoded['items'] ?? decoded['data']);
      if (list is! List) {
        throw Exception('Unexpected clients payload');
      }
      final clients = list
          .whereType<Map>()
          .map((e) => GroupClient.fromJson(e.cast<String, dynamic>()))
          .toList();
      final target = email.trim().toLowerCase();
      GroupClient? match;
      for (final client in clients) {
        final billingEmail = client.billing?.email?.trim().toLowerCase();
        final directEmail = client.email?.trim().toLowerCase();
        if (billingEmail == target || directEmail == target) {
          match = client;
          break;
        }
      }
      setState(() => _client = match);
    } catch (e) {
      if (!_isCurrentThreadRequest(revision, threadKey)) return;
      debugPrint('Client lookup failed: $e');
    }
  }

  Future<void> _loadInvoices(String clientId) async {
    if (!mounted) return;
    final revision = _threadSelectionRevision;
    final threadKey = _selectedThreadKey;
    try {
      final uri = _invoicesUri(clientId);
      final r = await AuthenticatedHttpClient.get(uri, client: _http());
      if (!_isCurrentThreadRequest(revision, threadKey)) return;
      if (r.statusCode < 200 || r.statusCode >= 300) {
        throw Exception(r.body.isNotEmpty ? r.body : r.reasonPhrase);
      }
      final decoded = jsonDecode(r.body);
      final list =
          decoded is List ? decoded : (decoded['items'] ?? decoded['data']);
      if (list is! List) {
        throw Exception('Unexpected invoices payload');
      }
      final invoices = list
          .whereType<Map>()
          .map((e) => Invoice.fromJson(e.cast<String, dynamic>()))
          .toList();
      final nextSelected = invoices.any((inv) => inv.id == _selectedInvoiceId)
          ? _selectedInvoiceId
          : (invoices.isNotEmpty ? invoices.first.id : null);
      setState(() {
        _selectedInvoiceId = nextSelected;
      });
    } catch (e) {
      if (!_isCurrentThreadRequest(revision, threadKey)) return;
      debugPrint('Invoice lookup failed: $e');
    }
  }

  void _startReply(MailMessage message) {
    if (_sendingReply) return;
    if (_replyDraftMessageId != message.id) {
      final subject = message.subject.trim();
      _replySubjectCtrl.text = subject.isEmpty
          ? 'Re:'
          : RegExp(r'^re\s*:', caseSensitive: false).hasMatch(subject)
              ? subject
              : 'Re: $subject';
      _replyCtrl.clear();
    }
    _replyDraftMessageId = message.id;
    setState(() => _replyTarget = message);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _replyFocus.requestFocus();
    });
  }

  void _openFullReply() {
    if (_sendingReply || _replyTarget == null) return;
    _replyFocus.unfocus();
    setState(() => _showCompose = true);
  }

  void _closeFullReply() {
    if (_sendingReply) return;
    setState(() => _showCompose = false);
  }

  void _closeReplyComposer() {
    if (_sendingReply) return;
    _replyFocus.unfocus();
    setState(() {
      _replyTarget = null;
      _showCompose = false;
    });
  }

  Future<void> _replySent() async {
    final threadKey = _selectedThreadKey;
    _closeReplyComposer();
    _replySubjectCtrl.clear();
    _replyCtrl.clear();
    _replyDraftMessageId = null;
    if (threadKey == null || !mounted) return;
    try {
      await context.read<MailDomain>().loadThreadDetail(threadKey);
    } catch (_) {
      // The reply was sent; the mailbox can refresh on its next sync.
    }
    if (mounted) _loadThreads(refresh: true);
  }

  String _replyHtmlFromPlainText(String text) {
    const escape = HtmlEscape(HtmlEscapeMode.element);
    return text
        .trim()
        .split(RegExp(r'\n{2,}'))
        .map((paragraph) =>
            '<p>${escape.convert(paragraph).replaceAll('\n', '<br>')}</p>')
        .join();
  }

  Future<void> _sendReply(MailMessage target) async {
    if (_sendingReply) return;
    final l = AppLocalizations.of(context)!;
    final body = _replyCtrl.text.trim();
    final groupId = _currentGroupId()?.trim() ?? '';
    final request = MailReplyRequest(
      groupId: groupId,
      subject: _replySubjectCtrl.text.trim(),
      textBody: body,
      htmlBody: body.isEmpty ? null : _replyHtmlFromPlainText(body),
      applyDefaultFooter: true,
    );
    if (!request.hasContent) return;
    if (groupId.isEmpty) {
      _toast(l.mailConsoleReplyFailed);
      return;
    }

    final threadKey = _selectedThreadKey;
    final domain = context.read<MailDomain>();
    setState(() => _sendingReply = true);
    try {
      await domain.reply(target.id, request);
      if (!mounted) return;
      _replySubjectCtrl.clear();
      _replyCtrl.clear();
      _replyDraftMessageId = null;
      setState(() => _replyTarget = null);
      _toast(l.mailConsoleReplySent);
      if (threadKey != null && _selectedThreadKey == threadKey) {
        await domain.loadThreadDetail(threadKey);
      }
    } on HttpFailure catch (e) {
      if (mounted) {
        _toast(e.message.trim().isEmpty ? l.mailConsoleReplyFailed : e.message);
      }
    } catch (_) {
      if (mounted) _toast(l.mailConsoleReplyFailed);
    } finally {
      if (mounted) setState(() => _sendingReply = false);
    }
  }

  void _openCompose() {
    if (!mounted || !_canUseEmail) return;
    setState(() {
      _showCompose = true;
      _replyTarget = null;
      _showFooterManager = false;
      _showTemplateManager = false;
      _showMailAccountSetup = false;
      _selectedThreadKey = null;
    });
  }

  Future<void> _refreshAll() async {
    _loadThreads(refresh: true);
    if (_selectedThreadKey != null) {
      await context.read<MailDomain>().loadThreadDetail(_selectedThreadKey!);
    }
  }

  Future<void> _markSelectedRead({required bool unread}) async {
    final l = AppLocalizations.of(context)!;
    final detail = _selectedThreadKey == null
        ? null
        : context.read<MailDomain>().threadState(_selectedThreadKey!).thread;
    if (detail == null) return;
    if (unread) {
      final latest = _latestMessage(detail.messages);
      if (latest == null) return;
      await context.read<MailDomain>().markUnread(latest.id);
      _toast(l.mailDetailMarkedUnread);
    } else {
      final unreadMessages = detail.messages.where((m) => m.unread).toList();
      if (unreadMessages.isEmpty) return;
      for (final message in unreadMessages) {
        await context.read<MailDomain>().markRead(message.id);
      }
      _toast(l.mailDetailMarkedRead);
    }
    _loadThreads(refresh: true);
  }

  Future<void> _moveSelectedThread(
    Future<void> Function(String) action, {
    String? toastMessage,
  }) async {
    final detail = _selectedThreadKey == null
        ? null
        : context.read<MailDomain>().threadState(_selectedThreadKey!).thread;
    final latest = detail == null ? null : _latestMessage(detail.messages);
    if (latest == null) return;
    await action(latest.id);
    if (toastMessage != null && toastMessage.isNotEmpty) {
      _toast(toastMessage);
    }
    setState(() => _selectedThreadKey = null);
    _loadThreads(refresh: true);
  }

  MailMessage? _latestMessage(List<MailMessage> messages) {
    if (messages.isEmpty) return null;
    final sorted = [...messages]..sort((a, b) {
        final aDate = a.date ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bDate = b.date ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bDate.compareTo(aDate);
      });
    return sorted.first;
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  void _openFooterManager() {
    if (!_canUseEmail) return;
    setState(() {
      _showFooterManager = true;
      _showTemplateManager = false;
      _showCompose = false;
      _showMailAccountSetup = false;
      _selectedThreadKey = null;
    });
    _syncRoute();
  }

  Future<void> _openTemplateManager() async {
    if (!_canUseEmail) return;
    setState(() {
      _showTemplateManager = true;
      _showFooterManager = false;
      _showCompose = false;
      _showMailAccountSetup = false;
      _selectedThreadKey = null;
      _templateError = null;
    });
    _syncRoute();
    await _loadTemplates();
  }

  Uri _footersUri() {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/footers');
  }

  Uri _templatesUri({String? templateId, String? groupId}) {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    final path = templateId == null || templateId.isEmpty
        ? '$base/mail/templates'
        : '$base/mail/templates/$templateId';
    final uri = Uri.parse(path);
    if (groupId == null || groupId.isEmpty) return uri;
    final query = Map<String, String>.from(uri.queryParameters)
      ..putIfAbsent('groupId', () => groupId);
    return uri.replace(queryParameters: query);
  }

  Uri _footersPreviewUri() {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/footers/preview');
  }

  Future<void> _previewFooter({bool useSystemDefault = false}) async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _toast(l.notAuthenticatedOrUserMissing);
      return;
    }

    setState(() {
      _footerPreviewLoading = true;
      _footerPreviewError = null;
      _footerPreviewHtml = null;
      _footerPreviewName =
          useSystemDefault ? null : _footerNameCtrl.text.trim();
      _footerPreviewText =
          useSystemDefault ? null : _footerTextCtrl.text.trim();
      _footerPreviewDefault = useSystemDefault;
      _footerPreviewedAt = null;
    });

    try {
      final body = jsonEncode({
        'groupId': groupId,
        if (useSystemDefault) 'useSystemDefault': true,
        if (!useSystemDefault)
          'text': _footerTextCtrl.text.trim().isEmpty
              ? null
              : _footerTextCtrl.text.trim(),
        if (!useSystemDefault)
          'html': _footerHtmlCtrl.text.trim().isEmpty
              ? null
              : _footerHtmlCtrl.text.trim(),
      });
      final r = await AuthenticatedHttpClient.post(
        _footersPreviewUri(),
        client: _http(),
        body: body,
      );
      debugPrint('[MailFooterPreview] status=${r.statusCode} body=${r.body}');
      if (r.statusCode < 200 || r.statusCode >= 300) {
        throw Exception(r.body.isNotEmpty ? r.body : r.reasonPhrase);
      }
      final decoded = jsonDecode(r.body);
      String? previewHtml;
      if (decoded is Map) {
        previewHtml = decoded['previewHtml']?.toString();
        previewHtml ??= decoded['html']?.toString();
      } else if (decoded is String) {
        previewHtml = decoded;
      }
      if (previewHtml != null && previewHtml.isNotEmpty) {
        setState(() {
          _footerPreviewHtml = previewHtml;
          _footerPreviewedAt = DateTime.now();
        });
      }
    } catch (e) {
      setState(() => _footerPreviewError = e.toString());
    } finally {
      if (mounted) setState(() => _footerPreviewLoading = false);
    }
  }

  Future<void> _createFooter() async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _toast(l.notAuthenticatedOrUserMissing);
      return;
    }
    if (_footerNameCtrl.text.trim().isEmpty) {
      _toast(l.mailFooterNameRequired);
      return;
    }
    try {
      final body = jsonEncode({
        'groupId': groupId,
        'name': _footerNameCtrl.text.trim(),
        'text': _footerTextCtrl.text.trim().isEmpty
            ? null
            : _footerTextCtrl.text.trim(),
        'html': _footerHtmlCtrl.text.trim().isEmpty
            ? null
            : _footerHtmlCtrl.text.trim(),
        'isDefault': _footerDefault,
      });
      final r = await AuthenticatedHttpClient.post(
        _footersUri(),
        client: _http(),
        body: body,
      );
      if (r.statusCode < 200 || r.statusCode >= 300) {
        throw Exception(r.body.isNotEmpty ? r.body : r.reasonPhrase);
      }
      setState(() {
        _footerPreviewName = _footerNameCtrl.text.trim();
        _footerPreviewText = _footerTextCtrl.text.trim();
        _footerPreviewHtml = _footerHtmlCtrl.text.trim();
        _footerPreviewDefault = _footerDefault;
      });
      _toast(l.mailFooterSaved);
    } catch (e) {
      _toast(l.mailFooterSaveFailed(e.toString()));
    }
  }

  Future<void> _loadTemplates() async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      setState(() => _templateError = l.notAuthenticatedOrUserMissing);
      return;
    }
    setState(() {
      _templatesLoading = true;
      _templateError = null;
    });

    try {
      final listResp = await AuthenticatedHttpClient.get(
        _templatesUri(groupId: groupId),
        client: _http(),
      );
      if (listResp.statusCode < 200 || listResp.statusCode >= 300) {
        throw Exception(
            listResp.body.isNotEmpty ? listResp.body : listResp.reasonPhrase);
      }
      final decodedList = jsonDecode(listResp.body);
      final rawTemplates = decodedList is List
          ? decodedList
          : (decodedList['items'] ?? decodedList['data'] ?? const []);

      final templates = rawTemplates is List
          ? rawTemplates
              .whereType<Map>()
              .map((e) => e.cast<String, dynamic>())
              .toList(growable: false)
          : const <Map<String, dynamic>>[];

      setState(() {
        _templates = templates;
        _selectedTemplateId = _selectedTemplateId != null &&
                templates.any((t) =>
                    (t['id'] ?? t['_id'])?.toString().trim() ==
                    _selectedTemplateId)
            ? _selectedTemplateId
            : (templates.isNotEmpty
                ? (templates.first['id'] ?? templates.first['_id'])
                    ?.toString()
                    .trim()
                : null);
      });
      if (mounted && _showTemplateManager) {
        _loadTemplateIntoForm(_selectedTemplateId);
      }
    } catch (e) {
      setState(() => _templateError = e.toString());
    } finally {
      if (mounted) {
        setState(() => _templatesLoading = false);
      }
    }
  }

  void _loadTemplateIntoForm(String? templateId) {
    if (!mounted || !_showTemplateManager) return;
    Map<String, dynamic>? template;
    if (templateId != null && templateId.isNotEmpty) {
      for (final row in _templates) {
        final id = (row['id'] ?? row['_id'])?.toString().trim();
        if (id == templateId) {
          template = row;
          break;
        }
      }
    }

    final name = (template?['name'] ?? '').toString();
    final subject = (template?['subject'] ?? '').toString();
    final text = (template?['text'] ?? '').toString();
    final html = (template?['html'] ?? '').toString();
    final documentType = template?['documentType']?.toString().trim();
    final documentMode = template?['documentMode']?.toString().trim();
    final locale = template?['locale']?.toString().trim();

    try {
      if (_templateNameCtrl.text != name) _templateNameCtrl.text = name;
      if (_templateSubjectCtrl.text != subject) {
        _templateSubjectCtrl.text = subject;
      }
      if (_templateTextCtrl.text != text) _templateTextCtrl.text = text;
      if (_templateHtmlCtrl.text != html) _templateHtmlCtrl.text = html;
    } catch (_) {
      // Guard against transient web controller state during hot reload/rebuild.
    }
    _templateDefault = template?['isDefault'] == true;
    _templateLocale = locale?.isNotEmpty == true ? locale : null;
    _templateDocumentType =
        documentType?.isNotEmpty == true ? documentType : null;
    _templateDocumentMode =
        documentMode?.isNotEmpty == true ? documentMode : null;
    _creatingTemplate = false;
    _captureTemplateBaseline();
  }

  Future<bool> _confirmDiscardTemplateChanges() async {
    if (!_templateHasUnsavedChanges) return true;
    final isSpanish = Localizations.localeOf(context).languageCode == 'es';
    final discard = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isSpanish ? 'Cambios sin guardar' : 'Unsaved changes'),
        content: Text(isSpanish
            ? 'Tienes cambios sin guardar. ¿Quieres descartarlos?'
            : 'You have unsaved changes. Do you want to discard them?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(isSpanish ? 'Seguir editando' : 'Keep editing'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(isSpanish ? 'Descartar' : 'Discard'),
          ),
        ],
      ),
    );
    return discard == true;
  }

  Future<void> _selectTemplate(String templateId) async {
    if (!_showTemplateManager) return;
    if (templateId == _selectedTemplateId) return;
    if (!await _confirmDiscardTemplateChanges()) return;
    setState(() {
      _selectedTemplateId = templateId;
      _loadTemplateIntoForm(templateId);
    });
  }

  void _setTemplateDefaultLocal(bool value) {
    setState(() => _templateDefault = value);
  }

  void _setTemplateDocumentType(String? value) {
    setState(() => _templateDocumentType = value);
  }

  void _setTemplateDocumentMode(String? value) {
    setState(() => _templateDocumentMode = value);
  }

  void _setTemplateLocale(String? value) {
    setState(() => _templateLocale = value);
  }

  void _newTemplate() {
    setState(() {
      _selectedTemplateId = null;
      _creatingTemplate = true;
      _templateNameCtrl.clear();
      _templateSubjectCtrl.clear();
      _templateTextCtrl.clear();
      _templateHtmlCtrl.clear();
      _templateDefault = false;
      _templateDocumentType = null;
      _templateDocumentMode = null;
      _templateLocale = null;
      _templateError = null;
      _templateHtmlExpanded = false;
      _captureTemplateBaseline();
    });
  }

  Future<void> _startNewTemplate() async {
    if (!await _confirmDiscardTemplateChanges()) return;
    _newTemplate();
  }

  void _applyHexoraTemplatePreset() {
    setState(() {
      _templateNameCtrl.text = HexoraEmailTemplatePreset.defaultName;
      _templateSubjectCtrl.text = HexoraEmailTemplatePreset.defaultSubject;
      _templateTextCtrl.text = HexoraEmailTemplatePreset.textBody();
      _templateHtmlCtrl.text = HexoraEmailTemplatePreset.htmlBody();
      _templateError = null;
      if (_selectedTemplateId == null || _selectedTemplateId!.isEmpty) {
        _templateDefault = false;
      }
    });
  }

  Future<void> _saveTemplate() async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _toast(l.notAuthenticatedOrUserMissing);
      return;
    }
    if (_templateNameCtrl.text.trim().isEmpty) {
      _toast(l.fieldIsRequired);
      return;
    }
    if (_templateDocumentType == null || _templateDocumentMode == null) {
      final isSpanish = l.localeName.toLowerCase().startsWith('es');
      _toast(isSpanish
          ? 'Selecciona el tipo de documento y si el mensaje es para uno o varios documentos.'
          : 'Select the document type and whether the message is for one or multiple documents.');
      return;
    }

    setState(() {
      _templateSaving = true;
      _templateError = null;
    });

    try {
      final body = jsonEncode({
        'groupId': groupId,
        'name': _templateNameCtrl.text.trim(),
        'subject': _templateSubjectCtrl.text.trim(),
        'text': _templateTextCtrl.text.trim(),
        'html': _templateHtmlCtrl.text.trim(),
        'locale': _templateLocale,
        'category': '${_templateDocumentType}_$_templateDocumentMode',
        'isDefault': _templateDefault,
      });
      http.Response response;
      if (_selectedTemplateId == null || _selectedTemplateId!.isEmpty) {
        response = await AuthenticatedHttpClient.post(
          _templatesUri(),
          client: _http(),
          body: body,
        );
      } else {
        response = await AuthenticatedHttpClient.patch(
          _templatesUri(templateId: _selectedTemplateId, groupId: groupId),
          client: _http(),
          body: body,
        );
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      await _loadTemplates();
      _captureTemplateBaseline();
      _toast(l.saveDraft);
    } catch (e) {
      setState(() => _templateError = e.toString());
      _toast(e.toString());
    } finally {
      if (mounted) setState(() => _templateSaving = false);
    }
  }

  Future<void> _deleteTemplate() async {
    final l = AppLocalizations.of(context)!;
    if (_templateDeleting) return;
    if (_selectedTemplateId == null || _selectedTemplateId!.isEmpty) return;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _toast(l.notAuthenticatedOrUserMissing);
      return;
    }
    final isSpanish = Localizations.localeOf(context).languageCode == 'es';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(isSpanish ? 'Eliminar plantilla' : 'Delete template'),
        content: Text(isSpanish
            ? 'Esta acción no se puede deshacer.'
            : 'This action cannot be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(isSpanish ? 'Cancelar' : 'Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: Theme.of(context).colorScheme.error),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(isSpanish ? 'Eliminar' : 'Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    setState(() {
      _templateDeleting = true;
      _templateError = null;
    });
    try {
      final resp = await AuthenticatedHttpClient.delete(
        _templatesUri(templateId: _selectedTemplateId, groupId: groupId),
        client: _http(),
      );
      if (resp.statusCode < 200 || resp.statusCode >= 300) {
        throw Exception(resp.body.isNotEmpty ? resp.body : resp.reasonPhrase);
      }
      _newTemplate();
      await _loadTemplates();
      _toast(l.remove);
    } catch (e) {
      setState(() => _templateError = e.toString());
      _toast(e.toString());
    } finally {
      if (mounted) setState(() => _templateDeleting = false);
    }
  }

  void _syncRoute() {
    // Native selection is local state. Replacing this route disposes the
    // console while its thread/client requests are still in flight.
    if (!mounted || widget.embedded || !kIsWeb) return;
    final thread = _selectedThreadKey;
    final query = <String, String>{
      'folder': _folder.wireName,
      if (thread != null && thread.isNotEmpty) 'thread': thread,
    };
    final next = '/mail?${Uri(queryParameters: query).query}';
    final current = ModalRoute.of(context)?.settings.name;
    if (current == next) {
      _lastRoute = next;
      return;
    }
    if (_lastRoute == next) return;
    _lastRoute = next;
    Navigator.of(context).pushReplacementNamed(next);
  }

  Uri _mailAccountUri(String groupId, [String suffix = '']) {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? '${ApiConstants.baseUrl}/mail'
        : '${ApiConstants.baseUrl}/api/mail';
    return Uri.parse('$base/account$suffix')
        .replace(queryParameters: {'groupId': groupId});
  }

  Future<void> _loadMailAccount() async {
    final groupId = _currentGroupId()?.trim() ?? '';
    if (groupId.isEmpty) {
      update(() {
        _mailAccountLoading = false;
        _mailAccountConfigured = false;
        _mailAccountError = 'Select a business to configure its email.';
      });
      return;
    }
    update(() {
      _mailAccountLoading = true;
      _mailAccountGroupId = groupId;
      _mailAccountError = null;
      _showMailAccountSetup = false;
    });
    try {
      final response = await AuthenticatedHttpClient.get(
        _mailAccountUri(groupId),
        client: _http(),
      );
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(response.body.isNotEmpty
            ? response.body
            : response.reasonPhrase ?? 'Unable to load email settings');
      }
      final decoded = jsonDecode(response.body);
      final account = decoded is Map<String, dynamic>
          ? decoded
          : (decoded as Map).cast<String, dynamic>();
      final configured = account['configured'] == true;
      if (!mounted ||
          _mailAccountGroupId != groupId ||
          _currentGroupId() != groupId) return;
      update(() {
        _mailAccount = configured ? account : null;
        _mailAccountConfigured = configured;
        _mailAccountLoading = false;
      });
      if (configured) {
        _loadThreads(refresh: true);
        if (_selectedThreadKey != null) {
          await _selectThread(_selectedThreadKey!);
        }
      }
    } catch (error) {
      if (!mounted ||
          _mailAccountGroupId != groupId ||
          _currentGroupId() != groupId) return;
      update(() {
        _mailAccountLoading = false;
        _mailAccountConfigured = false;
        _mailAccountError = error.toString();
      });
    }
  }

  Future<void> _syncMailAccount() async {
    final groupId = _currentGroupId()?.trim() ?? '';
    if (groupId.isEmpty) return;
    try {
      await AuthenticatedHttpClient.post(
        _mailAccountUri(groupId, '/sync'),
        client: _http(),
        body: jsonEncode({'groupId': groupId}),
      );
    } catch (_) {
      // The inbox remains usable when the provider is temporarily unavailable.
    }
    if (mounted) _loadThreads(refresh: true);
  }

  String? _currentGroupId() {
    return _currentGroup()?.id;
  }

  Group? _currentGroup() {
    if (widget.group != null) return widget.group;
    try {
      return context.read<GroupDashboardState>().group;
    } catch (_) {
      return context.read<GroupDomain?>()?.currentGroup;
    }
  }

  bool get _canUseEmail {
    final group = _currentGroup();
    // Standalone routes can be built before their business provider resolves.
    // Their existing route guard remains authoritative; dashboard entries pass
    // the business explicitly and are always evaluated here.
    if (group == null) return true;
    return canManagePremiumFeature(
      group,
      context.read<UserDomain?>()?.user?.id,
      PremiumFeature.email,
    );
  }

  bool get _canSeeAdmin {
    try {
      return context.read<GroupDashboardState>().canSeeAdmin;
    } catch (_) {
      final group = _currentGroup();
      final userId = context.read<UserDomain?>()?.user?.id;
      final role = userId == null ? null : group?.userRoles[userId];
      return group?.ownerId == userId ||
          role == 'owner' ||
          role == 'admin' ||
          role == 'co-admin';
    }
  }

  Uri _clientsListUri(String groupId) {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? '${ApiConstants.baseUrl}/clients'
        : '${ApiConstants.baseUrl}/api/clients';
    return Uri.parse(base).replace(queryParameters: {'groupId': groupId});
  }

  Uri _invoicesUri(String clientId) {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? '${ApiConstants.baseUrl}/invoices'
        : '${ApiConstants.baseUrl}/api/invoices';
    return Uri.parse(base).replace(queryParameters: {
      'clientId': clientId,
      'status': 'open,overdue',
    });
  }

  http.Client _http() => context.read<http.Client>();

  @override
  Widget build(BuildContext context) {
    if (!_canUseEmail) {
      return _MailConsoleView(state: this);
    }
    if (_mailAccountLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (!_mailAccountConfigured) {
      return _buildMailAccountSetup(embedded: false);
    }
    return _MailConsoleView(state: this);
  }

  Widget _buildMailAccountSetup({
    required bool embedded,
    bool showEmbeddedHeader = true,
  }) {
    return _MailAccountSetup(
      key: ValueKey('mail-account-${_currentGroupId()}'),
      groupId: _currentGroupId(),
      initialAccount: _mailAccount,
      error: _mailAccountError,
      canCancel: _mailAccountConfigured,
      canManage: context.read<GroupDashboardState>().canSeeAdmin,
      embedded: embedded,
      showEmbeddedHeader: showEmbeddedHeader,
      onCancel: () => update(() => _showMailAccountSetup = false),
      onSaved: (account) {
        update(() {
          _mailAccount = account;
          _mailAccountConfigured = true;
          _showMailAccountSetup = false;
          _mailAccountError = null;
        });
        unawaited(_syncMailAccount());
      },
    );
  }

  Future<void> _downloadAttachment(
    MailAttachment attachment,
    MailDomain domain,
  ) async {
    if (_downloadingAttachment) return;
    setState(() => _downloadingAttachment = true);
    try {
      final response = await domain.downloadAttachment(attachment.id);
      final bytes = response.bodyBytes;
      final filename = attachment.filename?.trim().isNotEmpty == true
          ? attachment.filename!.trim()
          : 'attachment-${attachment.id}';
      final mimeType =
          response.headers['content-type'] ?? 'application/octet-stream';
      await launchFileDownload(
        bytes,
        fileName: filename,
        mimeType: mimeType,
      );
    } catch (e) {
      if (!mounted) return;
      _toast(
          AppLocalizations.of(context)!.mailDetailDownloadFailed(e.toString()));
    } finally {
      if (mounted) setState(() => _downloadingAttachment = false);
    }
  }
}
