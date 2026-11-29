import 'package:flutter/material.dart';
import 'package:hexora/presentation/screens/settings/dialogs/logout_dialog.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/services/auth/auth_provider.dart';
import 'package:hexora/services/auth/auth_service.dart';
import 'package:hexora/services/auth/exceptions/auth_exceptions.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/workspace/sections/members/presentation/widgets/common/section_header.dart';
import 'package:hexora/presentation/screens/settings/dialogs/change_password_dialog.dart';
import 'package:hexora/presentation/screens/settings/dialogs/change_username_dialog.dart';
import 'package:hexora/presentation/screens/settings/widgets/account_section.dart';
import 'package:hexora/presentation/screens/settings/widgets/contact_section.dart';
import 'package:hexora/presentation/screens/settings/widgets/language_sheet.dart';
import 'package:hexora/presentation/screens/settings/widgets/preferences_section.dart';
import 'package:hexora/presentation/screens/settings/widgets/nav_tile.dart';
import 'package:hexora/presentation/screens/settings/widgets/section_card.dart';
import 'package:hexora/presentation/screens/preferences/user_preferences_screen.dart';
import 'package:hexora/presentation/screens/settings/screens/billing_settings_screen.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_navigation.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/state/locale_provider.dart';
import 'package:hexora/theme/theme_provider.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

class Settings extends StatefulWidget {
  const Settings({super.key});

  @override
  State<Settings> createState() => _SettingsState();
}

