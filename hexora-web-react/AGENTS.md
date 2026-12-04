# Hexora React frontend

Follow the parent AGENTS.md. Keep Flutter and its deployment operational.
Use strict TypeScript, feature folders, shared components and centralized semantic
CSS tokens. Follow docs/migration-audit.md; update it as migration evidence changes.

- Canvas light blue; compact functional/toolbars/tabs/editing surfaces white;
  inactive data rows transparent; selected white with blue indicator; subtle blue
  hover; soft-blue active navigation; dark equivalents. No full-height white wrappers.
- Query owns remote state; Zustand owns scoped navigation. Never duplicate server
  state in global stores. Keys include authenticated user and business identifiers.
- Validate wire data. Fail closed on missing permissions. Cancel stale requests
  on business/session changes; no permission check may present a dialog implicitly.
- Mount active route only; store necessary filters/drafts outside inactive views.
  Protect dirty drafts before introducing editors. Lazy-load modules, debounce
  search, paginate/virtualize large lists, clean subscriptions and blob URLs.
- Never log credentials, persist tokens in URLs, mix tenants or use demo data as
  production fallback. Use the existing API; document compatibility gaps first.
- Preserve money, tax, discounts, numbering, historical PDFs and immutable issued
  documents. Use server totals in the initial listing. Do not migrate editors
  without parity fixtures for local Dart calculations and confirmation workflows.
- Only global chats: AI Assistant and Business Chat. Contextual assistants remain
  under their modules; external conversations remain under integrations.
- All UI copy EN/ES; icon-only controls need accessible names and hover/focus help.
  Support keyboard, reduced motion, narrow screens and dark mode.
- Run build/typecheck, relevant unit and browser tests. Document fixture-only
  versus live validation honestly. Never replace production without parity gates.

## Unified tree navigation

- `src/app/navigation-tree.ts` is the only desktop/sidebar menu definition. Its
  typed branches and leaves own labels, icons, routes, billing visibility and
  external-handoff metadata. Add destinations there; do not restore module menus
  or a second sidebar. Workflow route registries are not presentation menus.
- `NavigationTree` / recursive `NavigationBranch` render disclosure lists with
  native buttons. Parent clicks expand; leaf clicks call the shell's existing
  workspace-tab opener. External Flutter destinations retain their handoff tab.
- Shell permission checks supply allowed destinations; the tree additionally
  removes billing actions and empty branches. Route-level checks remain required.
- Zustand `expandedNodes` persists with user/business-scoped navigation. Active
  destinations reveal ancestors using the configured accordion rules. Compact rails
  use contextual flyouts and preserve the same expansion state. Closed branches
  unmount after the brief exit animation; reduced motion removes the delay.
- Existing `navigationLayout` preferences remain readable for compatibility with
  Flutter; React always renders the tree and does not write a replacement value.
  Keep display-mode preferences, workspace tabs/history, draft guards and the
  independent mobile/global bar intact. Never share this tree with Flutter's
  mobile registry implicitly.

## Shared table header filters

- Reuse `useColumnFilters`, `ColumnFilterHeader` and `ColumnFilterStatus` for
  operational data-list tables. Keep document-line previews and generated reports
  outside this pattern unless explicitly requested; filtering must not hide draft
  document content or misrepresent server report totals.
- Store only criteria/sort in scoped workspace `tableViews`, not remote rows.
  Combine with owning-feature search, permissions and pagination. Never infer a
  complete dataset from a loaded server page: disclose loaded-page filtering.
- Compare raw numeric/date values; format labels separately. Do not recalculate
  financial values. Preserve empty values, zero, stable identifiers and callbacks.
- Keep active filters visible and clearable even when no rows match; provide
  localized names, keyboard dismissal, focus restoration and bounded value lists.

## Global navigation and icon consistency

- The tree sidebar and compact flyouts match the workspace tab-strip background
  in every theme: shared functional surface by default, shared chrome surface in
  Claro azul. Do not use the workspace canvas for these navigation containers.

- Preserve the approved palette and existing theme preferences: navy navigation
  chrome in Claro azul, light-blue workspace, and existing selected-item colours.
  Never replace the horizontal chrome with white decorative surfaces.
- Lucide React is the navigation icon family. `navigationIcons`, derived from
  `src/app/navigation-tree.ts`, is the canonical destination registry. Use
  `NavigationIcon` in workspace tabs, shortcuts, page-header navigation, contextual
  links and mobile navigation; never add a parallel per-surface mapping.
