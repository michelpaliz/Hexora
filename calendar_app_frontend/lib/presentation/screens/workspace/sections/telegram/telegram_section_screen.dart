import 'package:hexora/presentation/shared/widgets/navigation_popup_menu_item.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_edge_shell.dart';
import 'package:hexora/presentation/shared/widgets/collapsible_sidebar.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_item.dart';
import 'package:hexora/theme/themes/navigation_theme.dart';
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/models/telegram/telegram.dart';
import 'package:hexora/services/telegram/domain/telegram_domain.dart';
import 'package:hexora/presentation/shared/widgets/folder_panel.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:provider/provider.dart';
import 'package:hexora/models/user/user_preferences.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'components/telegram_account_widget.dart';
import 'components/telegram_chat_list.dart';
import 'components/telegram_chat_view.dart';
import 'components/telegram_export_widget.dart';
import 'components/telegram_qr_widget.dart';

/// Main Telegram integration screen
class TelegramSectionScreen extends StatefulWidget {
  const TelegramSectionScreen({super.key});

  @override
  State<TelegramSectionScreen> createState() => _TelegramSectionScreenState();
}

class _TelegramSectionScreenState extends State<TelegramSectionScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<TelegramDomain>().loadAccount();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<TelegramDomain>(
      builder: (context, telegramDomain, _) {
        return Material(
          type: MaterialType.transparency,
          child: LayoutBuilder(builder: (context, constraints) {
            final mobile = constraints.maxWidth < 700;
            // The connected workspace owns its scrolling lists. Giving it an
            // unbounded height prevents the desktop sidebar Row from laying out.
            if (telegramDomain.isConnected) {
              return SizedBox(
                height: constraints.hasBoundedHeight
                    ? constraints.maxHeight
                    : MediaQuery.sizeOf(context).height,
                child: SafeArea(
                  top: false,
                  child: Padding(
                    padding: mobile || constraints.maxWidth >= 1080
                        ? EdgeInsets.zero
                        : const EdgeInsets.all(12),
                    child: _ConnectedFlow(domain: telegramDomain),
                  ),
                ),
              );
            }
            final connectingContent = _TelegramReloadWorkspace(
              domain: telegramDomain,
              child: SingleChildScrollView(
                padding: EdgeInsets.all(mobile ? 12 : 24),
                child: _ConnectingFlow(domain: telegramDomain),
              ),
            );
            final sidebarHeaderScope = SidebarHeaderScope.maybeOf(context);
            if (constraints.maxWidth >= 1080 &&
                sidebarHeaderScope?.enabled == true) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SizedBox(
                    width: NavigationTokens.sidebarWidth,
                    child: NavigationSurface(
                      builder: (context) => Align(
                        alignment: Alignment.topCenter,
                        child: sidebarHeaderScope!.builder(context, false),
                      ),
                    ),
                  ),
                  Expanded(child: connectingContent),
                ],
              );
            }
            return connectingContent;
          }),
        );
      },
    );
  }
}

/// Reloads Telegram data inside the workspace without resetting its navigation.
class _TelegramReloadWorkspace extends StatefulWidget {
  const _TelegramReloadWorkspace({required this.domain, required this.child});

  final TelegramDomain domain;
  final Widget child;

  @override
  State<_TelegramReloadWorkspace> createState() =>
      _TelegramReloadWorkspaceState();
}

class _TelegramReloadWorkspaceState extends State<_TelegramReloadWorkspace> {
  bool _reloading = false;
  String? _error;

  Future<void> _reload() async {
    final domain = widget.domain;
    if (_reloading || domain.loadingAccount || domain.loadingChats) return;
    setState(() {
      _reloading = true;
      _error = null;
    });
    try {
      await domain.loadAccount(preserveOnError: true);
      if (!mounted || widget.domain != domain) return;
      if (domain.accountError != null) {
        setState(() => _error = domain.accountError);
        return;
      }
      if (domain.isConnected) {
        final accountId = domain.account?.id;
        await domain.loadChats(refresh: true, preserveOnError: true);
        if (!mounted || domain.account?.id != accountId) return;
        if (domain.chatsError != null) {
          setState(() => _error = domain.chatsError);
          return;
        }
        final chat = domain.selectedChat;
        if (chat != null) {
          final topicId = domain.selectedTopicIdForChat(chat.id);
          await domain.refreshMessages(chat.id, forumTopicId: topicId);
          if (!mounted || domain.account?.id != accountId) return;
          _error = domain.messageErrorForChat(chat.id, forumTopicId: topicId);
        }
        final export = domain.currentExport;
        if (export != null && export.isRunning) {
          await domain.pollExportStatus(export.id);
        }
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _reloading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final busy = _reloading ||
        widget.domain.loadingAccount ||
        widget.domain.loadingChats;
    return WorkspaceMainContent(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 4),
            child: Row(
              children: [
                Expanded(
                    child: Text('Telegram',
                        style: Theme.of(context).textTheme.titleSmall)),
                TextButton.icon(
                  key: const ValueKey('telegram-reload-section'),
                  onPressed: busy ? null : _reload,
                  icon: _reloading
                      ? const SizedBox.square(
                          dimension: 16,
                          child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.refresh_rounded, size: 18),
                  label: Text(l.telegramRefresh),
                ),
              ],
            ),
          ),
          if (_error != null)
            MaterialBanner(
              content:
                  Text(_error!, maxLines: 3, overflow: TextOverflow.ellipsis),
              leading: Icon(Icons.error_outline, color: cs.error),
              actions: [
                TextButton(
                    onPressed: busy ? null : _reload,
                    child: Text(l.telegramRetry))
              ],
            ),
          Expanded(child: widget.child),
        ],
      ),
    );
  }
}

/// Shows the connection flow (QR + fallback code input)
class _ConnectingFlow extends StatefulWidget {
  const _ConnectingFlow({required this.domain});

  final TelegramDomain domain;

  @override
  State<_ConnectingFlow> createState() => _ConnectingFlowState();
}

class _ConnectingFlowState extends State<_ConnectingFlow> {
  bool _showingCodeInput = false;
  Timer? _accountPollTimer;

