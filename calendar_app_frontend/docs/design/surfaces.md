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
