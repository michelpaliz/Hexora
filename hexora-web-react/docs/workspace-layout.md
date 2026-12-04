# Available workspace layout

The shell owns the dynamic viewport. Its grid accounts for the global bar, sidebar
and workspace tabs; `.workspace-body` and `.workspace-content` carry the remaining
space with zero minimum flex dimensions. Nested pages must not calculate another
viewport height or subtract guessed chrome offsets.

`components/workspace-layout.css` owns layout only, without new surface or colour
tokens. The primary section fills available width. Content pages remain natural
scrollers; meaningful full-height desktop workspaces opt into `workspace-fill`.
Use `workspace-stack`, `workspace-scroll` and `workspace-actions` for new internals.
Existing shared editors have central adapters for their established DOM, preserving
forms, fieldsets, validation, editor state, permissions and event handlers.

At more than 1000 CSS pixels with a fine pointer, bounded editors allocate a compact
header, flexible scroller and natural-height footer. Below that, or with a coarse
pointer, complex forms retain natural page scrolling. Primary tables keep their
existing 700px/fine-pointer breakpoint. Dedicated chat primitives retain their
independent responsive conversation scrolling. These thresholds are width/layout
choices, not guessed viewport-height deductions.

## Audited architecture

| Family | Layout owner and treatment |
| --- | --- |
| Invoice, receipt, quotation creation/editing | Shared DocumentEditor: bounded steps, full-height step navigation, scrollable fields and fixed-position-in-layout footer; shared review and AI panes inherit height. |
| Proposals and templates | ProposalWorkspace: editor/preview split consumes remaining height, each pane scrolls, footer stays below both. |
| Expenses | ExpenseEditor: steps/content/preview share remaining space, footer spans columns; two-column intermediate width retains a natural step header. |
| Recurrences | Existing wizard header actions remain accessible; content scrolls and edit footer stays below content. |
| Primary record lists | Existing TableWorkspaceLayout already establishes a bounded record scroller, sticky header/aligned totals and pagination. Reused, not replaced. |
| Client invoice workspace | Client picker and document pane use remaining height with independent scrolling. |
| Sending invoices | Existing header/controls, flexible records and bottom actions; pagination remains below records. |
| Main AI | Existing assistant workspace remains full-height; welcome content occupies conversation space and composer anchors at its bottom. |
| Business Chat, email, notifications | Root opt-in removes independent viewport caps; directories and content panels consume remaining space. |
| Telegram | Existing bounded page/conversation primitives reused; no second height calculation. |
| Calendar | Parent chain reaches calendar results/navigation and inline editor; time-grid pixel scale remains intact, grid scrolls in the available space. Modal editor retains fullscreen behaviour. |
| Map | Locations and map canvas share remaining desktop height. |
| Home, settings, catalog forms, short informational pages | Available width and natural page scrolling; child widgets and short forms are not stretched. |

## Intentional limits

- Dialogs, popovers, menus and fullscreen previews retain viewport containment.
- PDF page aspect ratios, calendar hour scale, image proportions and thumbnails are
  content dimensions, not workspace limits. Expanded PDF popovers are excluded from
  embedded-preview rules.
- Prose widths, composer maximum input growth, compact dashboard widgets and local
  result pickers retain readability/usability limits.
- Mobile form/previews may retain useful natural dimensions. The shell uses `dvh`;
  viewport metadata requests content resizing for the virtual keyboard where supported.
  No zoom restriction is introduced.
- CSS viewport caps in legacy feature files are superseded for opted-in desktop
  workspaces centrally; overlay and compact/mobile contexts retain their rules.

## Verification

Geometry fixtures check footer alignment across invoice/receipt/quotation steps and
resizes, and composer placement before/after sending. Existing workflow fixtures cover
business writes, draft retention and permission guards; registry-driven table checks
cover primary lists at 390, 768 and 1440px. Production regression results and unrelated
fixture failures are recorded in migration-audit.md. Fixtures are not live-account or
real-device keyboard certification. No backend or business calculations changed.


### Internal tabs and Home dashboard — 2026-12-03

Spare workspace height must never be distributed into internal navigation. Shared
horizontal tablists/section tabs use natural height and `flex: 0 0 auto`. Home
uses a column rather than an auto-track grid: its navigation is 38px on desktop
and at least 44px for touch; the content panel owns available height. Dashboard
widgets remain natural-height, while Members/Documents keep their table layout.

