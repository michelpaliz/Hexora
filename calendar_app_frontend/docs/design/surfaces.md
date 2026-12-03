# Mandatory workspace surface hierarchy

This standard applies to user and business screens, all modules, desktop/mobile
web, Android, iOS and tablet layouts. New and modified components must follow it.
It does not apply to generated PDF document artwork.

| Purpose | Semantic role (light mode) |
| --- | --- |
| Workspace, unused panel area | `WorkspaceSurfaces.canvas` (light blue) |
| Compact toolbar, tabs/search container, meaningful card, dialog | `functional` (white) |
| Inactive list/table row | `inactiveRow` (transparent) |
| Selected data row | `selectedRow` (white) plus primary-blue indicator |
| Hover / keyboard focus | `hover` (subtle blue); retain visible focus outline |
| Selected navigation tab | `selectedTab` (soft blue) |
| Active editing form / financial summary footer | `editing` / `summary` (white) |
| Primary action | `ColorScheme.primary` / `onPrimary` |

Use `WorkspaceSurfaces.of(context)`, not screen-local color literals or brightness
branches. Dark equivalents are centralized in the same ThemeExtension and
interpolate during theme transitions. Keep status/error colors separate.

## Shared implementation

- `AppTheme` installs the extension after platform and navigation themes, including
  responsive mobile adaptation. Scaffold, Card, Dialog, SearchBar, ListTile and
  DataTable defaults inherit it. Preserve native touch targets and text scaling.
- `WorkspaceSurface` wraps compact toolbar/tabs/search groups, editing forms and
  summary footers. Select its `role`; it adds no fixed height, shadow or expansion.
- `HexoraListRow` provides transparent inactive rows, white selected rows, a
  primary-blue leading indicator, hover and keyboard focus. Use this for custom
  table rows too. Material DataTable uses the same row colors and its selection
  checkbox; do not suppress every non-color selection affordance.
- `HexoraSectionTabs` and `NavigationColors` share the soft selected/hover roles.
- `ThemedCard` uses functional surfaces and defaults to zero elevation.
- SearchBar inherits the white search surface; form inputs retain the existing
  soft-blue input theme for contrast within white editing forms.

## Layout rules

Do not wrap an entire expanding panel in white merely to fill space. Separate
layout from paint: keep Expanded/Flexible and scrolling bounds on the transparent
panel, and put the editing surface **inside** its scroll view. Keep compact
toolbars and summary footers outside the scrolling content when appropriate.
Use `Column(mainAxisSize: MainAxisSize.min)` for content-only groups. Shared widgets
cannot override tight parent constraints: callers must not stretch white surfaces.
Inactive rows, navigation groups and empty workspace areas are not white cards.
Avoid nested cards, decorative shadows and unnecessary borders.

Component-specific exceptions require an explicit reason recorded near the
override (for example a document preview or an existing branded navigation
header). Do not bulk-replace white backgrounds: dialogs, functional content,
selected rows, editors and previews legitimately need contrast.

## Audit and progressive adoption

The initial audit found inconsistent selected-row alpha fills in HexoraListRow,
separate tab/navigation hover recipes, platform-dependent card fills and local
workers toolbar/form containers. These now consume the shared standard; users
of those components inherit changes without modifying their business logic.

Legacy screens with explicit colors, table-row overrides or full-height Card
parents still require contextual migration. Audit those when touching a module;
do not claim a theme can remove explicit parent constraints. Preserve permissions,
navigation, scroll bounds, totals and document rendering. Workers/partners are the
first explicit module migration. Do not blanket-migrate unrelated screens.

Validate light/dark, 320 px phone, tablet and desktop widths; text scaling,
keyboard focus, selected/hover states, empty states and long scrollable content.
Automated coverage lives in `test/theme/workspace_surface_theme_test.dart` and
the workers directory/form tests. Device-level visual review remains necessary.

## React global sidebar selection and expansion

- Derive selection from the shell's active workspace destination, synchronized with
  the router; never persist a separate selected menu item. Tab switches, browser
  history, deep links, reload and business scope changes must use that same source.
- Keep disclosure state independent and scoped to user/business. On active
  destination, scope or compact-mode changes, reveal its ancestors without closing
  other branches. Users may still collapse a branch until the next such change.
- The current leaf owns the full-row accent background, 3px leading accent border
  and semibold accent text/icon. Expanded parents use a subtle neutral surface and
  chevron rotation; active ancestors use accent text/icon without a selection border.
- Compact mode promotes the hidden active leaf's top-level parent to the full
  selection treatment. Preserve tooltips, visible keyboard focus, native disclosure
  buttons, indentation, row geometry and reduced-motion transitions.
- Reuse NavigationTree and its semantic navigation accent/background tokens. Navy
  chrome resolves a readable accent from the host palette; light/dark/custom palette
  changes must preserve stronger active contrast than expansion and hover.

## Available workspace and scroll ownership (mandatory)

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
