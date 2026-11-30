import 'package:flutter/material.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/widgets/business_info_section.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/widgets/edit_business_hours_flow.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';

/// Business profile, role and business-hours details formerly embedded in the
/// mobile Home's "Business information" expander.
class MobileBusinessInfoPage extends StatefulWidget {
  const MobileBusinessInfoPage({
    super.key,
    required this.group,
    required this.user,
    required this.role,
    required this.fetchReadSas,
    required this.onOpenProfile,
    this.onGroupChanged,
  });

  final Group group;
  final User user;
  final GroupRole role;
  final Future<String?> Function(String blobName) fetchReadSas;
  final VoidCallback onOpenProfile;
  final ValueChanged<Group>? onGroupChanged;

  @override
  State<MobileBusinessInfoPage> createState() => _MobileBusinessInfoPageState();
}

class _MobileBusinessInfoPageState extends State<MobileBusinessInfoPage> {
  late Group _group = widget.group;

  Future<void> _editHours() async {
    final updated = await editGroupBusinessHours(context, _group);
    if (updated == null || !mounted) return;
    setState(() => _group = updated);
    widget.onGroupChanged?.call(updated);
  }

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: HexoraMobileAppBar(
        title: es ? 'Perfil y horario' : 'Profile and hours',
        subtitle: _group.name,
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: cs.surface,
              borderRadius: BorderRadius.circular(14),
              border:
                  Border.all(color: cs.outlineVariant.withValues(alpha: .55)),
            ),
            child: BusinessInfoSection(
              user: widget.user,
              role: widget.role,
              group: _group,
              fetchReadSas: widget.fetchReadSas,
              onOpenProfile: widget.onOpenProfile,
              onEditBusinessHours: _editHours,
            ),
          ),
        ],
      ),
    );
  }
}