- Use 18–20px main/utility icons, 16px children/tabs, 14px chevrons/close icons,
  and 1.75 stroke width for navigation glyphs. Icons never shrink or replace
  accessible names. Keep comfortable hit targets, tooltips and visible focus.
- Short child labels retain full destination names in accessible labels/tooltips.
  Preserve the single tree, compact flyouts, permissions and route identifiers.
- Tab management stays outside the scrolling region. Reveal the entire active
  tab with minimal horizontal scrolling on activation and resize; do not fight
  manual scrolling or scroll the document. Preserve keyboard and history actions.
- Draft indicators derive from the owning scoped store; they do not imply saved
  or delivered state and must not replace existing leave/close protections.
- Utility controls stay grouped by business context, contextual information and
  user actions. Reuse shared theme tokens; do not create module-local chrome palettes.

## Shared integrated PDF previews

- Use `HexoraPdfViewer` from `src/components/hexora-pdf-viewer.tsx` for every React PDF preview, including document details, contextual AI, sending attachments and expense uploads. Do not introduce native PDF `iframe`, `embed` or `object` previews without an explicit documented justification.
- Fetch files only when requested through the existing authenticated API and scoped query keys; pass a local authorized blob URL. The owning feature revokes that URL. Never pass private remote URLs or credentials to a third-party viewer.
- Preserve issued/historical files, original pagination, numbering, contents and Classic/Modern/Compact designs. Viewer changes must not regenerate PDFs or modify generation endpoints. Download the original bytes. The viewer’s temporary hidden print-only iframe is the explicit exception to native embedding: it prints the original file, never rasterized preview pages; it is not a visible preview.
- Keep PDF.js and its worker local and version-aligned. When updating `pdfjs-dist`, refresh `public/pdfjs/{cmaps,standard_fonts,wasm}` and its license from that installed package.
- Preserve fit-to-width, continuous scrolling, lazy near-viewport rendering, task cancellation, resource cleanup, optional responsive thumbnails, accessible EN/ES controls and expanded-preview page/zoom state. Share semantic workspace and functional-surface tokens; white document pages preserve the original document regardless of the host theme.
- Verify desktop/mobile rendering, resize, expansion, download bytes, errors and tenant isolation. Browser print dialogs and live historical template fidelity require manual validation; fixture coverage alone does not establish those checks.

## Global compact records and contextual actions

- Use `DataTable` from `src/components/data-table.tsx` for operational record
  tables. This is mandatory for every new or migrated module. Shared semantic
  tokens set desktop rows to 44px, optional
  `density="compact"` to 40px, and `.table-group` headers to 30px. Heights are
  minimums: multiline content must grow. Headers are 36px, status chips 20–22px,
  pagination 36–40px, actions 44–48px and vertical cell padding 4–6px. Never
  stretch rows to fill a panel. Do not copy cell padding into modules or override
  these dimensions with feature selectors, fixed row clipping or button padding.
- Keep cells vertically centered, separators subtle, inactive rows transparent,
  selected rows on the semantic functional surface with a primary indicator,
  and hover on the shared blue hover token. Never turn table rows into white cards.
- Mark financial headers/cells with `data-numeric` or `data-column="total"`
  (also `subtotal`/`taxTotal`). Right-align with tabular numerals; emphasize totals.
- Use one narrow `data-column="actions"` column and the shared `RowActions`
  three-dot menu with localized “Más acciones” / “More actions” tooltip. Put
  invoice editing first when permitted; keep destructive options behind a separator.
  Preserve existing callbacks, confirmations, status guards and authorization.
  Do not invent actions or bypass issued-document protections.
- Preserve responsive columns and mobile list/card modes, with 44px touch targets.
  Use `data-layout="cards"` for the shared narrow-screen table layout where needed.
  Workers/Partners list mode uses `record-list` with `data-layout="rows"`; grid mode is
  independent. Document editor tables, generated PDFs and report content are not
  operational record lists and must not inherit these density rules implicitly.

## Proposal documents and templates

- Keep proposal destinations in the central navigation tree: `createProposal`,
  `proposalTemplates`, and `proposalImages` complement the existing itemized
  `createQuotation` editor. Do not duplicate module menus.
- Proposal drafts use scoped `incomeDrafts` and the shell's leave/business/unload
  guards. Preserve template variables, computed-column rules, seasonal metadata,
  page layouts and image ownership references when editing content.
