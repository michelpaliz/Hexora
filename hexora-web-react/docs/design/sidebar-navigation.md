# Global React sidebar

The sidebar reuses the canonical `navigation-tree.ts` registry, permission pruning,
recursive `NavigationBranch`, scoped workspace store and existing tab opener.
Routes, tabs, document drafts and mobile bottom navigation remain independent.

## Sizing and surfaces

Desktop main rows are 34px high, secondary groups 32px, and deeper destinations
30px. Long labels wrap and may grow the row instead of being clipped. Icon-only
rows are 36px, category disclosures 28px and the
header 36px. Navigation icons are 18px with 1.75 strokes; chevrons are 12–14px.
Touch/coarse-pointer rows, category buttons and header are at least 44px. Keep the
existing sidebar width, with 12px connector indentation at the first child level
and 10px at deeper levels. Text and indicators reserve
the same space in every state. Selected leaves keep the strongest accent surface,
semibold text and left indicator; active ancestors use accent text, while expanded
parents have a restrained 2% foreground tint. Compact active ancestors retain
accent icons and an edge indicator without borrowing the selected leaf background. Use theme tokens, including navy chrome in Claro
azul, and match the workspace tab-strip surface in every theme.

The header is a single button: the former hamburger glyph and collapse glyph were
parts of the same target, not independent controls. Keep the title and one
collapse/expand glyph aligned with a subtle separator below.

## Category interaction

General, Operations, Management, Communication and Configuration are translated
category disclosures. `collapsedCategories` persists per user/business through
the existing navigation schema, independently from module `expandedNodes`.
Automatic collapse defaults on: opening a category closes the other categories.
Changing routes reveals the active category and ancestor modules, respecting the
configured sibling rules. Users can still manually close the current category.
Users may explicitly close the active category: its heading retains an accent and
names the active page. Compact mode exposes every permitted primary icon, ignoring
category visibility without resetting saved category or submenu preferences.

Native buttons support Tab/Enter/Space and visible focus; the existing navigation
ArrowUp/ArrowDown/Home/End behavior includes category buttons. Module Left/Right
and compact flyout Escape/focus-return behavior are preserved. Closing content is
inert during the 140ms animation and then unmounted. Reduced motion disables it.

## Configurable global accordion

`setNavigationBranchOpen` derives sibling groups from the canonical tree. Opening
a group closes sibling groups under the same parent, including root modules
within their category, invoices/receipts and Bank analytics subgroups. Closing a
group retains its descendant expansion preferences and never changes the active
route, tabs or drafts. This applies equally to compact flyout disclosures.

`revealNavigationPath` opens the active path on route/tab changes using the same
accordion rules. When users hide the active page by opening a sibling or manually
closing its parent, ancestor text/icons remain accented and their titles identify
the active page. Only the active destination gets the strongest filled highlight.
Category collapse remains independent of module accordion state.

## Scrolling and responsive behavior

Main navigation scrolls within `.tree-scroll`; the Configuration footer with Premium and Settings is
outside it, with a subtle top separator. Configuration itself may collapse to its
heading. Every footer destination still passes the same permission pruning.
No fixed overlay footer, promotional card or duplicate destination list is used.
Each display mode remembers its manual tree scroll position for the mounted
business scope. Only route changes reveal the active item, by adjusting the tree
scroll container minimally; mode switches restore the prior position instead of
scrolling the document or overriding manual browsing.
At narrow widths the existing expanded sidebar overlays the workspace with its
scrim, rather than reducing available content width. Compact rails retain existing
flyouts, tooltips and active indicators; mobile bottom navigation is unchanged.

## Verification

Use `tests/navigation-model.test.ts` for scoped preference/draft preservation and
`tests/browser/navigation-tree.spec.ts` for category persistence, tab activation,
keyboard navigation, compact flyouts, permissions, desktop/mobile density and
footer visibility. `chrome-theme.spec.ts` checks sidebar and flyout theme parity.
These are local fixtures, not a claim of production validation.

Local validation on 2026-12-03: TypeScript and production bundle passed; 248 unit
checks passed (one existing skip), and 18 desktop/mobile browser fixture checks
passed across navigation, sidebar parity and chrome themes. Touch tests verify
accessible icon names; desktop tests verify hover/focus tooltips. Visual review
covered a 600px-tall desktop and phone drawer with expanded invoice submenus.

Nested accordion validation (2026-12-03): 254 unit checks passed (one existing
skip); 21 desktop/mobile navigation browser checks passed, with the desktop-only
scroll-restoration scenario intentionally skipped on mobile. Bundle generation
passed. The final repository-wide TypeScript check is blocked by a concurrent,
unrelated `document-detail.tsx:445` call-signature error; no navigation diagnostics
were reported. Live deployment is not part of this verification.

### Preference and category presentation

Settings → Navigation → Menu behaviour (also quick preferences) exposes
“Contraer automáticamente” / “Automatically collapse”, enabled by default.
Disabling it permits multiple open categories and sibling groups. Enabling it
normalizes remembered expansion and reveals the active path. The existing
preferences hook stores the option per user in localStorage, across browser
sessions; storage events synchronize browser tabs. No undocumented server field
is sent: this preference does not synchronize across devices.

Category headers use a subtle neutral theme surface, uppercase bold 11px text,
5px radius, 28px desktop minimum height and 44px touch targets. Spacing separates
categories without adding a card. Collapsed active headers retain an accent edge.

Global accordion validation (2026-12-03): production build and 9 navigation model
checks passed. Desktop/mobile fixture checks cover default category collapse,
Calendar access, descendant restoration, route/tab preservation, opt-out and
preference persistence. Live authenticated validation remains pending.

## Sidebar motion

Use the shared `AnimatedCollapse` grid shell (used by the recursive navigation) for categories and recursive
submenus, including compact flyouts. Animate intrinsic height (0fr/1fr) and opacity
as a group, without height measurements, max-height caps or per-item staggering.
Global theme tokens: `--motion-fast: 120ms` (colour/hover), `--motion-normal: 200ms`
(expansion/chevrons), `--motion-collapse: 180ms` (collapse), `--motion-panel: 250ms`
(panels), `--motion-easing: cubic-bezier(0.4, 0, 0.2, 1)`.
Sibling changes run simultaneously; reversal cancels pending unmounts. Closed
content is immediately inert/aria-hidden and unmounts after collapse. The active
label uses the same grid transition. Reduced motion removes transitions and exit
retention. Preserve all disclosure preferences, routes and selected-state styling.

Validation (2026-12-03): 25 desktop/mobile navigation browser checks passed, with
one desktop-only check skipped on mobile. Fixtures cover simultaneous height
changes, rapid reversal, collapsed descendant removal, reduced motion, themes,
compact flyouts, permissions, route selection and scroll retention. React type
checking, production build and 266 unit tests passed (one existing skip). This is
local fixture validation; deployment and live authenticated validation are pending.
