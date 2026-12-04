# Hexora React motion

Motion is fast, subtle, interruptible and never a prerequisite for navigation.
`src/components/motion/motion.css` owns theme-independent tokens; `motion.tsx`
provides content animation and message/exit lifecycle helpers. No animation library
is needed. OS reduced motion makes changes immediate, including cancelling a running
content animation when the preference changes.

| Token | Duration | Use |
| --- | --- | --- |
| motion-instant | 0 ms | Immediate state changes |
| motion-micro | 80 ms | Optional press feedback |
| motion-tab | 100 ms | Existing workspace tabs and tooltips |
| motion-fast | 120 ms | Internal tabs, hover, borders and selection |
| motion-screen | 150 ms | New destinations, popovers, messages, filter-dialog exit |
| motion-collapse | 180 ms | Accordion close |
| motion-normal | 200 ms | Dialog open, accordion open and chevrons |
| motion-sidebar | 220 ms | Sidebar width and side-panel entry |
| motion-panel | 250 ms | Mobile sheets |

Easing tokens: standard `cubic-bezier(0.2,0,0,1)`, enter
`cubic-bezier(0.16,1,0.3,1)`, exit `cubic-bezier(0.4,0,1,1)`.
Existing accordion easing remains `cubic-bezier(0.4,0,0.2,1)` through
`--motion-easing`. Distances are 4/8px; optional press scale is .98. Time tokens
use milliseconds (also consumed by the lifecycle helpers).

## Shared behavior and adoption

- Workspace: `useWorkspaceMotion` animates the existing main node on destination
  changes. Existing tabs use 100ms; new destinations 150ms. No keys or extra layout
  wrappers, no exit delay, and no animation on unrelated rerenders or data refresh.
  The shell, top bar, business selector and workspace tabs remain still.
- Intentional exception: workspace entry is opacity-only. Transforming the main
  element changes the containing block of fixed descendants such as document
  drawers; preserving their positioning matters more than a 4px movement.
- Internal panels: `MotionRuntime` observes only semantic panel identity attributes
  (`aria-labelledby`, `hidden`, `data-motion-key`), never data/text mutations.
  Existing Home, Premium, proposal and document-review tabpanels use these semantics.
  New tab panels must identify their selected tab or set `data-motion-key` to the
  owning selection. Keep keys stable during typing, loading and streaming.
- DocumentEditor marks only its scrolling fields with the step/mode identity;
  invoice, receipt and quotation footers remain anchored. Client disclosures reuse
  `AnimatedCollapse` with `keepMounted` to retain local field state.
- Sidebar/categories/flyouts and expandable forms share `AnimatedCollapse`.
  Grid 0fr/1fr transitions have no guessed maximum heights. Exiting controls become
  inert immediately. Sidebar descendants unmount after collapse; retained forms
  stay inert. Reversal cancels pending cleanup. Width uses the existing shell grid.
- Shared buttons, tab selections and table rows use colour transitions, never
  dimensions. Press scaling is opt-in via `data-motion-press`, unsuitable for dense
  actions and navigation. Tables never stagger or animate each new row.
- Native modal dialogs fade/scale on open, preserving native focus, Escape and
  top-layer semantics. Date-range, column and mobile toolbar filter dialogs share
  `useMotionDismiss` for a 150ms inert exit and existing focus restoration. Nested
  dialogs and Apply/Clear close immediately so rapid Escape sequences reach their
  parent without waiting for an exit. Writes
  and filter application happen immediately, not in animation callbacks.
- Intentional exception: other transactional dialogs keep immediate unmount on
  close. Do not retain saving/confirmation workflows or clone dialogs just for an
  exit effect. New presentation-only dialogs may adopt `useMotionDismiss`; business
  owners must retain their guards. Backdrops use entry fade, not focus-delaying exits.
- Row actions, history menus, quick preferences and compact navigation flyouts use
  shared popover entry. Tooltips use opacity and preserve Radix positioning.
  Document drawers enter from the right with 8px motion; compact filter dialogs
  use vertical sheet motion on narrow screens. Existing responsive sizing remains.
- AI Assistant, document AI, calendar/map planning and Business Chat animate only
  small appended message batches via `useAppendMotion`. Initial history, prepended
  history, edits and streaming text do not replay. Scope changes reset the baseline.
  Existing scroll ownership and near-bottom behavior remain with each chat.
- Notifications may opt into `data-motion="toast"` for entry; do not animate every
  status element or alter dismissal timing. No artificial typing/loading delays,
  financial counters, KPI staggering, blur/shadow animation or permanent will-change.

## Future implementation rules

Reuse the motion helpers and tokens. Explicitly name transitioned properties; never
use `transition: all`. Avoid layout animation except actual width/height changes.
Do not remount editors to replay animation. Preserve permissions, navigation
history, drafts, table density, safe areas and keyboard focus. Custom panels can
use `data-motion="drawer|sheet|popover|toast"`; their owner still controls lifecycle.
Loading spinners have independent cadence because they indicate real pending work.
No extra user preference is added: the operating-system setting is authoritative.

Validation is fixture-based; physical-device performance and live authenticated
flows must not be inferred from local Chromium checks. Production deployment is
separate from implementation.


## Verification — 2026-12-03

Shared tokens and lifecycle helpers in `components/motion/` now cover workspace
fades, semantic internal tab panels, document/expense steps, sidebar and client
accordion containers, native modal entry, shared filter exits, tooltips/popovers,
drawers and appended AI/company chat messages. See `docs/design/motion.md` for
adoption, immediate transactional/nested-close exceptions and future contracts.
No API, business calculations, routing or draft persistence was changed.

TypeScript, production build and 266 unit tests passed (one existing skip).
Final fixture run: 102 desktop/mobile Chromium checks passed, four conditional
skips. Covers 320–1440px toolbar widths, three themes, navigation/sidebar modes,
retained client fields, document review, chat scroll, AI planning, menu cancellation
and focus restoration. An existing column-menu fixture expects three issued rows
but supplies two issued plus one draft; that case was excluded in both projects.
HEAD already defaults the register to issued. Other column-filter checks passed.
No physical-device profiling, live authenticated validation or deployment occurred.