- `proposalVariables` uses the existing variable endpoints with scoped drafts,
  automatic/date-field protection, null-based override reset and an issued-change
  reason. Verify document identity and business ownership before updates; preserve
  server calculations and uncertain-write protection.
- Template AI changes require explicit review/apply followed by a separate save.
  Preview is not persistence. Issued modifications require a reason; the server
  owns numbering, calculations, conversion guards and historical PDFs.
- Keep group-update and billing checks distinct. Validate returned business and
  document identities. Unknown write outcomes must block duplicate submissions.

## Contextual detail panel placement

- Anchor document detail drawers to `.workspace-body`, below the workspace tab strip, rather than fixed browser-viewport offsets. Keep them within the content bounds with either main-bar position; mobile drawers fill the content region while retaining navigation chrome. Embedded details inside dialogs retain their local layout.

## Shared document review

- Reuse `DocumentReviewLayout`, `DocumentReviewSummary`, `DocumentFinancialSummary`
  and `DocumentReviewFooter` for invoice, receipt and itemized quotation review.
  The editor owns validation, draft persistence, permissions and save/issue guards.
- Use the review container's width: 42/58 summary/PDF split at 960px; below that,
  accessible Summary/PDF tabs keep both panels mounted to retain viewer state.
  Contextual edit actions return to existing steps without replacing the draft.
- Complete structured-document PDFs currently require a saved ID. Show the compact
  explicit save-and-preview fallback for unsaved changes; opening review must never
  save, issue, allocate numbering or send. Partial AI line previews are not full
  unsaved-document previews. Document-style proposal templates retain their existing
  full provisional renderer. See migration-audit.md for the compatibility boundary.
- Reuse the authorized blob-based PDF viewer, with thumbnails off and fit-width
  defaults. Cancel scoped requests and revoke URLs. Never show a stale saved PDF as
  representing unsaved changes; preserve original issued files and templates.
- Clean saved reviews show server totals; edited drafts use existing calculations
  and an estimate label. Receipts do not acquire invoice VAT or new rounding rules.
- Keep concepts in source order, suppress identical description repetition, and use
  transparent rows. The compact sticky footer stays inside the workspace; saving a
  draft and issuing remain separate explicit actions with existing duplicate guards.


## General AI conversational workspace

- Use three presentation states: centered welcome before messages, a scrollable
  conversation with bottom composer after sending, and contextual structured
  results beside the conversation on desktop (stacked on narrow screens).
- Reuse `components/chat/HexoraChatComposer` (file `hexora-chat-composer.tsx`)
  for compact auto-expanding input, Enter/Shift+Enter, accessible send controls
  and injected mode/actions. Keep API calls, drafts, authorization and confirmation
  in the owning feature; do not merge Insights with Business Chat.
- Center prose within roughly 760–900px. Keep assistant messages transparent on
  the semantic workspace canvas, user bubbles subtle blue, and headers/composers/
  structured reports on functional surfaces with centralized dark equivalents.
- Integrate Ask/Guided mode selection into the composer; retain independent mode
  conversations and existing guided operations. Do not execute arbitrary model URLs.
- Show truthful session status with keyboard-accessible information. Temporary
  sessions remain user/business scoped; preserve tab switching and confirm before
  clearing messages/drafts. Never advertise saved history without implementing it.
- Suggestions must reflect supported operations. Voice, stop-generation, history,
  copying and attachments appear only with functioning owning-feature handlers.
  Preserve permissions, AI request contracts, financial data and confirmation flows.

## Listing headers and creation controls

- Use the shared `ModuleHeader` and `Toolbar` with one title and one tightly grouped
  action cluster. Never distribute unrelated buttons across the workspace using
  space-between. Keep secondary refresh/export actions beside the primary action.
- Use one primary creation control per listing where related workflows can be
  grouped. Put their independently authorized creation actions in a dropdown;
  preserve routes, document types, draft protections and permissions. Reuse the
  shared contextual menu's focus, keyboard, dismissal and positioning behavior.
- Desktop list controls must be 36–38px (shared default 38px), with 44px touch targets on mobile.
  Search takes remaining width; inline filter labels and tooltip-labelled reset
  controls keep filters compact and visibly active. Reset must include column filters.
- Keep shared table density and monetary formatting. List pagination uses a compact
  functional surface, count left and grouped controls right. Use `TableWorkspaceLayout` for primary record lists: desktop tables fill the
  available workspace and own their scroll, with sticky headers/totals and adjacent
  pagination. Keep natural page scrolling on touch devices and embedded tables;
  retain horizontal scrolling where columns require it. Do not silently narrow bulk-export scope to
  the current page or filters.

