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

## Maximum available workspace utilisation (mandatory)

- Primary workspaces consume the width/height supplied by the shell. Size the
  complete parent chain with flex/grid, `min-width: 0` and `min-height: 0`; never
  subtract guessed header/sidebar heights from a nested viewport height.
- Use compact natural-height headers, flexible meaningful content and compact
  actions anchored to the workspace bottom. Workflow steps must not move the
  footer solely because their content is shorter. Preserve validation and drafts.
- Dedicated chats use a flexible message scroller and bottom composer. Split
  editors/previews and navigation panels share available height and release space
  when hidden. Preserve document aspect ratios and readable prose widths.
- Primary tables use available height with compact rows, accessible headers,
  column-aligned totals and pagination. Never stretch rows or invent empty records.
- Layout growth does not imply painted-surface growth: do not stretch cards, inputs,
  labels, short forms or dashboard widgets. Keep the existing canvas/surface hierarchy.
- Prefer CSS sizing, a single scroll owner per pane and dynamic viewport sizing
  only at the shell or genuine fullscreen overlays. On narrow/touch layouts retain
  natural page scrolling where nested scrolling harms usability. Respect safe areas,
  keyboard resizing, zoom, wrapping toolbars and independent hidden panels.
- React: reuse `components/workspace-layout.css` and `TableWorkspaceLayout`.
  Mark applicable primary editor/split-panel sections `workspace-fill`; use the
  shared stack/scroll/actions roles for new structures. Bounded desktop layouts
  switch to natural page scrolling on touch/narrow screens. Do not copy per-page
  height offsets. See `hexora-web-react/docs/workspace-layout.md` (from the parent)
  for the audited consumers, intentional exceptions and verification boundaries.