  @override
  void initState() {
    super.initState();

    // Generate QR on entry
    if (widget.domain.qrResponse == null && !widget.domain.generatingQr) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        widget.domain.generateQr();
      });
    }

    _accountPollTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (!mounted) return;
      final domain = widget.domain;
      final shouldPollAccount = !_showingCodeInput &&
          !domain.isConnected &&
          !domain.submittingCode &&
          (domain.qrResponse != null || domain.account?.isConnecting == true);
      if (shouldPollAccount) {
        domain.loadAccount();
      }
    });
  }

  @override
  void dispose() {
    _accountPollTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final domain = widget.domain;
    final qrResponse = domain.qrResponse;
    final showConnectCard = domain.account == null &&
        qrResponse == null &&
        !domain.generatingQr &&
        !_showingCodeInput;
    final showQrError = domain.qrError != null && qrResponse == null;
    final showReadyQr = qrResponse?.isQrReady == true && !_showingCodeInput;
    final showPreparingQr = !_showingCodeInput &&
        qrResponse != null &&
        !showReadyQr &&
        !qrResponse.isCodeStep &&
        !qrResponse.isPasswordStep &&
        !qrResponse.isWaitingAuth;
    final showWaitAuth =
        !_showingCodeInput && qrResponse?.isWaitingAuth == true;
    final showAccountPollingHint =
        !_showingCodeInput && (showReadyQr || showPreparingQr || showWaitAuth);
    final visibleAccountError = _visibleAccountError(domain.accountError);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (showQrError) ...[
          _TelegramInlineError(
            message: domain.qrError!,
            onDismiss: domain.resetQrError,
          ),
          const SizedBox(height: 16),
        ],

        // Not connected state
        if (showConnectCard)
          TelegramNotConnectedWidget(
            onConnect: () => domain.generateQr(),
          ),

        // QR Code section
        if (showReadyQr) ...[
          const SizedBox(height: 24),
          TelegramQrWidget(
            qrLink: qrResponse!.qrLink!,
            onRefreshPressed: () => domain.refreshQr(),
            isExpired: domain.qrIsExpired,
            isLoading: domain.generatingQr,
          ),
          const SizedBox(height: 12),
          _TelegramStatusHint(
            icon: domain.loadingAccount
                ? Icons.sync_rounded
                : Icons.info_outline_rounded,
            message: _accountPollingMessage(domain),
          ),
          const SizedBox(height: 8),
          Center(
            child: TextButton.icon(
              onPressed: domain.loadingAccount
                  ? null
                  : () => domain.loadAccount(force: true),
              icon: const Icon(Icons.search_rounded, size: 16),
              label: const Text('Check status now'),
            ),
          ),
          const SizedBox(height: 16),
          if (domain.qrError != null)
            _TelegramInlineError(
              message: domain.qrError!,
              onDismiss: domain.resetQrError,
            ),
          if (visibleAccountError != null) ...[
            const SizedBox(height: 12),
            _TelegramInlineInfo(message: visibleAccountError),
          ],
          const SizedBox(height: 16),
          Center(
            child: TextButton(
              onPressed: () {
                setState(() => _showingCodeInput = true);
              },
              child:
                  const Text('Having trouble? Use verification code instead'),
            ),
          ),
        ],

        if (showPreparingQr) ...[
          const SizedBox(height: 24),
          _TelegramPendingCard(
            title: 'Preparing QR code',
            message:
                'Telegram is generating a login QR. If it does not appear after a few seconds, tap Refresh QR.',
            actionLabel: 'Refresh now',
            onAction: domain.refreshQr,
          ),
        ],

        if (showWaitAuth) ...[
          const SizedBox(height: 24),
          const _TelegramPendingCard(
            title: 'Waiting for confirmation',
            message:
                'Approve the login inside Telegram. Once confirmed, the account will continue linking.',
          ),
        ],

        if (showAccountPollingHint &&
            !showReadyQr &&
            visibleAccountError != null) ...[
          const SizedBox(height: 16),
          _TelegramInlineInfo(message: visibleAccountError),
        ],

        // Loading QR
        if (domain.generatingQr && qrResponse == null)
          const _TelegramPendingCard(
            title: 'Generating QR code',
            message: 'This usually takes just a moment…',
          ),

        // Code input section
        if (_showingCodeInput ||
            qrResponse?.isCodeStep == true ||
            qrResponse?.isPasswordStep == true) ...[
          const SizedBox(height: 24),
          TelegramCodeInputWidget(
            onSubmit: (code) => domain.submitCode(code),
            isLoading: domain.submittingCode,
            error: domain.codeError,
            isPasswordMode: qrResponse?.isPasswordStep ?? false,
          ),
          const SizedBox(height: 16),
          if (!_showingCodeInput)
            Center(
              child: TextButton(
                onPressed: () {
                  setState(() => _showingCodeInput = false);
                },
                child: const Text('Back to QR'),
              ),
            ),
        ],

        const SizedBox(height: 32),
      ],
    );
  }

  String _accountPollingMessage(TelegramDomain domain) {
    final status = domain.account?.status.trim();
    final statusLabel = (status == null || status.isEmpty) ? 'unknown' : status;

    if (domain.loadingAccount) {
      return 'Checking Telegram link status... Current status: $statusLabel.';
    }

    return 'Current Telegram link status: $statusLabel. After you scan the QR, keep this page open. Hexora checks the account every few seconds and will switch automatically once the backend marks it as connected.';
  }

  String? _visibleAccountError(String? accountError) {
    if (accountError == null || accountError.trim().isEmpty) {
      return null;
    }

    final normalized = accountError.toLowerCase();
    final isExpectedWaitingState = normalized.contains('httpfailure(404)') ||
        normalized.contains('notfoundexception');
    if (isExpectedWaitingState) {
      return null;
    }

    return 'Account status check failed: $accountError';
  }
}

enum _TelegramConnectedSection {
  chats,
  exports,
  account,
}

class _TelegramPendingCard extends StatelessWidget {
  const _TelegramPendingCard({
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surface,
            border: Border.all(
              color:
                  Theme.of(context).colorScheme.outline.withValues(alpha: 0.15),
            ),
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.05),
                blurRadius: 16,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(
                width: 36,
                height: 36,
                child: CircularProgressIndicator(
                  strokeWidth: 3,
                  color: Color(0xFF2AABEE),
                ),
              ),
              const SizedBox(height: 20),
              Text(
                title,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                message,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: Theme.of(context)
                          .colorScheme
                          .onSurface
                          .withValues(alpha: 0.6),
                    ),
              ),
              if (actionLabel != null && onAction != null) ...[
                const SizedBox(height: 16),
                TextButton.icon(
                  onPressed: onAction,
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: Text(actionLabel!),
                  style: TextButton.styleFrom(
                    foregroundColor: const Color(0xFF2AABEE),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _TelegramInlineError extends StatelessWidget {
  const _TelegramInlineError({
    required this.message,
    required this.onDismiss,
  });

  final String message;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: colorScheme.errorContainer.withValues(alpha: 0.4),
        border: Border.all(
          color: colorScheme.error.withValues(alpha: 0.3),
        ),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline_rounded, color: colorScheme.error, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: colorScheme.onErrorContainer,
                  ),
            ),
          ),
          TextButton(
            onPressed: onDismiss,
            style: TextButton.styleFrom(
              foregroundColor: colorScheme.error,
              padding: const EdgeInsets.symmetric(horizontal: 8),
            ),
            child: const Text('Dismiss'),
          ),
        ],
      ),
    );
  }
}

