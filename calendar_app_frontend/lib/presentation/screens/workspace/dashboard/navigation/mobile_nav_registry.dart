import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'dashboard_sections.dart';

class MobileNavModule {
  const MobileNavModule(this.id, this.icon, this.spanish, this.english,
      {this.adminOnly = false});

  final String id;
  final IconData icon;
  final String spanish;
  final String english;
  final bool adminOnly;

  String label(BuildContext context) =>
      AppLocalizations.of(context)!.localeName.startsWith('es')
          ? spanish
          : english;

  bool available(bool canSeeAdmin, Group group) {
    if (adminOnly && !canSeeAdmin) return false;
    if (id == Sections.emails) {
      return hasPremiumFeature(group, PremiumFeature.email);
    }
    if (id == Sections.chat) {
      return hasPremiumFeature(group, PremiumFeature.aiChat);
    }
    return true;
  }
}

class MobileNavRegistry {
  static const defaults = <String>[
    Sections.emails,
    Sections.workers,
    Sections.chat,
    Sections.businessChat,
  ];

  static const modules = <MobileNavModule>[
    MobileNavModule(Sections.emails, LucideIcons.mail, 'Correo', 'Email', adminOnly: true),
    MobileNavModule(Sections.workers, LucideIcons.users, 'Trabajadores', 'Workers', adminOnly: true),
    MobileNavModule(Sections.chat, LucideIcons.sparkles, 'IA', 'AI', adminOnly: true),
    MobileNavModule(Sections.businessChat, LucideIcons.messageCircle, 'Chat', 'Chat'),
    MobileNavModule(Sections.calendar, LucideIcons.calendarDays, 'Calendario', 'Calendar'),
    MobileNavModule(Sections.agenda, Icons.event_note_outlined, 'Agenda', 'Agenda'),
    MobileNavModule(Sections.quickNotes, LucideIcons.squareKanban, 'Notas', 'Notes'),
    MobileNavModule(Sections.maps, LucideIcons.map, 'Mapa', 'Map'),
    MobileNavModule(Sections.invoices, LucideIcons.fileText, 'Ingresos', 'Income', adminOnly: true),
    MobileNavModule(Sections.budgets, LucideIcons.fileText, 'Propuestas', 'Proposals', adminOnly: true),
    MobileNavModule(Sections.expenses, LucideIcons.trendingDown, 'Gastos', 'Expenses', adminOnly: true),
    MobileNavModule(Sections.services, LucideIcons.users, 'Clientes', 'Clients', adminOnly: true),
    MobileNavModule(Sections.members, Icons.groups_outlined, 'Miembros', 'Members'),
  ];

  static MobileNavModule? byId(String id) {
    for (final module in modules) {
      if (module.id == id) return module;
    }
    return null;
  }

  static List<String> validSelection(Iterable<String> ids) {
    final selected = <String>[];
    for (final id in ids) {
      if (byId(id) == null || selected.contains(id)) continue;
      selected.add(id);
      if (selected.length == 4) break;
    }
    return selected;
  }

  static List<MobileNavModule> visibleModules(
      List<String>? saved, bool canSeeAdmin, Group group) {
    final chosen = validSelection(saved ?? defaults);
    final targetLength = chosen.length;
    final visible = chosen
        .map(byId)
        .whereType<MobileNavModule>()
        .where((module) => module.available(canSeeAdmin, group))
        .toList();
    if (visible.length < chosen.length) {
      for (final id in defaults) {
        final module = byId(id)!;
        if (module.available(canSeeAdmin, group) &&
            !visible.any((item) => item.id == id)) {
          visible.add(module);
          if (visible.length == targetLength) break;
        }
      }
      if (visible.length < chosen.length) {
        for (final module in modules) {
          if (module.available(canSeeAdmin, group) &&
              !visible.any((item) => item.id == module.id)) {
            visible.add(module);
            if (visible.length == targetLength) break;
          }
        }
      }
    }
    return visible.take(4).toList();
  }
}