Home Summary keeps four wide-screen KPIs, theme-semantic icons, compact actions,
agenda/activity previews and six curated shortcuts. The payment distribution uses
an accessible native meter with exact invoice counts and a text legend; existing
BankEvolutionChart is a time-series renderer and cannot represent a payment split
without inventing time buckets. Bank's existing charts stay in Finance. No new
charting dependency, financial formula, usage statistic or preference API is added.
Partial payments remain included and are labelled explicitly. Activity preserves
ordering and shows available document statuses. All detailed Home sections retain
their internal tab identity and permission checks.


Home Agenda uses a container-responsive 65/35 operational/support split, with
natural-height widgets and a 36–40px desktop date toolbar (44px touch controls).
Keep native date-picker access, distinct current/selected dates and honest loaded
ranges. Missing query data must never become zero. Pending tasks precede upcoming
events on narrow layouts; do not infer overdue status from event start dates.
Event creation reuses newEventDraft and the existing editor, preserving any open
draft and the existing role/write guards.

### Master-detail layout and Novedades — 2026-12-03

`components/master-detail-layout.tsx` provides a layout-only list/detail primitive
(`useMasterDetail` + `MasterDetailLayout`). It measures its own container, not the
viewport, so it follows sidebar expansion, workspace resizing and zoom: at 720px or
more the list takes ≈38% and the detail ≈62%; below that it shows one view at a time
and keeps the hidden list mounted. It paints no surfaces. Inside a bounded desktop
`workspace-fill` its panes cap to the remaining height (`max-height: 100%`) and their
owners choose the scroller; short content keeps natural height.

Home → Novedades is the first consumer. Home opts into `workspace-fill` only while
that tab is active. The list and reading pane are compact white functional surfaces
on the canvas; the selected row uses the soft-blue selected background with a
primary inline indicator. Selection, category and page live in the scoped workspace
store (`newsView`), so they survive internal Home tabs and reset with the business.
Split view shows the first visible update when nothing matching is selected; only an
explicit selection records read state. Narrow view opens a dedicated detail with a
Back action (and Escape), restoring the list scroll position and row focus. The
detail uses `data-motion-key` for the 120ms content transition. Mail, notifications
and Business Chat keep their existing split implementations; migrating them is a
separate task.

## Invoice workflow navigation

`WorkflowStepper` is a presentation-only adapter around `ResponsiveStepper` and
`AnimatedCollapse`. Only invoices adopt its connected steps and bottom back action;
receipts, quotations and expenses retain their current presentation. The owner
supplies disabled states, step callbacks and input-method state. Never derive new
validation from completion styling. A completed marker means an earlier workflow
step, not a saved document. Method disclosure follows the active Lines step;
collapsing it must not clear draft data. The header/back action remain outside the
step scroll region, with natural mobile navigation and 44px touch targets.

### Settings → Documentos → Diseño — 2026-12-03

`features/settings/document-design-workspace.tsx` edits the business's shared
document appearance (layout, accent colour, font, scale, billing logo) as its own
retained draft (`useBusinessProfile("documentDesign")`, design fields only), so it
never collides with the profile/fiscal draft. Saves use the existing
conflict-checked `POST /billing-profiles` with the latest saved fiscal values; the
logo keeps its immediate upload flow. The live preview posts unsaved values to the
existing `invoice-design/preview` endpoint (debounced, aborts superseded requests,
ignores stale responses, keeps the last PDF visible while updating). Only an invoice
sample exists server-side; receipts/quotations are not previewed.

Layout reuses `MasterDetailLayout` (controls ≈38%, preview ≈62%, split at 760px
container width; stacked Configuración | Vista previa below). Settings opts into
`workspace-fill` only for this view; Members and Documentos → Archivos keep the
table-workspace chain. Settings sections use `?section=` / `?view=` (direct links and
history) with the last section remembered in the workspace store; the shell's first
navigation now preserves a deep link's query.

Shared fixes: Tailwind preflight removed the UA `margin: auto` from modal dialogs,
pinning those without their own margin (the fiscal dialog) to the top-left;
`theme.css` restores it with zero specificity. `HexoraPdfViewer` gains an opt-in
`viewKey` (keeps zoom/fit across regenerated previews) and a Fit to page action.

Document editing now combines manual concept controls and uses a single footer
for saving, status, financial totals and step navigation. Optional organisation
and PDF-note fields collapse without altering document data; receipt fields retain
their own model. See [compact document editing](design/document-editing.md) for
components, regression coverage and device/live verification boundaries.