class _TelegramInlineInfo extends StatelessWidget {
  const _TelegramInlineInfo({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: colorScheme.primaryContainer.withValues(alpha: 0.35),
        border: Border.all(
          color: colorScheme.primary.withValues(alpha: 0.15),
        ),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Icon(
            Icons.info_outline_rounded,
            color: colorScheme.primary,
            size: 20,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: colorScheme.onPrimaryContainer,
                  ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TelegramStatusHint extends StatelessWidget {
  const _TelegramStatusHint({
    required this.icon,
    required this.message,
  });

  final IconData icon;
  final String message;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              icon,
              size: 18,
              color: colorScheme.primary.withValues(alpha: 0.8),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: colorScheme.onSurface.withValues(alpha: 0.68),
                    ),
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Shows the connected account and its features
class _ConnectedFlow extends StatefulWidget {
  const _ConnectedFlow({required this.domain});

  final TelegramDomain domain;

  @override
  State<_ConnectedFlow> createState() => _ConnectedFlowState();
}

class _ConnectedFlowState extends State<_ConnectedFlow> {
  _TelegramConnectedSection _selectedSection = _TelegramConnectedSection.chats;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _ensureDataForSection(_selectedSection);
    });
    _maybeStartPolling();
  }

  @override
  void didUpdateWidget(covariant _ConnectedFlow oldWidget) {
    super.didUpdateWidget(oldWidget);
    _maybeStartPolling();
  }

  void _maybeStartPolling() {
    _pollTimer?.cancel();
    if (widget.domain.currentExport != null &&
        widget.domain.currentExport!.isRunning) {
      _pollTimer = Timer.periodic(
        const Duration(seconds: 3),
        (_) {
          widget.domain.pollExportStatus(widget.domain.currentExport!.id);
        },
      );
    }
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  void _selectSection(_TelegramConnectedSection section) {
    if (_selectedSection == section) return;
    if (section != _TelegramConnectedSection.chats &&
        widget.domain.selectedChat != null) {
      widget.domain.selectChat(null);
    }
    setState(() => _selectedSection = section);
    _ensureDataForSection(section);
  }

  void _ensureDataForSection(_TelegramConnectedSection section) {
    final needsChats = section == _TelegramConnectedSection.chats ||
        section == _TelegramConnectedSection.exports;
    if (needsChats &&
        widget.domain.chats.isEmpty &&
        !widget.domain.loadingChats) {
      widget.domain.loadChats(refresh: true);
    }
    if (section == _TelegramConnectedSection.exports) {
      _maybeStartPolling();
    }
  }

  @override
  Widget build(BuildContext context) {
    final domain = widget.domain;

    return LayoutBuilder(
      builder: (context, constraints) {
        final inlineMenu = constraints.maxWidth >= 400;
        final touchTargets = constraints.maxWidth < 676;
        if (constraints.maxWidth < 676) {
          final l = AppLocalizations.of(context)!;
          final cs = Theme.of(context).colorScheme;
          final showTitle =
              _selectedSection != _TelegramConnectedSection.chats ||
                  domain.selectedChat == null;
          final inChat = !showTitle;
          return _TelegramReloadWorkspace(
            domain: domain,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (showTitle)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                    child: Text(_sectionTitle(_selectedSection),
                        style: Theme.of(context).textTheme.titleLarge),
                  ),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: inChat ? 0 : 12),
                    child: _buildSectionContent(
                      domain,
                      showMobileAccountActions: true,
                    ),
                  ),
                ),
                if (!inChat)
                  DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border(
                        top: BorderSide(color: cs.outlineVariant),
                      ),
                    ),
                    child: NavigationBar(
                      height: 72,
                      elevation: 0,
                      backgroundColor: cs.surface,
                      indicatorColor: cs.primaryContainer,
                      selectedIndex: _selectedSection.index,
                      labelBehavior:
                          NavigationDestinationLabelBehavior.alwaysShow,
                      onDestinationSelected: (index) => _selectSection(
                          _TelegramConnectedSection.values[index]),
                      destinations: [
                        NavigationDestination(
                          icon: const Icon(Icons.chat_bubble_outline_rounded),
                          selectedIcon: const Icon(Icons.chat_bubble_rounded),
                          label: l.telegramMenuChats,
                        ),
                        NavigationDestination(
                          icon: Badge(
                            isLabelVisible:
                                domain.currentExport?.isRunning ?? false,
                            child: const Icon(Icons.file_download_outlined),
                          ),
                          label: l.telegramMenuExports,
                        ),
                        NavigationDestination(
                          icon: const Icon(Icons.person_outline_rounded),
                          selectedIcon: const Icon(Icons.person_rounded),
                          label: l.telegramMenuAccount,
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          );
        }
        final menu = _TelegramTopMenu(
          touchTargets: touchTargets,
          account: domain.account!,
          selectedSection: _selectedSection,
          chatsCount: domain.chats.where((chat) => !chat.isArchivedChat).length,
          hasActiveExport: domain.currentExport?.isRunning ?? false,
          loadingAccount: domain.loadingAccount,
          onSectionSelected: _selectSection,
          onDisconnect: () => _showDisconnectConfirm(context, domain),
        );
        // On desktop the secondary sidebar already owns module navigation.
        // Only use the compact header selector in the intermediate layout.
        final hasDesktopSideMenu = constraints.maxWidth >= 1080;
        final menuInChatHeader = !hasDesktopSideMenu &&
            _selectedSection == _TelegramConnectedSection.chats &&
            domain.selectedChat != null;
        final showPanelMenu =
            inlineMenu && !menuInChatHeader && !hasDesktopSideMenu;

        final isChats = _selectedSection == _TelegramConnectedSection.chats;
        final contentCard = FolderPanel(
          title: _sectionTitle(_selectedSection),
          contentTopPadding: isChats
              ? 12
              : showPanelMenu
                  ? (touchTargets ? 58 : 50)
                  : 36,
          showTab: !isChats,
          // Chats sit directly on the light-blue workspace canvas; only the
          // active conversation surfaces (header, bubbles, composer) are white.
          backgroundColor: isChats ? Colors.transparent : null,
          showBorder: !isChats,
          actions: !isChats && showPanelMenu ? [menu] : null,
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: 0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (isChats && showPanelMenu) ...[
                  Align(alignment: Alignment.centerRight, child: menu),
                  const SizedBox(height: 6),
                ],
                if (!isChats && !inlineMenu) ...[
                  Align(alignment: Alignment.centerRight, child: menu),
                  const SizedBox(height: 12),
                ],
                Expanded(
                    child: AnimatedSwitcher(
                  duration:
                      HexoraMotion.duration(context, HexoraMotion.navigation),
                  layoutBuilder: (currentChild, previousChildren) {
                    return Stack(
                      alignment: Alignment.topLeft,
                      children: <Widget>[
                        ...previousChildren,
                        if (currentChild != null) currentChild,
                      ],
                    );
                  },
                  child: KeyedSubtree(
                    key: ValueKey(_selectedSection),
                    child: _buildSectionContent(
                      domain,
                      chatHeaderMenu: menuInChatHeader ? menu : null,
                    ),
                  ),
                )),
              ],
            ),
          ),
        );

