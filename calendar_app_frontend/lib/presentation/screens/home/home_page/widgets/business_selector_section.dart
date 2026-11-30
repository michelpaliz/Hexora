import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'home_quick_guide.dart';
import 'package:provider/provider.dart';

import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/create_edit/models/create_group_data.dart';
import 'package:hexora/presentation/screens/calendar/screens/group/show-groups/group_screen/widgets/group_list_placeholders.dart';
import 'package:hexora/presentation/shared/widgets/avatars/avatar_utils.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:hexora/theme/typography/typography_extension.dart';

/// Business ("negocio") selector shown on the home screen, below the greeting
/// hero. Presents a titled header, a search + filter toolbar, and a responsive
/// grid of rich business cards, mirroring the product design mockup.
///
/// Data is sourced exactly like [GroupListSection]
/// (`UserDomain` + `GroupDomain.watchGroupsForUser`). Favorites are saved as
/// account preferences and follow the user across devices.
class BusinessSelectorSection extends StatefulWidget {
  const BusinessSelectorSection({super.key, this.showHelp = true});

  final bool showHelp;

  @override
  State<BusinessSelectorSection> createState() =>
      _BusinessSelectorSectionState();
}

/// Below this section width the selector switches to its phone layout.
const double kBusinessSelectorCompactWidth = 600;

enum _BusinessFilter { todos, activos, favoritos }

class _BusinessSelectorSectionState extends State<BusinessSelectorSection> {
  final _searchCtrl = TextEditingController();
  _BusinessFilter _filter = _BusinessFilter.todos;
  String _query = '';

  /// Phone-width layout: denser header, one-row toolbar and horizontal cards.
  bool _compact = false;

  @override
  void initState() {
    super.initState();
    _searchCtrl.addListener(() {
      final next = _searchCtrl.text.trim().toLowerCase();
      if (next != _query) setState(() => _query = next);
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Set<String> get _favorites =>
      context.read<UserPreferencesProvider>().favoriteBusinessIds;

  Future<void> _toggleFavorite(String groupId) =>
      context.read<UserPreferencesProvider>().toggleFavoriteBusiness(groupId);

  bool get _isSpanish => Localizations.localeOf(context).languageCode == 'es';

  Future<void> _openCreateGroup() => openHomeCreateBusiness(context);

  Future<void> _openGroup(GroupDomain groupDomain, Group group) async {
    groupDomain.currentGroup = group;
    await Navigator.pushNamed(
      context,
      AppRoutes.groupDashboard,
      arguments: group,
    );
  }

  @override
  Widget build(BuildContext context) {
    context.watch<UserPreferencesProvider>();
    final userDomain = context.watch<UserDomain>();
    final groupDomain = context.watch<GroupDomain>();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: LayoutBuilder(builder: (context, constraints) {
        _compact = constraints.maxWidth < kBusinessSelectorCompactWidth;
        return _body(userDomain, groupDomain);
      }),
    );
  }

  Widget _body(UserDomain userDomain, GroupDomain groupDomain) {
    return ValueListenableBuilder<User?>(
      valueListenable: userDomain.currentUserNotifier,
      builder: (context, user, _) {
        if (user == null) {
          return const Padding(
            padding: EdgeInsets.symmetric(vertical: 40),
            child: Center(child: CircularProgressIndicator()),
          );
        }

        return StreamBuilder<List<Group>>(
          key: ValueKey('business-selector-${user.id}'),
          stream: groupDomain.watchGroupsForUser(user.id),
          builder: (context, snapshot) {
            final all = snapshot.data ?? const <Group>[];
            final hasCached = all.isNotEmpty;

            Widget content;
            if (groupDomain.groupsLoadError != null && !hasCached) {
              content = _errorState(userDomain, groupDomain);
            } else if (!hasCached &&
                (groupDomain.groupsLoading ||
                    snapshot.connectionState == ConnectionState.waiting)) {
              content = const Padding(
                padding: EdgeInsets.symmetric(vertical: 40),
                child: Center(child: CircularProgressIndicator()),
              );
            } else if (snapshot.hasError) {
              content = ErrorText('Error: ${snapshot.error}');
            } else {
              content = _loaded(all, user, groupDomain);
            }

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _header(),
                SizedBox(height: _compact ? 10 : 14),
                content,
              ],
            );
          },
        );
      },
    );
  }