class _SettingsState extends State<Settings> {
  late User? currentUser;
  String userName = "";
  static const String _appVersion = '1.0.0';
  bool _autoStatementImportLoading = false;
  bool _showPreferences = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    currentUser = authProvider.currentUser;
    if (currentUser != null) {
      userName = currentUser!.userName;
    }
  }

  // ===== Actions =====

  Future<bool> _changePassword(
    String currentPassword,
    String newPassword,
    String confirmPassword,
  ) async {
    final loc = AppLocalizations.of(context)!;
    final authProvider = Provider.of<AuthProvider>(context, listen: false);

    try {
      final current = currentPassword.trim();
      final next = newPassword.trim();
      final confirm = confirmPassword.trim();
      if (current.isEmpty || next.isEmpty) {
        _snack('Current password and new password are required.');
        return false;
      }
      if (next.length < 8) {
        _snack('New password must be at least 8 characters');
        return false;
      }
      if (current == next) {
        _snack('New password must be different from current password');
        return false;
      }
      if (next != confirm) {
        _snack(loc.passwordNotMatch);
        return false;
      }

      await authProvider.changePassword(
        current,
        next,
        confirm,
      );

      _snack('Password changed successfully.');
      return true;
    } on CurrentPasswordMismatchException {
      _snack('Current password is incorrect.');
    } on PasswordMismatchException {
      _snack(loc.passwordNotMatch);
    } on ChangePasswordValidationException catch (e) {
      _snack(e.message);
    } on UserNotSignedInException {
      _snack(loc.userNotSignedIn);
    } catch (_) {
      _snack('Failed to change password. Please try again.');
    }
    return false;
  }

  Future<String?> _changeUsername(String newUsername) async {
    final loc = AppLocalizations.of(context)!;
    try {
      if (!RegExp(r'^[a-zA-Z0-9_]+$').hasMatch(newUsername)) {
        return loc.errorUnwantedCharactersUsername;
      }
      if (newUsername.length < 6 || newUsername.length > 10) {
        return loc.errorUsernameLength;
      }
      setState(() => userName = newUsername);
      return null;
    } catch (_) {
      return loc.errorChangingUsername;
    }
  }

  Future<void> _confirmLogout() async {
    final confirmed = await showLogoutDialog(context);
    if (!mounted || confirmed != true) return;
    await _logout();
  }

  Future<void> _logout() async {
    final auth = context.read<AuthService>();
    try {
      await auth.logOut();
    } catch (_) {}
    if (!mounted) return;
    Navigator.of(context).pushNamedAndRemoveUntil(
      AppRoutes.loginRoute,
      (_) => false,
    );
  }

  void _openLanguageSheet() => showLanguageSheet(context);

  void _snack(String text) {
    if (!mounted) return;
    final cs = Theme.of(context).colorScheme;
    final bodyS = AppTypography.of(context).bodySmall;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      backgroundColor: cs.inverseSurface,
      content: Text(text, style: bodyS.copyWith(color: cs.onInverseSurface)),
    ));
  }

  Future<void> _email(String address) async {
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final uri = Uri(scheme: 'mailto', path: address);
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (opened || !mounted) return;
    _snack(isEs
        ? 'No se pudo abrir la aplicación de correo.'
        : 'Could not open the email application.');
  }

  Future<void> _toggleAutoStatementImport(bool enabled) async {
    final loc = AppLocalizations.of(context)!;
    if (_autoStatementImportLoading) return;
    setState(() => _autoStatementImportLoading = true);
    try {
      await context.read<AuthProvider>().setAutoStatementImportEnabled(enabled);
    } catch (_) {
      _snack(loc.autoStatementImportUpdateFailed);
    } finally {
      if (mounted) {
        setState(() => _autoStatementImportLoading = false);
      }
    }
  }

  // ===== UI =====

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final typography = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;

    return Consumer2<ThemeModeProvider, AuthProvider>(
      builder: (_, themeModeProv, authProvider, __) => Scaffold(
        appBar: AppBar(
          backgroundColor: cs.surface,
          iconTheme: IconThemeData(color: cs.onSurface),
          leading: _showPreferences
              ? IconButton(
                  tooltip: MaterialLocalizations.of(context).backButtonTooltip,
                  onPressed: () => setState(() => _showPreferences = false),
                  icon: const Icon(Icons.arrow_back_rounded),
                )
              : null,
          title: Row(
            children: [
              Text(
                loc.settings,
                style: typography.titleLarge.copyWith(
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface,
                ),
              ),
              if (_showPreferences) ...[
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: Text(
                    '/',
                    style: typography.bodyLarge.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ),
                Text(
                  loc.preferencesTitle,
                  style: typography.bodyLarge.copyWith(
                    fontWeight: FontWeight.w600,
                    color: cs.onSurfaceVariant,
                  ),
                ),
              ],
            ],
          ),
        ),
        backgroundColor: theme.scaffoldBackgroundColor,
        body: _showPreferences
            ? const UserPreferencesView(
                maxWidth: 900,
                padding: EdgeInsets.fromLTRB(16, 12, 16, 24),
              )
            : ListView(
                key: const PageStorageKey<String>('settings-main-content'),
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                children: [
                  _ProfileHeroCard(
                    userName: userName,
                    photoUrl: authProvider.currentUser?.photoUrl,
                  ),
                  const SizedBox(height: 24),
                  SectionHeader(
                    title: loc.accountSectionTitle,
                    textStyle: typography.bodyLarge.copyWith(
                      fontWeight: FontWeight.w700,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  SectionCard(
                    child: AccountSection(
                      userName: userName,
                      onEditUsername: () async {
                        final successMessage = loc.successChangingUsername;
                        final newName = await showChangeUsernameDialog(context);
                        if (newName == null) return;
                        final err = await _changeUsername(newName);
                        _snack(err ?? successMessage);
                      },
                      onEditProfile: () =>
                          Navigator.pushNamed(context, AppRoutes.profile),
                      onChangePassword: () async {
                        final result = await showChangePasswordDialog(context);
                        if (result == null) return;
                        await _changePassword(
                            result.current, result.newPass, result.confirm);
                      },
                      onLogout: _confirmLogout,
                    ),
                  ),
                  const SizedBox(height: 20),
                  SectionHeader(
                    title: Localizations.localeOf(context).languageCode == 'es'
                        ? 'Empresa'
                        : 'Business',
                    textStyle: typography.bodyLarge.copyWith(
                      fontWeight: FontWeight.w700,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  SectionCard(
                    child: Column(
                      children: [
                        NavTile(
                          leading: Icon(Icons.receipt_long_outlined,
                              color: cs.primary, size: 20),
                          iconBgColor: cs.primary.withValues(alpha: 0.12),
                          title: Localizations.localeOf(context).languageCode ==
                                  'es'
                              ? 'Facturación'
                              : 'Billing',
                          subtitle:
                              Localizations.localeOf(context).languageCode ==
                                      'es'
                                  ? 'Idioma predeterminado de las facturas'
                                  : 'Default invoice language',
                          onTap: () {
                            final group =
                                context.read<GroupDomain?>()?.currentGroup;
                            if (group == null) {
                              _snack(Localizations.localeOf(context)
                                          .languageCode ==
                                      'es'
                                  ? 'Selecciona una empresa primero.'
                                  : 'Select a business first.');
                              return;
                            }
                            Navigator.of(context).push(MaterialPageRoute<void>(
                              builder: (_) =>
                                  BillingSettingsScreen(groupId: group.id),
                            ));
                          },
                        ),
                        Divider(
                          height: 0,
                          indent: 63,
                          color: cs.outlineVariant.withValues(alpha: 0.4),
                        ),
                        NavTile(
                          leading: Icon(Icons.workspace_premium_rounded,
                              color: cs.primary, size: 20),
                          iconBgColor: cs.primary.withValues(alpha: 0.12),
                          title: Localizations.localeOf(context).languageCode ==
                                  'es'
                              ? 'Planes y Premium'
                              : 'Plans and Premium',
                          subtitle:
                              Localizations.localeOf(context).languageCode ==
                                      'es'
                                  ? 'Primer año gratis y funciones Premium'
                                  : 'Free first year and Premium features',
                          onTap: () {
                            final group =
                                context.read<GroupDomain?>()?.currentGroup;
                            if (group == null) {
                              _snack(Localizations.localeOf(context)
                                          .languageCode ==
                                      'es'
                                  ? 'Selecciona una empresa primero.'
                                  : 'Select a business first.');
                              return;
                            }
                            openPremiumPlans(context, group: group);
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  SectionHeader(
                    title: loc.preferencesSectionTitle,
                    textStyle: typography.bodyLarge.copyWith(
                      fontWeight: FontWeight.w700,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  SectionCard(
                    child: PreferencesSection(
                      isDark: themeModeProv.mode == ThemeMode.dark,
                      onToggleDark: () => themeModeProv.toggleLightDark(),
                      languageName: _languageName(context),
                      onChangeLanguage: _openLanguageSheet,
                      showDisplayPreferences: false,
                      onOpenPreferences: () =>
                          setState(() => _showPreferences = true),
                      autoStatementImportEnabled: authProvider
                              .currentUser?.autoStatementImportEnabled ??
                          false,
                      autoStatementImportBusy: _autoStatementImportLoading,
                      onToggleAutoStatementImport: _toggleAutoStatementImport,
                    ),
                  ),
                  const SizedBox(height: 20),
                  SectionHeader(
                    title: Localizations.localeOf(context).languageCode == 'es'
                        ? 'Experimentos'
                        : 'Experiments',
                    textStyle: typography.bodyLarge.copyWith(
                      fontWeight: FontWeight.w700,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  SectionCard(
                    child: NavTile(
                      leading: Icon(Icons.dashboard_customize_outlined,
                          color: cs.primary, size: 20),
                      iconBgColor: cs.primary.withValues(alpha: 0.12),
                      title:
                          Localizations.localeOf(context).languageCode == 'es'
                              ? 'Vista previa del panel'
                              : 'Dashboard preview',
                      subtitle:
                          Localizations.localeOf(context).languageCode == 'es'
                              ? 'Nuevo diseño del inicio (experimental)'
                              : 'New home design (experimental)',
                      onTap: () => Navigator.pushNamed(
                          context, AppRoutes.dashboardPreview),
                    ),
                  ),
                  const SizedBox(height: 20),
                  SectionHeader(
                    title: Localizations.localeOf(context).languageCode == 'es'
                        ? 'Contactar con Hexora'
                        : 'Contact Hexora',
                    textStyle: typography.bodyLarge.copyWith(
                      fontWeight: FontWeight.w700,
                      color: theme.colorScheme.onSurface,
                    ),
                  ),
                  SectionCard(
                    child: ContactSection(
                      isSpanish:
                          Localizations.localeOf(context).languageCode == 'es',
                      onEmail: _email,
                      onNews: () => Navigator.of(context)
                          .pushNamed(AppRoutes.announcements),
                    ),
                  ),
                  const SizedBox(height: 24),
                  Text(
                    '${loc.appVersionLabel}: $_appVersion',
                    style: typography.caption
                        .copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
      ),
    );
  }

  String _languageName(BuildContext context) {
    final lp = Provider.of<LocaleProvider>(context, listen: false);
    return lp.locale.languageCode == 'es' ? 'Español' : 'English';
  }
}

class _ProfileHeroCard extends StatelessWidget {
  const _ProfileHeroCard({
    required this.userName,
    required this.photoUrl,
  });

  final String userName;
  final String? photoUrl;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);

    final initial = userName.isNotEmpty ? userName[0].toUpperCase() : '?';
    final imageUrl = photoUrl?.trim() ?? '';

    Widget fallbackInitial() => Center(
          child: Text(
            initial,
            style: t.titleLarge.copyWith(
              color: cs.onPrimary,
              fontWeight: FontWeight.w800,
              fontSize: 20,
            ),
          ),
        );

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.45)),
        boxShadow: [
          BoxShadow(
            color: cs.shadow.withValues(alpha: 0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 50,
            height: 50,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: cs.primary,
              boxShadow: [
                BoxShadow(
                  color: cs.primary.withValues(alpha: 0.25),
                  blurRadius: 8,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: ClipOval(
              child: imageUrl.isEmpty
                  ? fallbackInitial()
                  : Image.network(
                      imageUrl,
                      width: 50,
                      height: 50,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => fallbackInitial(),
                    ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  userName,
                  style: t.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: cs.primary.withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    'Hexora',
                    style: t.caption.copyWith(
                      color: cs.primary,
                      fontWeight: FontWeight.w600,
                      fontSize: 11,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