        if (constraints.maxWidth >= 1080) {
          UserPreferencesProvider? preferences;
          try {
            preferences = context.watch<UserPreferencesProvider>();
          } on ProviderNotFoundException {
            // Focused Telegram widget tests may not mount the app shell.
          }
          final iconsOnly = preferences?.navigationDisplayMode ==
              NavigationDisplayMode.iconsOnly;
          return Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            AnimatedContainer(
                duration: HexoraMotion.duration(context, HexoraMotion.layout),
                curve: HexoraMotion.navigationCurve,
                width: iconsOnly
                    ? NavigationTokens.railWidth
                    : NavigationTokens.sidebarWidth,
                child: _TelegramSideMenu(
                  collapsed: iconsOnly,
                  account: domain.account!,
                  selectedSection: _selectedSection,
                  chatsCount:
                      domain.chats.where((chat) => !chat.isArchivedChat).length,
                  hasActiveExport: domain.currentExport?.isRunning ?? false,
                  loadingAccount: domain.loadingAccount,
                  onSectionSelected: _selectSection,
                  onDisconnect: () => _showDisconnectConfirm(context, domain),
                )),
            Expanded(
              child: _TelegramReloadWorkspace(
                domain: domain,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
                  child: contentCard,
                ),
              ),
            ),
          ]);
        }
        return _TelegramReloadWorkspace(domain: domain, child: contentCard);
      },
    );
  }

  String _sectionTitle(_TelegramConnectedSection section) {
    final l = AppLocalizations.of(context)!;
    switch (section) {
      case _TelegramConnectedSection.chats:
        return l.telegramMenuChats;
      case _TelegramConnectedSection.exports:
        return l.telegramMenuExports;
      case _TelegramConnectedSection.account:
        return l.telegramMenuAccount;
    }
  }

  Widget _buildSectionContent(
    TelegramDomain domain, {
    Widget? chatHeaderMenu,
    bool showMobileAccountActions = false,
  }) {
    switch (_selectedSection) {
      case _TelegramConnectedSection.chats:
        return _ChatsTab(
          domain: domain,
          onExportChat: _openExportsForChat,
          headerMenu: chatHeaderMenu,
        );
      case _TelegramConnectedSection.exports:
        return _ExportsTab(
          domain: domain,
          onPoll: _maybeStartPolling,
          initialChatId: domain.preferredExportChatId,
        );
      case _TelegramConnectedSection.account:
        return _AccountTab(
          domain: domain,
          onDisconnect: showMobileAccountActions
              ? () => _showDisconnectConfirm(context, domain)
              : null,
        );
    }
  }

  void _openExportsForChat(String chatId) {
    widget.domain.prefillExportForChat(chatId);
    widget.domain.selectChat(null);
    setState(() => _selectedSection = _TelegramConnectedSection.exports);
    _ensureDataForSection(_TelegramConnectedSection.exports);
  }

  void _showDisconnectConfirm(
    BuildContext context,
    TelegramDomain domain,
  ) {
    showHexoraDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Disconnect Telegram?'),
        content: const Text(
          'This will remove the Telegram account linked to your profile. You can reconnect anytime.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              domain.disconnect();
            },
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Disconnect'),
          ),
        ],
      ),
    );
  }
}

class _TelegramTopMenu extends StatelessWidget {
  const _TelegramTopMenu({
    required this.account,
    required this.selectedSection,
    required this.chatsCount,
    required this.hasActiveExport,
    required this.loadingAccount,
    required this.onSectionSelected,
    required this.onDisconnect,
    this.touchTargets = false,
  });

  final TelegramAccount account;
  final _TelegramConnectedSection selectedSection;
  final int chatsCount;
  final bool hasActiveExport;
  final bool loadingAccount;
  final ValueChanged<_TelegramConnectedSection> onSectionSelected;
  final VoidCallback onDisconnect;
  final bool touchTargets;

  String get _initials {
    final name = account.fullName.trim();
    if (name.isEmpty) return '?';
    final parts = name.split(RegExp(r'\s+'));
    return parts.length >= 2
        ? '${parts[0][0]}${parts[1][0]}'.toUpperCase()
        : name[0].toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final l = AppLocalizations.of(context)!;
    final size = touchTargets
        ? NavigationTokens.touchRowHeight
        : NavigationTokens.rowHeight(context);
    final identity = [
      account.fullName,
      if (account.username != null) '@${account.username}',
    ].join(' · ');

    Widget sectionButton(
        _TelegramConnectedSection section, String tooltip, Widget icon) {
      final selected = selectedSection == section;
      return Semantics(
        selected: selected,
        child: IconButton(
          tooltip: tooltip,
          onPressed: () => onSectionSelected(section),
          icon: icon,
          iconSize: 18,
          style: IconButton.styleFrom(
            fixedSize: Size.square(size),
            minimumSize: Size.square(size),
            maximumSize: Size.square(size),
            padding: EdgeInsets.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            foregroundColor: selected ? cs.primary : cs.onSurfaceVariant,
            backgroundColor: selected
                ? cs.primary.withValues(alpha: .12)
                : Colors.transparent,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          ),
        ),
      );
    }

    return Row(mainAxisSize: MainAxisSize.min, children: [
      sectionButton(
        _TelegramConnectedSection.account,
        '${l.telegramMenuAccount} · $identity',
        CircleAvatar(
          radius: 12,
          backgroundColor: const Color(0xFF2AABEE),
          child: Text(_initials,
              style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.w700)),
        ),
      ),
      const SizedBox(width: 4),
      sectionButton(
        _TelegramConnectedSection.chats,
        '${l.telegramMenuChats} ($chatsCount)',
        const Icon(Icons.chat_bubble_outline_rounded),
      ),
      const SizedBox(width: 4),
      sectionButton(
        _TelegramConnectedSection.exports,
        l.telegramMenuExports,
        Badge(
          isLabelVisible: hasActiveExport,
          backgroundColor: cs.primary,
          child: const Icon(Icons.file_download_outlined),
        ),
      ),
      Container(
        height: 18,
        width: 1,
        margin: const EdgeInsets.symmetric(horizontal: 8),
        color: cs.outlineVariant,
      ),
      IconButton(
        tooltip: l.telegramMenuDisconnect,
        onPressed: loadingAccount ? null : onDisconnect,
        icon: loadingAccount
            ? SizedBox.square(
                dimension: 14,
                child: CircularProgressIndicator(
                    strokeWidth: 1.5, color: cs.error))
            : const Icon(Icons.link_off_rounded, size: 18),
        style: IconButton.styleFrom(
          fixedSize: Size.square(size),
          minimumSize: Size.square(size),
          maximumSize: Size.square(size),
          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          padding: EdgeInsets.zero,
          foregroundColor: cs.error.withValues(alpha: .75),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        ),
      ),
    ]);
  }
}

class _TelegramSideMenu extends StatelessWidget {
  const _TelegramSideMenu({
    required this.collapsed,
    required this.account,
    required this.selectedSection,
    required this.chatsCount,
    required this.hasActiveExport,
    required this.loadingAccount,
    required this.onSectionSelected,
    required this.onDisconnect,
  });
  final bool collapsed;
  final TelegramAccount account;
  final _TelegramConnectedSection selectedSection;
  final int chatsCount;
  final bool hasActiveExport;
  final bool loadingAccount;
  final ValueChanged<_TelegramConnectedSection> onSectionSelected;
  final VoidCallback onDisconnect;

