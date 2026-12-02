import 'package:flutter/material.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';

enum WorkspaceSurfaceRole { toolbar, editing, summary }

/// Paint only meaningful content. Keep Expanded/scroll constraints outside this
/// widget; an editor belongs inside its scroll view, not around the whole panel.
class WorkspaceSurface extends StatelessWidget {
  const WorkspaceSurface(
      {super.key,
      required this.child,
      this.role = WorkspaceSurfaceRole.toolbar,
      this.padding = const EdgeInsets.all(8)});
  final Widget child;
  final WorkspaceSurfaceRole role;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final surfaces = WorkspaceSurfaces.of(context);
    return Material(
      color: switch (role) {
        WorkspaceSurfaceRole.toolbar => surfaces.functional,
        WorkspaceSurfaceRole.editing => surfaces.editing,
        WorkspaceSurfaceRole.summary => surfaces.summary,
      },
      borderRadius: BorderRadius.circular(HexoraDimensions.radius),
      child: Padding(padding: padding, child: child),
    );
  }
}