## Plans and Premium

- Keep `premiumAccess` as the feature flag resolver, including its existing founding
  business exception. Subscription entitlement terms do not independently grant access.
- Premium presents My plan and Premium features separately. Preserve recorded prices,
  dates and conditions; unknown values are not free prices or enabled features.
- Requests use the existing `/premium/requests` contract only after explicit submission.
  They ask for review, never activate a feature or confirm a purchase. Pending/uncertain
  request state is scoped to authenticated user and business in session query state;
  the backend currently provides no durable request-status endpoint. Do not imply one.
- Preserve admin management guards and destination-level checks. Manage opens existing
  email, bank, assistant and map routes. Billing changes remain a support workflow.


- PDF document proposals and reusable proposal templates share `ProposalWorkspace`
  and its four-step editor/preview shell. Keep template AI limited to templates;
  preserve explicit save/issue confirmations, client identity, scoped drafts and
  server-owned calculations. Seasonal controls must preserve custom wording and
  use supported variable fields rather than introduce new backend contracts.

## Development refresh boundaries

- Keep shared business context and `useBusiness` in `src/app/business-context.ts`.
  Feature modules must not import the lazy-loading shell. Shell exports remain
  React components so Vite refresh does not invalidate the application root.
- Verify navigation with clicks and browser Back/Forward, preserving scoped drafts.
  An address-bar reload must never be required to complete a screen change.
- Keep BrowserRouter updates synchronous (`useTransitions={false}`) with the
  external workspace store. Test the production bundle as well as Vite; deferred
  routing previously changed the URL while leaving the old panel active.

## Contextual calendar editor

- Use the shared event editor for event/task creation, canonical event editing and
  editable single-event AI proposals. Keep the calendar mounted with unchanged
  date, view, filters and scroll. A local provisional overlay must never enter
  saved queries, persistence, completion actions or notifications.
- At sufficient **available calendar width**, place a 440–480px editor beside the
  calendar. Use an independently scrolling form with persistent header/footer;
  closing restores full width. Use the same mounted form in an accessible modal
  dialog for expansion and narrow/tablet/mobile layouts, preserving draft state.
- Group general information, schedule, customer/service and assigned participants.
  Use searchable member selection and removable identity chips, preserving external
  worker/member distinctions. Collapsible advanced settings retain active summaries
  and expand for validation errors; reuse InformationChip for compact context.
- Keep review separate from confirmation/persistence. Preserve existing recurrence,
  all-day, photo evidence, notification and permission rules, including series scope.
  Before-and-after evidence implies mandatory photos. Never send on field changes.
- Calendar AI editing preserves its original payload and dedicated confirmation
  endpoint, scoped proposal cache and uncertain-write lock. Do not convert AI route
  batches into individual writes or discard opaque proposal fields.
- Confirm before discarding/replacing drafts; block replacement during writes.
  Preserve keyboard dismissal/focus, touch targets, theme tokens and reduced motion.
  Verify desktop and narrow layouts, slot initialization, live drafts, review,
  failures, duplicate prevention, AI contracts and unchanged calendar navigation.

## Mobile layout contract

- Every registered destination must fit a 320px phone and a 768px tablet as well as
  desktop. Reuse `mobile.css`, `ModuleHeader`, `Toolbar`, shared tables and existing
  responsive editor/viewer layouts. Do not mask overflow with page-level clipping.
- Wrap headers, grouped actions and pagination; constrain search fields to their
  containers. Keep wide financial tables scrollable within their own container,
  retaining columns, filters, amounts, selection and contextual actions.
- Use at least 44px shared touch controls and 16px editable text on narrow/coarse
  pointer devices. Preserve user zoom, safe-area gutters, keyboard focus, draft
  retention and desktop compact density. Generated document styling is excluded.
- Mobile table cards hide only the explicitly marked actions header; retain data
  filters and right-aligned tabular monetary values.
- Extend the registry-driven `mobile-sections.spec.ts` layout audit at 320, 390,
  768, 1024 and 1440px and relevant populated workflow tests. Use
  `playwright.responsive.config.ts` for desktop, touch-tablet and phone emulation.
  Test container-dependent layouts using their available width or visible switch,
  not a project name that assumes tablets use desktop layouts. Wait for responsive
  transitions to settle before asserting geometry. Record route-state checks,
  populated workflows and real-device validation separately.