  @override
  Widget build(BuildContext context) => NavigationSurface(builder: (context) {
        final es = Localizations.localeOf(context).languageCode == 'es';
        final l = AppLocalizations.of(context)!;
        final cs = Theme.of(context).colorScheme;
        final sidebarHeaderScope = SidebarHeaderScope.maybeOf(context);
        Widget heading(String label) => collapsed
            ? const SizedBox(height: 10)
            : Padding(
                padding: const EdgeInsets.fromLTRB(12, 20, 8, 10),
                child: Text(label,
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: cs.onSurfaceVariant)),
              );
        return SidebarEdgeShell(
          collapsed: collapsed,
          onToggle: sidebarHeaderScope?.enabled == true
              ? () =>
                  toggleGlobalNavigationDisplayMode(context, fallback: () {})
              : null,
          child: Column(children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                children: [
                  heading(es ? 'COMUNICACIÓN' : 'COMMUNICATION'),
                  _TelegramMenuItem(
                    icon: Icons.chat_bubble_outline_rounded,
                    label: l.telegramMenuChats,
                    badgeText: chatsCount > 0 ? '$chatsCount' : null,
                    selected:
                        selectedSection == _TelegramConnectedSection.chats,
                    collapsed: collapsed,
                    onTap: () =>
                        onSectionSelected(_TelegramConnectedSection.chats),
                  ),
                  _TelegramMenuItem(
                    icon: Icons.file_download_outlined,
                    label: l.telegramMenuExports,
                    badgeLive: hasActiveExport,
                    selected:
                        selectedSection == _TelegramConnectedSection.exports,
                    collapsed: collapsed,
                    onTap: () =>
                        onSectionSelected(_TelegramConnectedSection.exports),
                  ),
                  const SizedBox(height: 16),
                  heading(es ? 'CONFIGURACIÓN' : 'SETTINGS'),
                  _TelegramMenuItem(
                    icon: Icons.telegram,
                    label: es ? 'Conexión Telegram' : 'Telegram connection',
                    selected:
                        selectedSection == _TelegramConnectedSection.account,
                    collapsed: collapsed,
                    onTap: () =>
                        onSectionSelected(_TelegramConnectedSection.account),
                  ),
                  const SizedBox(height: 24),
                  Divider(color: cs.outlineVariant.withValues(alpha: .35)),
                  if (!collapsed)
                    Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(account.fullName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context).textTheme.bodySmall)),
                  if (!collapsed)
                    TextButton.icon(
                      onPressed: loadingAccount ? null : onDisconnect,
                      icon: const Icon(Icons.link_off, size: 16),
                      label: Text(es ? 'Desconectar' : 'Disconnect'),
                      style: TextButton.styleFrom(
                          foregroundColor: cs.onSurfaceVariant,
                          alignment: Alignment.centerLeft),
                    ),
                ],
              ),
            ),
          ]),
        );
      });
}

class _TelegramMenuItem extends StatelessWidget {
  const _TelegramMenuItem({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
    this.badgeText,
    this.badgeLive = false,
    this.collapsed = false,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final String? badgeText;
  final bool badgeLive;
  final bool collapsed;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(right: collapsed ? 0 : 8, bottom: 4),
      child: SidebarItem(
        icon: icon,
        label: label,
        isSelected: selected,
        collapsed: collapsed,
        onTap: onTap,
        count: badgeLive ? null : int.tryParse(badgeText ?? ''),
        trailing: badgeLive
            ? Semantics(
                label: 'Export in progress',
                child: const Icon(Icons.circle, size: 8, color: Colors.green),
              )
            : null,
      ),
    );
  }
}

/// Account details tab
class _AccountTab extends StatelessWidget {
  const _AccountTab({required this.domain, this.onDisconnect});

  final TelegramDomain domain;
  final VoidCallback? onDisconnect;

  static const _kTelegramBlue = Color(0xFF2AABEE);

  String get _initials {
    final name = domain.account!.fullName.trim();
    if (name.isEmpty) return '?';
    final parts = name.split(RegExp(r'\s+'));
    return parts.length >= 2
        ? '${parts[0][0]}${parts[1][0]}'.toUpperCase()
        : name[0].toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final account = domain.account!;
    final cs = Theme.of(context).colorScheme;

    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ── Profile header ───────────────────────
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: const BoxDecoration(
                  color: _kTelegramBlue,
                  shape: BoxShape.circle,
                ),
                child: Center(
                  child: Text(
                    _initials,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                      fontSize: 22,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      account.fullName,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                    ),
                    if (account.username != null)
                      Text(
                        '@${account.username!}',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: cs.onSurface.withValues(alpha: 0.5),
                            ),
                      ),
                  ],
                ),
              ),
              _AccountStatusBadge(status: account.status),
            ],
          ),

          const SizedBox(height: 20),
          Divider(color: cs.outlineVariant.withValues(alpha: 0.35)),
          const SizedBox(height: 16),

          // ── Detail rows ──────────────────────────
          if (account.username != null)
            _AccountDetailRow(
              icon: Icons.alternate_email_rounded,
              label: 'Username',
              value: '@${account.username!}',
            ),
          if (account.phoneNumber != null)
            _AccountDetailRow(
              icon: Icons.phone_outlined,
              label: 'Phone',
              value: account.phoneNumber!,
            ),
          if (account.accountLabel != null)
            _AccountDetailRow(
              icon: Icons.label_outline_rounded,
              label: 'Label',
              value: account.accountLabel!,
            ),
          if (account.linkedAt != null)
            _AccountDetailRow(
              icon: Icons.link_rounded,
              label: 'Connected',
              value: _fmtDate(account.linkedAt!),
            ),
          _AccountDetailRow(
            icon: Icons.circle_outlined,
            label: 'Status',
            value: account.status,
            valueWidget: _AccountStatusBadge(status: account.status),
          ),
          if (onDisconnect != null) ...[
            const SizedBox(height: 24),
            Divider(color: cs.outlineVariant),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: domain.loadingAccount ? null : onDisconnect,
                icon: const Icon(Icons.link_off_rounded),
                label:
                    Text(AppLocalizations.of(context)!.telegramMenuDisconnect),
                style: OutlinedButton.styleFrom(
                  foregroundColor: cs.error,
                  side: BorderSide(color: cs.error.withValues(alpha: 0.45)),
                  minimumSize: const Size.fromHeight(48),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  static String _fmtDate(DateTime dt) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '${dt.day} ${months[dt.month - 1]} ${dt.year}, $h:$m';
  }
}