  Widget _errorState(UserDomain userDomain, GroupDomain groupDomain) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ErrorText(_isSpanish
            ? 'No se pudieron cargar los negocios.'
            : 'Businesses could not be loaded.'),
        TextButton.icon(
          onPressed: () => groupDomain.refreshGroupsForCurrentUser(userDomain),
          icon: const Icon(Icons.refresh_rounded, size: 18),
          label: Text(_isSpanish ? 'Reintentar' : 'Retry'),
        ),
      ],
    );
  }

  Widget _loaded(List<Group> all, User user, GroupDomain groupDomain) {
    final cs = Theme.of(context).colorScheme;

    final activosCount = all.where((g) => g.hasCalendar).length;
    final favCount = all.where((g) => _favorites.contains(g.id)).length;
    final ownedCount = all.where((g) => g.ownerId == user.id).length;

    Iterable<Group> filtered = all;
    if (_query.isNotEmpty) {
      filtered = filtered.where((g) => g.name.toLowerCase().contains(_query));
    }
    switch (_filter) {
      case _BusinessFilter.activos:
        filtered = filtered.where((g) => g.hasCalendar);
        break;
      case _BusinessFilter.favoritos:
        filtered = filtered.where((g) => _favorites.contains(g.id));
        break;
      case _BusinessFilter.todos:
        break;
    }
    final groups = filtered.toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _toolbar(all.length, activosCount, favCount, ownedCount),
        SizedBox(height: _compact ? 12 : 16),
        if (groups.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 28),
            child: NoGroupsText(
              _query.isNotEmpty || _filter != _BusinessFilter.todos
                  ? (_isSpanish
                      ? 'No hay negocios que coincidan.'
                      : 'No matching businesses.')
                  : (_isSpanish
                      ? 'Aún no tienes negocios.'
                      : 'You have no businesses yet.'),
            ),
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final w = constraints.maxWidth;
              final columns = w >= 1000 ? 3 : (w >= 640 ? 2 : 1);
              final spacing = _compact ? 10.0 : 14.0;
              final cardWidth = (w - (columns - 1) * spacing) / columns;
              return Wrap(
                spacing: spacing,
                runSpacing: spacing,
                children: [
                  for (final group in groups)
                    SizedBox(
                      width: cardWidth,
                      child: _BusinessCard(
                        group: group,
                        isSelected: groupDomain.currentGroup?.id == group.id,
                        isFavorite: _favorites.contains(group.id),
                        isPrincipal: group.ownerId == user.id,
                        isSpanish: _isSpanish,
                        compact: _compact,
                        onToggleFavorite: () => _toggleFavorite(group.id),
                        onOpen: () => _openGroup(groupDomain, group),
                      ),
                    ),
                ],
              );
            },
          ),
        if (widget.showHelp) ...[
          const SizedBox(height: 18),
          _helpBanner(cs),
        ],
      ],
    );
  }

  // ── Header ───────────────────────────────────────────────────────────────
  Widget _header() {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Container(
          width: _compact ? 36 : 42,
          height: _compact ? 36 : 42,
          decoration: BoxDecoration(
            color: cs.primary.withValues(alpha: 0.10),
            borderRadius: BorderRadius.circular(_compact ? 10 : 12),
          ),
          child: Icon(Icons.layers_rounded,
              size: _compact ? 20 : 22, color: cs.primary),
        ),
        SizedBox(width: _compact ? 10 : 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                _isSpanish ? 'Selecciona un negocio' : 'Select a business',
                style: t.titleLarge.copyWith(
                  fontWeight: FontWeight.w800,
                  fontSize: _compact ? 19 : 22,
                  letterSpacing: -0.4,
                  color: cs.onSurface,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 1),
              Text(
                _isSpanish
                    ? 'Elige el negocio con el que quieres trabajar.'
                    : 'Choose the business you want to work with.',
                style: t.bodySmall.copyWith(
                  color: cs.onSurfaceVariant,
                  fontSize: _compact ? 12.5 : 13,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ],
    );
  }

  // ── Toolbar (search · filters · create) ────────────────────────────────────
  Widget _toolbar(
    int totalCount,
    int activosCount,
    int favCount,
    int ownedCount,
  ) {
    final cs = Theme.of(context).colorScheme;
    const ownedLimit = 3;
    final reachedOwnedLimit = ownedCount >= ownedLimit;

    final search = ConstrainedBox(
      constraints: _compact
          ? const BoxConstraints()
          : const BoxConstraints(minWidth: 220, maxWidth: 420),
      child: TextField(
        key: const ValueKey('business-selector-search'),
        controller: _searchCtrl,
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          isDense: true,
          prefixIcon: const Icon(Icons.search, size: 20),
          hintText: _isSpanish
              ? 'Buscar negocio por nombre…'
              : 'Search business by name…',
          filled: true,
          fillColor: cs.surfaceContainerHighest.withValues(alpha: 0.4),
          contentPadding: EdgeInsets.symmetric(
              horizontal: 12, vertical: _compact ? 11 : 12),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: BorderSide(
              color: cs.outlineVariant.withValues(alpha: 0.6),
            ),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: BorderSide(
              color: cs.outlineVariant.withValues(alpha: 0.6),
            ),
          ),
          suffixIcon: _query.isEmpty
              ? null
              : IconButton(
                  icon: const Icon(Icons.close_rounded, size: 18),
                  onPressed: () => _searchCtrl.clear(),
                  tooltip: _isSpanish ? 'Limpiar' : 'Clear',
                ),
        ),
      ),
    );

    final filterChips = [
      _filterChip(
        label: _isSpanish ? 'Todos' : 'All',
        count: totalCount,
        value: _BusinessFilter.todos,
        icon: Icons.layers_outlined,
      ),
      _filterChip(
        label: _isSpanish ? 'Activos' : 'Active',
        count: activosCount,
        value: _BusinessFilter.activos,
        icon: Icons.bolt_outlined,
      ),
      _filterChip(
        label: _isSpanish ? 'Favoritos' : 'Favorites',
        count: favCount,
        value: _BusinessFilter.favoritos,
        icon: Icons.star_border_rounded,
      ),
    ];
    final filters = Wrap(spacing: 8, children: filterChips);

    final createTooltip = reachedOwnedLimit
        ? (_isSpanish
            ? 'Has alcanzado el límite de $ownedLimit negocios propios.'
            : 'You have reached the limit of $ownedLimit owned businesses.')
        : (_isSpanish
            ? '$ownedCount de $ownedLimit negocios propios'
            : '$ownedCount of $ownedLimit owned businesses');
    final createLabel = reachedOwnedLimit
        ? (_isSpanish ? 'Límite 3/3' : 'Limit 3/3')
        : (_isSpanish ? 'Crear negocio' : 'Create business');

    if (_compact) {
      // Phones: search and a compact create button share one row, and the
      // filters stay on a single line that scrolls if the screen is tiny.
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(children: [
            Expanded(child: search),
            const SizedBox(width: 8),
            Tooltip(
              message: createTooltip,
              child: Semantics(
                button: true,
                label: createLabel,
                excludeSemantics: true,
                child: IconButton.filled(
                  key: const ValueKey('business-selector-create'),
                  onPressed: reachedOwnedLimit ? null : _openCreateGroup,
                  icon: Icon(reachedOwnedLimit
                      ? Icons.lock_outline_rounded
                      : Icons.add_rounded),
                  style: IconButton.styleFrom(
                    fixedSize: const Size(46, 46),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12)),
                  ),
                ),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          SingleChildScrollView(
            key: const ValueKey('business-selector-filters'),
            scrollDirection: Axis.horizontal,
            child: Row(children: [
              for (var i = 0; i < filterChips.length; i++) ...[
                if (i > 0) const SizedBox(width: 6),
                filterChips[i],
              ],
            ]),
          ),
        ],
      );
    }

    final createBtn = Tooltip(
      message: createTooltip,
      child: FilledButton.icon(
        onPressed: reachedOwnedLimit ? null : _openCreateGroup,
        icon: Icon(
          reachedOwnedLimit ? Icons.lock_outline_rounded : Icons.add_rounded,
          size: 18,
        ),
        label: Text(createLabel),
        style: FilledButton.styleFrom(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      ),
    );

    return Wrap(
      spacing: 12,
      runSpacing: 10,
      crossAxisAlignment: WrapCrossAlignment.center,
      alignment: WrapAlignment.spaceBetween,
      children: [
        search,
        Wrap(
          spacing: 12,
          runSpacing: 10,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [filters, createBtn],
        ),
      ],
    );
  }

  Widget _filterChip({
    required String label,
    required int count,
    required _BusinessFilter value,
    required IconData icon,
  }) {
    final cs = Theme.of(context).colorScheme;
    final selected = _filter == value;
    return ChoiceChip(
      selected: selected,
      onSelected: (_) => setState(() => _filter = value),
      showCheckmark: false,
      avatar: Icon(
        icon,
        size: _compact ? 14 : 16,
        color: selected ? cs.onPrimary : cs.onSurfaceVariant,
      ),
      label: Text('$label ($count)'),
      // Compact chips keep the 48px tap target through materialTapTargetSize.
      visualDensity: _compact ? VisualDensity.compact : null,
      padding: _compact ? const EdgeInsets.symmetric(horizontal: 6) : null,
      labelPadding: _compact ? const EdgeInsets.only(left: 2, right: 4) : null,
      labelStyle: TextStyle(
        fontSize: _compact ? 12 : 13,
        fontWeight: FontWeight.w600,
        color: selected ? cs.onPrimary : cs.onSurfaceVariant,
      ),
      selectedColor: cs.primary,
      backgroundColor: cs.surfaceContainerHighest.withValues(alpha: 0.4),
      side: BorderSide(
        color: selected ? cs.primary : cs.outlineVariant.withValues(alpha: 0.6),
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
    );
  }

  // ── Help banner ────────────────────────────────────────────────────────────
  Widget _helpBanner(ColorScheme cs) {
    final t = AppTypography.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      decoration: BoxDecoration(
        color: cs.primary.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: cs.primary.withValues(alpha: 0.14)),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: cs.primary.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child:
                Icon(Icons.info_outline_rounded, size: 20, color: cs.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _isSpanish ? '¿Necesitas ayuda?' : 'Need help?',
                  style: t.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                    color: cs.onSurface,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  _isSpanish
                      ? 'Puedes crear un nuevo negocio, gestionar los existentes o consultar la documentación.'
                      : 'You can create a new business, manage existing ones, or check the documentation.',
                  style: t.caption.copyWith(
                    color: cs.onSurfaceVariant,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          OutlinedButton.icon(
            onPressed: () => showHomeQuickGuide(context),
            icon: const Icon(Icons.menu_book_outlined, size: 16),
            label: Text(_isSpanish ? 'Ver guía rápida' : 'Quick guide'),
            style: OutlinedButton.styleFrom(
              foregroundColor: cs.primary,
              side: BorderSide(color: cs.primary.withValues(alpha: 0.4)),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Business card ────────────────────────────────────────────────────────────

class _BusinessCard extends StatefulWidget {
  const _BusinessCard({
    required this.group,
    required this.isSelected,
    required this.isFavorite,
    required this.isPrincipal,
    required this.isSpanish,
    this.compact = false,
    required this.onToggleFavorite,
    required this.onOpen,
  });

  final bool compact;
  final Group group;
  final bool isSelected;
  final bool isFavorite;
  final bool isPrincipal;
  final bool isSpanish;
  final VoidCallback onToggleFavorite;
  final Future<void> Function() onOpen;

  @override
  State<_BusinessCard> createState() => _BusinessCardState();
}

class _BusinessCardState extends State<_BusinessCard> {
  bool _hovering = false;
  bool _opening = false;

  /// Stable, per-group placeholder document count. There is no backend field
  /// for this yet, so it is derived deterministically from the group id so it
  /// does not flicker on rebuilds.
  int get _docCountPlaceholder => (widget.group.id.hashCode.abs() % 18) + 2;

  Future<void> _handleOpen() async {
    if (_opening) return;
    setState(() => _opening = true);
    try {
      await widget.onOpen();
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final group = widget.group;
    final es = widget.isSpanish;
    final selected = widget.isSelected;

    final services = group.description.trim();

    return MouseRegion(
      onEnter: (_) => setState(() => _hovering = true),
      onExit: (_) => setState(() => _hovering = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        curve: Curves.easeOutCubic,
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: selected
                ? cs.primary
                : _hovering
                    ? cs.primary.withValues(alpha: 0.32)
                    : cs.outlineVariant.withValues(alpha: 0.4),
            width: selected ? 1.6 : 1,
          ),
          gradient: selected
              ? LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    cs.surface,
                    cs.primaryContainer.withValues(alpha: 0.18),
                  ],
                )
              : null,
          boxShadow: [
            BoxShadow(
              color: cs.shadow.withValues(
                  alpha: _hovering ? 0.10 : (widget.compact ? 0.025 : 0.04)),
              blurRadius: _hovering ? 14 : (widget.compact ? 6 : 10),
              offset: Offset(0, _hovering ? 5 : (widget.compact ? 2 : 3)),
            ),
          ],
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: _opening ? null : _handleOpen,
            child: widget.compact
                ? _compactContent(context, cs, t)
                : Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Thumbnail + favourite star
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                boxShadow: [
                                  BoxShadow(
                                    color: cs.shadow.withValues(alpha: 0.12),
                                    blurRadius: 8,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(14),
                                child: SizedBox(
                                  width: 56,
                                  height: 56,
                                  child: AvatarUtils.groupAvatar(
                                    context,
                                    group.displayPhotoUrl,
                                    radius: 28,
                                  ),
                                ),
                              ),
                            ),
                            const Spacer(),
                            IconButton(
                              visualDensity: VisualDensity.compact,
                              tooltip: widget.isFavorite
                                  ? (es
                                      ? 'Quitar de favoritos'
                                      : 'Remove favourite')
                                  : (es ? 'Marcar favorito' : 'Mark favourite'),
                              onPressed: widget.onToggleFavorite,
                              icon: Icon(
                                widget.isFavorite
                                    ? Icons.star_rounded
                                    : Icons.star_border_rounded,
                                size: 22,
                                color: widget.isFavorite
                                    ? const Color(0xFFF5B301)
                                    : cs.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        // Name + selected check
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                group.name,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: t.bodyLarge.copyWith(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  height: 1.15,
                                  letterSpacing: -0.2,
                                  color: cs.onSurface,
                                ),
                              ),
                            ),
                            if (selected) ...[
                              const SizedBox(width: 8),
                              Container(
                                width: 24,
                                height: 24,
                                decoration: BoxDecoration(
                                    color: cs.primary, shape: BoxShape.circle),
                                child: Icon(Icons.check_rounded,
                                    size: 16, color: cs.onPrimary),
                              ),
                            ],
                          ],
                        ),
                        if (services.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            services,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: t.bodySmall.copyWith(
                              color:
                                  cs.onSurfaceVariant.withValues(alpha: 0.85),
                            ),
                          ),
                        ],
                        if (widget.isPrincipal) ...[
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 3),
                            decoration: BoxDecoration(
                              color: cs.primary.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              es ? 'Principal' : 'Primary',
                              style: t.caption.copyWith(
                                color: cs.primary,
                                fontWeight: FontWeight.w700,
                                fontSize: 11,
                              ),
                            ),
                          ),
                        ],
                        const SizedBox(height: 12),
                        Divider(
                          height: 1,
                          color: cs.outlineVariant.withValues(alpha: 0.4),
                        ),
                        const SizedBox(height: 12),
                        // Meta rows
                        _metaRow(
                          cs,
                          t,
                          Icons.people_outline_rounded,
                          '${group.userIds.length} ${es ? 'miembros' : 'members'}',
                        ),
                        const SizedBox(height: 8),
                        _metaRow(
                          cs,
                          t,
                          Icons.event_outlined,
                          group.hasCalendar
                              ? (es ? 'Calendario activo' : 'Calendar active')
                              : (es
                                  ? 'Sin tareas programadas'
                                  : 'No scheduled tasks'),
                        ),
                        const SizedBox(height: 8),
                        _metaRow(
                          cs,
                          t,
                          Icons.folder_outlined,
                          '${es ? 'Documentos' : 'Documents'} ($_docCountPlaceholder)',
                        ),
                        const SizedBox(height: 8),
                        _metaRow(
                          cs,
                          t,
                          Icons.verified_outlined,
                          es ? 'Contrato vigente' : 'Active contract',
                        ),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }

  Widget _favoriteButton(ColorScheme cs, {double size = 22}) {
    final es = widget.isSpanish;
    return IconButton(
      key: ValueKey('business-favorite-${widget.group.id}'),
      visualDensity: VisualDensity.compact,
      tooltip: widget.isFavorite
          ? (es ? 'Quitar de favoritos' : 'Remove favourite')
          : (es ? 'Marcar favorito' : 'Mark favourite'),
      onPressed: widget.onToggleFavorite,
      icon: Icon(
        widget.isFavorite ? Icons.star_rounded : Icons.star_border_rounded,
        size: size,
        color:
            widget.isFavorite ? const Color(0xFFF5B301) : cs.onSurfaceVariant,
      ),
    );
  }

  /// Phone card: image on the left, identity on the right, and the four
  /// facts in a two-column grid so more businesses fit on screen.
  Widget _compactContent(
      BuildContext context, ColorScheme cs, AppTypography t) {
    final group = widget.group;
    final es = widget.isSpanish;
    final description = group.description.trim();
    Widget cell(IconData icon, String text) =>
        Expanded(child: _metaRow(cs, t, icon, text, compact: true));
    return Padding(
      key: ValueKey('business-card-compact-${group.id}'),
      padding: const EdgeInsets.fromLTRB(12, 10, 4, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(top: 2),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(14),
                  child: SizedBox(
                    width: 58,
                    height: 58,
                    child: AvatarUtils.groupAvatar(
                      context,
                      group.displayPhotoUrl,
                      radius: 29,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(children: [
                        Flexible(
                          child: Text(
                            group.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: t.bodyLarge.copyWith(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w800,
                              height: 1.2,
                              letterSpacing: -0.2,
                              color: cs.onSurface,
                            ),
                          ),
                        ),
                        if (widget.isSelected) ...[
                          const SizedBox(width: 6),
                          Container(
                            width: 18,
                            height: 18,
                            decoration: BoxDecoration(
                                color: cs.primary, shape: BoxShape.circle),
                            child: Icon(Icons.check_rounded,
                                size: 13, color: cs.onPrimary),
                          ),
                        ],
                      ]),
                      if (description.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(
                          description,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: t.bodySmall.copyWith(
                            fontSize: 12.5,
                            color: cs.onSurfaceVariant.withValues(alpha: 0.85),
                          ),
                        ),
                      ],
                      if (widget.isPrincipal) ...[
                        const SizedBox(height: 5),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: cs.primary.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            es ? 'Principal' : 'Primary',
                            style: t.caption.copyWith(
                              color: cs.primary,
                              fontWeight: FontWeight.w700,
                              fontSize: 10.5,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              _favoriteButton(cs, size: 21),
            ],
          ),
          const SizedBox(height: 10),
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Column(
              key: ValueKey('business-card-meta-${group.id}'),
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(children: [
                  cell(Icons.people_outline_rounded,
                      '${group.userIds.length} ${es ? 'miembros' : 'members'}'),
                  const SizedBox(width: 10),
                  cell(
                      Icons.event_outlined,
                      group.hasCalendar
                          ? (es ? 'Calendario activo' : 'Calendar active')
                          : (es ? 'Sin tareas' : 'No tasks')),
                ]),
                const SizedBox(height: 6),
                Row(children: [
                  cell(Icons.folder_outlined,
                      '${es ? 'Documentos' : 'Documents'} ($_docCountPlaceholder)'),
                  const SizedBox(width: 10),
                  cell(Icons.verified_outlined,
                      es ? 'Contrato vigente' : 'Active contract'),
                ]),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _metaRow(ColorScheme cs, AppTypography t, IconData icon, String text,
      {bool compact = false}) {
    return Row(
      children: [
        Icon(icon,
            size: compact ? 14 : 16,
            color: cs.onSurfaceVariant.withValues(alpha: 0.7)),
        SizedBox(width: compact ? 6 : 8),
        Expanded(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: t.bodySmall.copyWith(
              color: cs.onSurfaceVariant,
              fontWeight: FontWeight.w500,
              fontSize: compact ? 12 : null,
            ),
          ),
        ),
      ],
    );
  }
}

Future<void> openHomeCreateBusiness(BuildContext context) async {
  if (kIsWeb) {
    await showHexoraDialog<void>(
      context: context,
      builder: (_) => Dialog(
        backgroundColor: Colors.transparent,
        elevation: 0,
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: 760,
            maxHeight: MediaQuery.sizeOf(context).height - 48,
          ),
          child: const CreateGroupData(),
        ),
      ),
    );
    return;
  }
  if (!context.mounted) return;
  await Navigator.pushNamed(context, AppRoutes.createGroupData);
}