## Bank workspace destinations

- Bank import, movements and analytics are leaves of the centralized navigation tree;
  never restore Flutter's second bank sidebar. `features/bank/navigation.ts` maps
  stable workspace routes to views/reports; report selection activates the same tabs.
  Preserve `/bank` as the movements route and independent mobile navigation.
- Every bank destination uses the existing premium and owner/admin/co-admin guard.
  Requests and pending import state remain user/business scoped. Excel import uses
  explicit confirmation, existing backend validation and a 5 MB limit; never force
  replacement on duplicate imports or automatically repeat uncertain writes.
- Analytics use complete authorized statement sets, fail on partial queries, and
  preserve source amount units where currency is unspecified. Comparison's displayed
  inclusive ranges must be converted to the backend's exclusive date_to boundary.
  Freshness comes from the status endpoint; do not infer it from subscription state.

## Propuestas and Presupuestos are independent product modules

- Propuestas (`/proposals`) are flexible commercial documents: sections, rich text,
  images, reusable templates, variables and template AI. Keep these resources under
  their own Operations branch and preserve the existing proposal editor.
- Presupuestos (`/presupuestos`) are structured financial quotations: customers,
  dates, lines, quantities, units, prices, discounts, VAT, groups and totals. Reuse
  the shared financial editor where compatible; never merge it with proposals.
- Both use existing presupuesto records and IDs. Classify with `presupuestoKind`
  and the established legacy fallback, never titles or the selected navigation tab.
  Keep listing filters, table state, creation actions and workspace identities separate.
- Convertir presupuesto belongs to Presupuestos and selects issued structured
  quotations for the existing invoice conversion. Preserve proposal-specific
  conversions in proposal details, including advance/final invoice and receipt
  operations; do not infer new capabilities from the shared endpoint family.
- Preserve billing/role guards, scope checks, confirmation and uncertain-write
  protection. Navigation changes must not rewrite documents, schemas or PDFs.
- The current bulk ZIP endpoint exports both document types. Label that shared
  scope explicitly until a verified kind-filtered export contract exists.

## Navigation density and identity convention

- Use shared chrome size tokens for desktop utility bars and workspace tabs (48px
  and 36px). Preserve larger targets on narrow/coarse-pointer devices and both bar
  placements; dropdowns must anchor to measured controls, not old fixed offsets.
- Organisation avatars are square with rounded corners; people are circular.
  Reuse `IdentityAvatar` with the appropriate `kind`. Navigation business photos
  are 30px squares with centered cover cropping, no inner padding or border, and
  the existing fallback icon. This presentation must never alter stored images.

## Mandatory compact search toolbars

- Follow `docs/design/compact-toolbars.md` for every existing/new React search screen.
- Use `CompactPageToolbar` slots: tabs, flexible search, inline filters, secondary
  actions, primary action. Move related header actions into this toolbar. Do not
  create standalone full-width search rows or duplicate action bars.
- Reuse `DateRangeFilter`, `ToolbarAction` and `ToolbarOverflowMenu`; keep one
  icon-and-text primary creation control where related workflows can be grouped.
- Use shared 38px desktop sizing, 8px gaps and 44px touch targets. Let available
  container width govern filter-dialog collapse; show active counts and conditional
  reset. Preserve controlled filter state, permissions, scopes, routes and callbacks.
- Keep contextual editor/picker search inside its workflow. Do not move persistence,
  send or confirmation controls merely to match the listing pattern.
- Verify narrow/tablet/desktop layouts, all themes and both sidebar states, plus
  populated filter/action regressions. Do not hide functionality to save space.

## Sidebar selection and expansion

- Derive selection from the shell's active workspace destination, synchronized with
  the router; never persist a separate selected menu item. Tab switches, browser
  history, deep links, reload and business scope changes must use that same source.
- Keep disclosure state independent and scoped to user/business. On active
  destination, scope or accordion-preference changes, reveal its ancestors using the
  configured sibling accordion rules. Users may still collapse a branch until the next such change.
- The current leaf owns the full-row accent background, 3px leading accent border
  and semibold accent text/icon. Expanded parents use a subtle neutral surface and
  chevron rotation; active ancestors use accent text/icon without a selection border.
- Compact mode promotes the hidden active leaf's top-level parent to the full
  selection treatment. Preserve tooltips, visible keyboard focus, native disclosure
  buttons, indentation, row geometry and reduced-motion transitions.