class _AccountStatusBadge extends StatelessWidget {
  const _AccountStatusBadge({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final (color, bg, icon) = switch (status) {
      'active' => (
          Colors.green[700]!,
          Colors.green.withValues(alpha: 0.12),
          Icons.check_circle_outline_rounded
        ),
      'reconnect_required' => (
          Colors.orange[700]!,
          Colors.orange.withValues(alpha: 0.12),
          Icons.warning_amber_rounded
        ),
      'error' => (
          Colors.red[700]!,
          Colors.red.withValues(alpha: 0.12),
          Icons.error_outline_rounded
        ),
      _ => (
          Colors.grey[600]!,
          Colors.grey.withValues(alpha: 0.12),
          Icons.hourglass_empty_rounded
        ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const SizedBox(width: 4),
          Text(
            status[0].toUpperCase() + status.substring(1),
            style: TextStyle(
              color: color,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _AccountDetailRow extends StatelessWidget {
  const _AccountDetailRow({
    required this.icon,
    required this.label,
    required this.value,
    this.valueWidget,
  });

  final IconData icon;
  final String label;
  final String value;
  final Widget? valueWidget;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        children: [
          Icon(icon, size: 16, color: cs.onSurface.withValues(alpha: 0.35)),
          const SizedBox(width: 12),
          SizedBox(
            width: 88,
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: cs.onSurface.withValues(alpha: 0.45),
                  ),
            ),
          ),
          Expanded(
            child: valueWidget ??
                Text(
                  value,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        fontWeight: FontWeight.w500,
                      ),
                ),
          ),
        ],
      ),
    );
  }
}

/// Chats list tab
class _ChatsTab extends StatelessWidget {
  const _ChatsTab({
    required this.domain,
    required this.onExportChat,
    this.headerMenu,
  });

  final TelegramDomain domain;
  final ValueChanged<String> onExportChat;
  final Widget? headerMenu;

  @override
  Widget build(BuildContext context) {
    return ResponsiveWorkspaceLayout(
      domain: domain,
      onExportChat: onExportChat,
      headerMenu: headerMenu,
    );
  }
}

class ResponsiveWorkspaceLayout extends StatelessWidget {
  const ResponsiveWorkspaceLayout({
    super.key,
    required this.domain,
    required this.onExportChat,
    this.headerMenu,
  });

  final TelegramDomain domain;
  final ValueChanged<String> onExportChat;
  final Widget? headerMenu;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final selectedChat = domain.selectedChat;
        final chatsSidebar = ChatsSidebar(domain: domain);
        final workspace = WorkspaceShell(
          domain: domain,
          selectedChat: selectedChat,
          onExportChat: onExportChat,
          headerMenu: headerMenu,
        );

        if (width >= 1000) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(width: 320, child: chatsSidebar),
              const SizedBox(width: 12),
              Expanded(child: workspace),
            ],
          );
        }

        if (width >= 700) {
          return Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _TelegramNavigationRail(
                domain: domain,
                onOpenChats: () => _openChatsDrawer(context, chatsSidebar),
              ),
              const SizedBox(width: 12),
              Expanded(child: workspace),
            ],
          );
        }

        if (selectedChat == null) {
          return chatsSidebar;
        }

        return WorkspaceShell(
          domain: domain,
          selectedChat: selectedChat,
          onExportChat: onExportChat,
          showMobileBack: true,
          onMobileBack: () => domain.selectChat(null),
          onOpenChats: () => _openChatsDrawer(context, chatsSidebar),
          headerMenu: headerMenu,
        );
      },
    );
  }

  void _openChatsDrawer(BuildContext context, Widget chatsSidebar) {
    showModalBottomSheet<void>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * 0.82,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
            child: chatsSidebar,
          ),
        ),
      ),
    );
  }
}

class ChatsSidebar extends StatelessWidget {
  const ChatsSidebar({super.key, required this.domain});

  final TelegramDomain domain;

  @override
  Widget build(BuildContext context) {
    return Padding(
      key: const ValueKey('telegram-chats-sidebar'),
      padding: const EdgeInsets.fromLTRB(2, 4, 2, 0),
      child: TelegramChatListWidget(
        chats: domain.chats,
        selectedChatId: domain.selectedChatId,
        isLoading: domain.loadingChats,
        error: domain.chatsError,
        onRefresh: () => domain.loadChats(refresh: true),
        onChatTap: (chat) => domain.openChat(chat.id),
      ),
    );
  }
}

class WorkspaceShell extends StatefulWidget {
  const WorkspaceShell({
    super.key,
    required this.domain,
    required this.selectedChat,
    required this.onExportChat,
    this.headerMenu,
    this.showMobileBack = false,
    this.onMobileBack,
    this.onOpenChats,
  });

  final TelegramDomain domain;
  final TelegramChat? selectedChat;
  final ValueChanged<String> onExportChat;
  final Widget? headerMenu;
  final bool showMobileBack;
  final VoidCallback? onMobileBack;
  final VoidCallback? onOpenChats;

  @override
  State<WorkspaceShell> createState() => _WorkspaceShellState();
}

class _WorkspaceShellState extends State<WorkspaceShell>
    with TickerProviderStateMixin {
  TabController? _tabController;
  String? _controllerChatId;
  int _selectedTabIndex = 0;

  @override
  void initState() {
    super.initState();
    _syncTabController();
  }

  @override
  void didUpdateWidget(covariant WorkspaceShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    _syncTabController();
  }

  @override
  void dispose() {
    _tabController?.dispose();
    super.dispose();
  }

  List<TelegramForumTopic> get _topicsForSelectedChat {
    final chat = widget.selectedChat;
    if (chat == null || !chat.isForumChat) return const <TelegramForumTopic>[];
    return widget.domain.topicsForChat(chat.id);
  }

  void _syncTabController() {
    final chat = widget.selectedChat;
    final topics = _topicsForSelectedChat;
    final length = chat?.isForumChat == true ? topics.length : 0;
    final selectedTopicId =
        chat == null ? null : widget.domain.selectedTopicIdForChat(chat.id);
    var nextIndex = 0;
    if (selectedTopicId != null) {
      final index =
          topics.indexWhere((topic) => topic.forumTopicId == selectedTopicId);
      if (index >= 0) nextIndex = index;
    }

    final needsNewController = _tabController == null ||
        _tabController!.length != length ||
        _controllerChatId != chat?.id;
    if (needsNewController) {
      _tabController?.dispose();
      _controllerChatId = chat?.id;
      _selectedTabIndex = length == 0 ? 0 : nextIndex.clamp(0, length - 1);
      if (length == 0) {
        _tabController = null;
      } else {
        _tabController = TabController(
          length: length,
          initialIndex: _selectedTabIndex,
          vsync: this,
        )..addListener(_handleTabChanged);
      }
      return;
    }

    if (_tabController != null &&
        length > 0 &&
        _tabController!.index != nextIndex) {
      _selectedTabIndex = nextIndex;
      _tabController!.animateTo(nextIndex);
    }
  }

  void _handleTabChanged() {
    final controller = _tabController;
    final chat = widget.selectedChat;
    if (controller == null ||
        controller.indexIsChanging ||
        chat == null ||
        !chat.isForumChat) {
      return;
    }
    final topics = _topicsForSelectedChat;
    if (controller.index < 0 || controller.index >= topics.length) return;
    final topic = topics[controller.index];
    _selectedTabIndex = controller.index;
    widget.domain.selectForumTopic(chat.id, topic.forumTopicId);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final chat = widget.selectedChat;
    final phone = MediaQuery.sizeOf(context).width < 700;
    // The conversation canvas is the light-blue workspace itself; a hairline
    // frame separates it from the conversation list (the panel divider).
    final frame = BoxDecoration(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(10),
      border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.6)),
    );
    if (chat == null) {
      return Container(
        key: const ValueKey('telegram-workspace-shell'),
        decoration: frame,
        child: const TelegramChatEmptyState(),
      );
    }

    final topics = _topicsForSelectedChat;
    final selectedTopic = chat.isForumChat
        ? widget.domain.selectedTopicForChat(chat.id) ??
            (topics.isNotEmpty ? topics[_selectedTabIndex] : null)
        : null;
    final isLoadingTopics = widget.domain.isLoadingTopics(chat.id);
    final topicError = widget.domain.topicsErrorForChat(chat.id);

    return Container(
      key: const ValueKey('telegram-workspace-shell'),
      decoration: phone ? const BoxDecoration() : frame,
      clipBehavior: phone ? Clip.none : Clip.antiAlias,
      child: Column(
        children: [
          WorkspaceHeader(
            chat: chat,
            topics: topics,
            tabController: _tabController,
            isLoadingTopics: isLoadingTopics,
            topicError: topicError,
            showMobileBack: widget.showMobileBack,
            onMobileBack: widget.onMobileBack,
            onOpenChats: widget.onOpenChats,
            menu: widget.headerMenu,
            onRefresh: () async {
              if (chat.isForumChat) {
                await widget.domain.loadTopics(chat.id, force: true);
                final topicId = widget.domain.selectedTopicIdForChat(chat.id);
                if (topicId != null) {
                  await widget.domain.loadMessages(
                    chat.id,
                    force: true,
                    forumTopicId: topicId,
                  );
                }
              } else {
                await widget.domain.openChat(chat.id, forceMessages: true);
              }
            },
            onExportChat: () => widget.onExportChat(chat.id),
          ),
          Expanded(
            child: chat.isForumChat
                ? _ForumTopicWorkspaceBody(
                    chat: chat,
                    topic: selectedTopic,
                    topics: topics,
                    isLoadingTopics: isLoadingTopics,
                    topicError: topicError,
                    domain: widget.domain,
                    onExportChat: widget.onExportChat,
                    onRefreshTopics: () =>
                        widget.domain.loadTopics(chat.id, force: true),
                  )
                : TelegramChatView(
                    key: ValueKey('chat:${chat.id}'),
                    chat: chat,
                    domain: widget.domain,
                    showHeader: false,
                    onExportChat: () => widget.onExportChat(chat.id),
                  ),
          ),
        ],
      ),
    );
  }
}

