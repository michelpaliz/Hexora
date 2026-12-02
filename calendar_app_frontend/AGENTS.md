# Frontend design-system requirements

Follow the parent repository instructions and `docs/design/surfaces.md`.

- The workspace surface hierarchy is permanent across user/business modules and
  desktop, web, tablet, Android and iOS. Respect centralized dark-mode equivalents.
- Use `WorkspaceSurfaces` and shared theme components, never screen-local color
  literals for these roles. Blue canvas; compact white functional/editing surfaces;
  transparent inactive data rows; white selected rows with blue indicators; subtle
  blue hover; soft-blue selected navigation tabs; primary-blue actions.
- Never stretch white decorative containers to fill unused workspace. Separate
  scrolling/layout constraints from content background painting.
- Reuse WorkspaceSurface, HexoraListRow, HexoraSectionTabs and themed Material
  controls. Preserve accessibility, responsive sizing and independent state.
- Audit legacy overrides progressively when touching a module. Document justified
  component-specific exceptions. Preserve meaningful white contrast.
- Do not apply workspace styling to generated PDFs or alter business/backend
  logic or navigation architecture during visual refinements.