- Reuse NavigationTree and its semantic navigation accent/background tokens. Navy
  chrome resolves a readable accent from the host palette; light/dark/custom palette
  changes must preserve stronger active contrast than expansion and hover.

## Primary table workspace height (mandatory)

- Primary record lists must use `TableWorkspaceLayout`. Mark intermediate flex
  columns with `table-workspace-body` and list scrollers with `table-scroll` (or
  `table-workspace-records` for record lists). Do not add screen-local viewport
  subtraction, fixed table heights or maximum-height caps.
- Headers/toolbars retain natural height; the shared bounded scroll area consumes
  remaining space. Keep compact rows, native shared column geometry, sticky table
  headers/totals and pagination after the scroller. Never stretch rows or insert
  filler records. Shared DataTable only adjusts short-table footer translation;
  CSS owns page sizing. Preserve filtering, totals, paging and row interactions.
- Opt out for dashboards, editors, dialogs, embedded activity/history, analytics
  and multi-content workspaces. Touch/narrow layouts retain natural page scroll.
- See `docs/design/table-workspaces.md` for adoption and exceptions. Future primary
  table screens must follow this contract and verify resize, empty/error states,
  detail panels, theme, horizontal alignment and mobile overflow.

## Home internal sections

- Home's internal tab is scoped workspace view state (`homeTab`), independent from
  the global destination and Chrome-style workspace tabs. Default/reset to Summary
  for a new business/session; retain it across workspace tab switches. Never open
  a workspace destination just to select a Home section.
- Mount only the selected detailed section. Summary uses bounded agenda/activity
  previews and existing KPIs/actions, without duplicating complete sections. Keep
  company/fiscal/logo/subscription content in Business and finance queries on demand.
- Preserve owning permissions, scoped Query caching and section-level error/retry
  states. Profile drafts stay in their owning store; do not unmount a saving profile.
- Internal tabs are a single horizontally scrolling, keyboard-accessible tablist
  with an accent underline; reveal selection on activation/resize. Preserve mobile
  touch targets without changing global navigation chrome.

## Global sidebar density and categories

- Follow `docs/design/sidebar-navigation.md`. Desktop main/secondary/deep rows are
  34/32/30px, compact icons 36px, header 36px; use 18px Lucide icons with 1.75 strokes. Touch rows/header
  remain at least 44px. Keep existing widths and the narrow-screen overlay.
- The sidebar header is one collapse/expand target; do not add a second hamburger
  with the same action. Keep its separator and the shared tab-bar theme surface.
- Categories derive from the canonical tree, never duplicate destination menus.
  `collapsedCategories` is persisted per user/business independently from
  `expandedNodes`. Active route changes reveal its category and ancestors; an
  explicitly closed active category still names the current page. Compact mode
  displays all permitted root icons and preserves disclosure preferences.
- The main tree scrolls independently; Premium and Settings belong to the compact
  Configuration footer. Keep them permission-filtered and outside the scrolling
  region. No promotional banner or second sidebar.

## Business administration screens

- Reuse the native BusinessProfile, BusinessMembers and BusinessDocuments in Home
  and Settings; do not fork profile/fiscal editors or send members to a legacy page.
- Membership role changes exclude self, owner, peers and unknown roles; use the
  existing member metadata, scoped profile and invitation APIs. Confirm invitations,
  removals and role changes. A saved invitation does not imply email delivery.
- Private documents retain original IDs, categories, review states and existing
  multipart contracts. Limit uploads to the Flutter-supported PDF/JPG/PNG/WebP
  formats and 20 MB. Fetch short-lived download URLs without application credentials;
  abort stale requests and revoke preview object URLs.
- Keep administration drafts in scoped incomeDrafts and filters in scoped
  businessManagementViews. Preserve shell leave guards and block uncertain writes
  until explicit review. Primary lists use TableWorkspaceLayout; internal tabs use
  table-workspace-host/body, with natural scrolling while an editor is open.

## Global sidebar accordion

- Use `setNavigationBranchOpen` and `revealNavigationPath` from the canonical
  navigation registry. Automatic collapse defaults on for main categories, root
  modules within a category, and nested sibling groups. Only close siblings of
  the same parent; preserve descendants of closed groups for reopening.