class WorkspaceHeader extends StatelessWidget {
  const WorkspaceHeader({
    super.key,
    required this.chat,
    this.selectedTopic,
    required this.topics,
    required this.tabController,
    required this.isLoadingTopics,
    required this.topicError,
    required this.onRefresh,
    required this.onExportChat,
    this.menu,
    this.showMobileBack = false,
    this.onMobileBack,
    this.onOpenChats,
  });

  final TelegramChat chat;
  // Kept for call-site compatibility; the active topic is already visible in
  // the compact tabs and is intentionally not repeated below the chat name.
  final TelegramForumTopic? selectedTopic;
  final List<TelegramForumTopic> topics;
  final TabController? tabController;
  final bool isLoadingTopics;
  final String? topicError;
  final VoidCallback onRefresh;
  final VoidCallback onExportChat;
  final Widget? menu;
  final bool showMobileBack;
  final VoidCallback? onMobileBack;
  final VoidCallback? onOpenChats;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isCompact = MediaQuery.sizeOf(context).width < 860;
    final phone = MediaQuery.sizeOf(context).width < 700;
    // One compact white header surface, fixed above the message canvas.
    return Material(
      key: const ValueKey('telegram-workspace-header'),
      color: cs.surface,
      elevation: 0,
      child: Container(
        padding: phone
            ? EdgeInsets.fromLTRB(8, 8, 10, chat.isForumChat ? 2 : 8)
            : EdgeInsets.fromLTRB(12, 8, 10, chat.isForumChat ? 6 : 8),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: cs.outlineVariant.withValues(alpha: 0.6),
            ),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                if (showMobileBack)
                  IconButton(
                    tooltip:
                        MaterialLocalizations.of(context).backButtonTooltip,
                    onPressed: onMobileBack,
                    icon: const Icon(Icons.arrow_back_rounded),
                  )
                else if (onOpenChats != null && isCompact)
                  IconButton(
                    tooltip: 'Chats',
                    onPressed: onOpenChats,
                    icon: const Icon(Icons.menu_rounded),
                  ),
                // Same avatar as the selected row in the conversation list.
                TelegramChatAvatar(
                  key: const ValueKey('telegram-header-avatar'),
                  chat: chat,
                  size: phone ? 30 : 32,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Tooltip(
                    message: chat.title,
                    waitDuration: const Duration(milliseconds: 600),
                    child: Text(
                      chat.title,
                      key: const ValueKey('telegram-header-title'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: cs.onSurface,
                          ),
                    ),
                  ),
                ),
                if (!phone) const SizedBox(width: 12),
                if (menu != null) ...[
                  menu!,
                  const SizedBox(width: 8),
                ],
                PopupMenuButton<_TelegramHeaderAction>(
                  tooltip: MaterialLocalizations.of(context).showMenuTooltip,
                  icon: const Icon(Icons.more_vert_rounded),
                  onSelected: (action) {
                    switch (action) {
                      case _TelegramHeaderAction.refresh:
                        onRefresh();
                      case _TelegramHeaderAction.export:
                        onExportChat();
                    }
                  },
                  itemBuilder: (context) => [
                    NavigationPopupMenuItem(
                      value: _TelegramHeaderAction.refresh,
                      enabled: !isLoadingTopics,
                      child:
                          Text(AppLocalizations.of(context)!.telegramRefresh),
                    ),
                    NavigationPopupMenuItem(
                      value: _TelegramHeaderAction.export,
                      child: Text(AppLocalizations.of(context)!.telegramExport),
                    ),
                  ],
                ),
              ],
            ),
            if (chat.isForumChat) ...[
              const SizedBox(height: 6),
              if (topicError != null && topicError!.trim().isNotEmpty)
                _TopicTabsError(message: topicError!, onRetry: onRefresh)
              else
                TopicTabs(
                  topics: topics,
                  controller: tabController,
                  isLoading: isLoadingTopics,
                ),
            ],
          ],
        ),
      ),
    );
  }
}

enum _TelegramHeaderAction { refresh, export }

class TopicTabs extends StatelessWidget {
  const TopicTabs({
    super.key,
    required this.topics,
    required this.controller,
    required this.isLoading,
  });

  final List<TelegramForumTopic> topics;
  final TabController? controller;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final phone = MediaQuery.sizeOf(context).width < 700;
    if (isLoading && topics.isEmpty) {
      return SizedBox(
        height: 36,
        child: Row(
          children: [
            const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            const SizedBox(width: 10),
            Text(
              AppLocalizations.of(context)!.telegramTopics,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: cs.onSurface.withValues(alpha: 0.55),
                  ),
            ),
          ],
        ),
      );
    }
    if (topics.isEmpty || controller == null) {
      return const SizedBox(height: 4);
    }

    return SizedBox(
      key: const ValueKey('telegram-topic-tabs'),
      height: 34,
      child: TabBar(
        controller: controller,
        isScrollable: true,
        tabAlignment: TabAlignment.start,
        indicatorSize:
            phone ? TabBarIndicatorSize.label : TabBarIndicatorSize.tab,
        indicatorColor: phone ? cs.primary : null,
        indicatorWeight: phone ? 3 : 2,
        indicator: phone
            ? null
            : BoxDecoration(
                color: cs.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(8),
              ),
        dividerColor: phone
            ? cs.outlineVariant.withValues(alpha: 0.7)
            : Colors.transparent,
        labelColor: cs.primary,
        unselectedLabelColor: cs.onSurfaceVariant,
        overlayColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.hovered)
              ? cs.primary.withValues(alpha: 0.05)
              : null,
        ),
        labelStyle: phone
            ? Theme.of(context)
                .textTheme
                .labelLarge
                ?.copyWith(fontWeight: FontWeight.w700)
            : const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
        unselectedLabelStyle: phone
            ? Theme.of(context)
                .textTheme
                .labelLarge
                ?.copyWith(fontWeight: FontWeight.w500)
            : const TextStyle(fontWeight: FontWeight.w500, fontSize: 13),
        labelPadding: const EdgeInsets.symmetric(horizontal: 12),
        padding:
            phone ? EdgeInsets.zero : const EdgeInsets.symmetric(vertical: 2),
        tabs: [
          for (final topic in topics)
            Tab(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    topic.isGeneral ? Icons.forum_outlined : Icons.tag_rounded,
                    size: 15,
                  ),
                  const SizedBox(width: 6),
                  Text(topic.displayName),
                  if (topic.unreadCount > 0) ...[
                    const SizedBox(width: 6),
                    _TabCounter(count: topic.unreadCount),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _TabCounter extends StatelessWidget {
  const _TabCounter({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
      decoration: BoxDecoration(
        color: cs.primary,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        '$count',
        style: TextStyle(
          color: cs.onPrimary,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _ForumTopicWorkspaceBody extends StatelessWidget {
  const _ForumTopicWorkspaceBody({
    required this.chat,
    required this.topic,
    required this.topics,
    required this.isLoadingTopics,
    required this.topicError,
    required this.domain,
    required this.onExportChat,
    required this.onRefreshTopics,
  });

  final TelegramChat chat;
  final TelegramForumTopic? topic;
  final List<TelegramForumTopic> topics;
  final bool isLoadingTopics;
  final String? topicError;
  final TelegramDomain domain;
  final ValueChanged<String> onExportChat;
  final VoidCallback onRefreshTopics;

  @override
  Widget build(BuildContext context) {
    if (topicError != null && topicError!.trim().isNotEmpty && topics.isEmpty) {
      return _ForumTopicStateMessage(
        icon: Icons.error_outline_rounded,
        title: 'No se pudieron cargar los temas',
        message: topicError!,
        actionLabel: AppLocalizations.of(context)!.telegramRetry,
        onAction: onRefreshTopics,
      );
    }
    if (isLoadingTopics && topics.isEmpty) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2.4));
    }
    if (topic == null) {
      return _ForumTopicStateMessage(
        icon: Icons.forum_outlined,
        title: 'Sin temas disponibles',
        message:
            'Este chat no tiene temas visibles todavía. Actualiza para comprobar si hay nuevos temas.',
        actionLabel: AppLocalizations.of(context)!.telegramRefresh,
        onAction: onRefreshTopics,
      );
    }

    final activeTopic = topic!;
    return TelegramChatView(
      key: ValueKey('chat:${chat.id}:topic:${activeTopic.forumTopicId}'),
      chat: chat,
      forumTopic: activeTopic,
      domain: domain,
      showHeader: false,
      onExportChat: () => onExportChat(chat.id),
    );
  }
}

class _ForumTopicStateMessage extends StatelessWidget {
  const _ForumTopicStateMessage({
    required this.icon,
    required this.title,
    required this.message,
    required this.actionLabel,
    required this.onAction,
  });

  final IconData icon;
  final String title;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 360),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 42, color: cs.onSurface.withValues(alpha: 0.28)),
            const SizedBox(height: 14),
            Text(
              title,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
            const SizedBox(height: 6),
            Text(
              message,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: cs.onSurface.withValues(alpha: 0.56),
                  ),
            ),
            const SizedBox(height: 16),
            FilledButton.tonal(
              onPressed: onAction,
              child: Text(actionLabel),
            ),
          ],
        ),
      ),
    );
  }
}

class _TelegramNavigationRail extends StatelessWidget {
  const _TelegramNavigationRail({
    required this.domain,
    required this.onOpenChats,
  });

  final TelegramDomain domain;
  final VoidCallback onOpenChats;

  @override
  Widget build(BuildContext context) {
    return NavigationRail(
      selectedIndex: 0,
      minWidth: 64,
      labelType: NavigationRailLabelType.none,
      destinations: [
        NavigationRailDestination(
          icon: IconButton(
            tooltip: 'Chats',
            onPressed: onOpenChats,
            icon: const Icon(Icons.chat_bubble_outline_rounded),
          ),
          selectedIcon: IconButton.filledTonal(
            tooltip: 'Chats',
            onPressed: onOpenChats,
            icon: const Icon(Icons.chat_bubble_rounded),
          ),
          label: const Text('Chats'),
        ),
      ],
    );
  }
}

class _TopicTabsError extends StatelessWidget {
  const _TopicTabsError({
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: cs.errorContainer.withValues(alpha: 0.45),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline_rounded, size: 16, color: cs.error),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
          TextButton(
            onPressed: onRetry,
            child: Text(AppLocalizations.of(context)!.telegramRetry),
          ),
        ],
      ),
    );
  }
}

/// Exports management tab
class _ExportsTab extends StatefulWidget {
  const _ExportsTab({
    required this.domain,
    required this.onPoll,
    this.initialChatId,
  });

  final TelegramDomain domain;
  final VoidCallback onPoll;
  final String? initialChatId;

  @override
  State<_ExportsTab> createState() => _ExportsTabState();
}

class _ExportsTabState extends State<_ExportsTab> {
  @override
  Widget build(BuildContext context) {
    final domain = widget.domain;

    if (domain.currentExport == null) {
      // Show export form
      return TelegramExportFormWidget(
        accountId: domain.account!.id,
        chats: domain.chats,
        initialChatId: widget.initialChatId,
        isLoading: domain.creatingExport,
        error: domain.exportError,
        onSubmit: (request) async {
          await domain.createExport(request);
          widget.onPoll();
        },
      );
    } else {
      // Show export progress
      return TelegramExportProgressWidget(
        export: domain.currentExport!,
        isCancelling: domain.pollingExport,
        onCancel: () => domain.cancelExport(domain.currentExport!.id),
        onDownload: () {
          final url = domain.currentExport!.downloadUrl;
          if (url != null) {
            // Handle download
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('Download link: $url')),
            );
          }
        },
      );
    }
  }
}