- Expose “Contraer automáticamente” / “Automatically collapse” under Settings →
  Navigation → Menu behaviour and quick preferences. When disabled, allow multiple
  categories and groups to remain open. The existing preferences hook persists
  this option per user in this browser; do not send an undocumented backend field
  or claim cross-device synchronization. Expansion remains scoped by user/business.
- Category headers use neutral theme surfaces, bold uppercase 11px text, 28px
  desktop height and 44px touch targets. Keep all headers accessible.
  Apply the same rules in compact flyouts. Disclosure never changes page or tabs.
- Active leaves alone get the strongest filled selection. Active ancestors use
  accent text/icons and informative titles, even when collapsed; compact ancestors
  retain an edge indicator without a selected-leaf background. Expanded inactive
  groups use only a restrained neutral tint.
- Use 12px then 10px nested indentation and wrapping labels, keeping 44px touch
  targets. Restore manual scroll per expanded/compact mode; route changes reveal
  the active item inside the tree without scrolling the whole page.

- Invoice-side bank linking reuses BankMatches with requiredInvoiceId and the shared
  linkBankInvoices write. Keep bank entitlement, role, issued-document checks,
  explicit replacement confirmation and uncertain-write locks. Manual selections
  must remain positive/unlinked and be revalidated before writing. Do not infer
  receipt or quotation reconciliation endpoints from the invoice contract.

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

## Contextual calendar and map planning chat

- Reuse `CalendarPlanning`, the shared `HexoraChatComposer` and `AssistantText` for
  calendar and map event/visit planning; do not fork a second planner or reuse the
  general assistant's conversation cache. Map adds selected client context, calendar
  uses its selected date. Explicit user dates/clients override contextual defaults.
- `planningKey` isolates temporary conversations/proposals by user, business, source
  and date. Drafts are scoped workspace state; tabs retain them, reload does not
  imply durable chat history. Abort preview requests on context changes and ignore
  stale results. Keep permission checks: owner/admin/co-admin plus AI feature.
- Retain event/route preview, review/edit, reorder/recalculate and explicit confirm
  endpoints. Map proposal edits open the existing calendar editor with `aiContext`
  so success and uncertain writes update the originating proposal cache. Never
  silently save from chat, bypass group validation or retry uncertain writes.


## Compact dashboard layout

- Internal horizontal tablists and section tabs must keep natural height (Home:
  38px desktop, 44px touch), never absorb spare grid/flex height. Shared workspace
  layout reserves growth for content, not navigation or controls.
- Home Summary keeps four KPI cards on wide desktops, compact natural-height
  previews and curated shortcuts; it must not reproduce the entire menu.
- Preserve invoiceCounts semantics: “With payments” includes partial payments and
  is a document count, not settled revenue. Distribution graphics use these same
  real counts; missing/error data is not zero. Do not invent historical trends.
- Use existing theme tokens, permission-filtered actions and scoped Home tabs.
  Shortcut defaults are curated, not inferred usage or a new saved preference.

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

## Global motion system

- Follow `docs/design/motion.md` and `components/motion/`. Centralize all timing,
  easing and distance values in motion.css; preserve the OS reduced-motion setting.
- Animate changing content only, never key/remount the shell or editor to animate.
  Use semantic tabpanel identity or data-motion-key for internal changes; query
  refresh, typing and streaming are not entry events. Keep footers and navigation
  stationary. Workspace fade deliberately avoids fixed-descendant transforms.
- Reuse AnimatedCollapse (keepMounted for local form state), useWorkspaceMotion,
  useAppendMotion and useMotionDismiss where their lifecycle contracts apply.
  Never defer writes or duplicate confirmations for an animation. Transactional
  modal close may stay immediate; preserve existing focus/dirty-state guards.
- No staggered tables/history, financial counters, artificial delays, transition:
  all, permanent will-change or new animation dependencies. New messages alone may
  fade; initial/prepended history and text edits stay still. Retain scroll ownership.

## Mandatory user feedback (toasts)

- Every meaningful user-initiated data modification must communicate its outcome.
  Follow `docs/design/feedback.md`; it also tracks which modules are migrated.
- Use only `src/components/toast/toast.ts` (`toast.*`, `trackOperation`); the
  shell mounts the single `ToastViewport`. Never add per-screen toast systems.
- Show success only after the server confirms. One keyed toast per operation,
  updated loading → success/error. Offer Retry only when repeating is safe;
  after uncertain writes, point to the existing reload/recovery path instead.
- Keep field validation inline, persistent events in the notification centre,
  and autosave as subtle inline status. No toasts for navigation, search,
  filtering or background refreshes.
- Mark new bottom-anchored controls with `data-toast-avoid`. Preserve live-region
  announcements, focus, reduced motion and existing duplicate-write protections.

## Document-design preferences

- Preferences → Document design exposes the existing business billing-profile
  design. Reuse DocumentDesignPreferences and FiscalEditor/useBusinessProfile;
  never write layout/font/color fields to user preferences or invent per-document
  type overrides. Invoice, receipt and quotation designs share these defaults.
- Keep canWriteDocuments checks, user/business-scoped drafts and query keys,
  stale-value checks, uncertain-write recovery and the original PDF preview route.
  Opening the design entry selects Documents without marking the draft dirty.
  Historical documents and generated PDFs are not regenerated by changing defaults.

## Mobile workspace navigation

- Follow `docs/design/mobile-navigation.md`. Below 701px use the full-width shell,
  52px top utility row, modal NavigationTree drawer and compact workspace title /
  history switcher. Never reserve a compact desktop sidebar column on phones.
- Preserve desktop preferences separately from transient drawer state. Keep every
  action reachable through the expandable utility controls; use measured popover
  space, native modal focus handling, safe areas and 44px touch targets.
- Use ResponsiveStepper for sequential workflows; retain the feature's original
  step validation and callbacks. Keep independent proposal editor tabs independent.
  Financial fields scroll above the footer within available shell height; never
  guess viewport offsets or hide editing-mode controls with collapsed steps.
- Test all six phone widths in mobile-shell.spec.ts and populated drafts separately
  from the registry-wide empty/error audit. Browser resizing is not a substitute
  for physical mobile keyboard and screen-reader testing.

## Template and conversion integration

- Template library selection callbacks return whether the selection was accepted;
  keep the catalogue open after cancelled or blocked replacement. Preview keys
  include their library/recommended source, and resolve again after async loading.
- Template AI captures the proposal's source content, warns before replacing newer
  edits and aborts pending requests on leaving. Reuse the optional shared composer
  dictation controls; voice is opt-in and never submits a message or applies a proposal.
  Preserve typed text, scope/context cancellation and uncertain-save recovery.
- Quotation conversion validates the returned business-scoped draft and distinguishes
  new/recovered drafts. Keep the explicit confirmation, stale-data checks, read/write
  permissions and timeout locks; HTTP 408 is an uncertain write. Do not claim that
  frontend checks make conversions atomic across independent sessions.


## AI chat dictation

- Reuse `components/chat/use-voice-input.ts` and `voice-input-control.tsx` for React AI dictation; shared composer consumers opt in with `voice` and an appropriate `voiceContext`. Human chats do not opt in implicitly.
- Dictation appends live recognition to the draft, never sends, saves or confirms. Preserve existing text, limits, typed edits, scoped drafts, permissions and explicit review. Stop on context changes/unmount and keep unsupported-browser and permission fallbacks visible.
- Browser recognition requires a compatible secure context; do not promise universal browser support or claim device validation from compilation alone.

- Business member/document mutations must use the shared toast runtime, while
  retaining inline recovery messages and uncertain-write locks. Do not introduce
  module-specific fixed toast layers.
- Keep invoice AI forms flexible within the mobile workspace; verify attachment
  sending and conversation visibility after inserting a pending-proposal banner.
  Do not add size containment to the AI grid without a consumer and regression
  checks for both desktop and mobile rendering.

- Bound the desktop document AI grid row with `minmax(0, 1fr)`. Keep proposal review content in its own scroll region and acceptance/edit actions outside it. Test long proposals in short desktop viewports and mobile, including confirmation cancellation and editing applied lines.

## Shared confirmation and feedback contract

React application decisions must use `components/confirmation.tsx` and await the
result, including navigation guards. Use descriptive localized actions; destructive
colour is reserved for deletion. Pass async work through `onConfirm` when the modal
should remain busy. Preserve scope checks, validation and uncertain-write locks;
never blindly retry a possibly completed write. Reuse the sole toast service and
announce success only after backend confirmation. Browser alert/confirm/prompt are
prohibited for application flows; retain beforeunload for browser tab-close protection.
See `hexora-web-react/docs/design/feedback.md` from the parent repository.

Mount ToastViewport and ConfirmationViewport exactly once at the application root (`main.tsx`), outside SessionProvider and the business workspace, so all screens share feedback. Preserve user/business scope cleanup; never add screen-local service hosts.
