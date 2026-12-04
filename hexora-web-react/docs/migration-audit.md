## Home internal sections — 2026-12-03

Replaced scroll anchors with a compact accessible internal tablist. `homeTab` and
selected bank context live in the existing scoped workspace store, survive workspace
switches and reset on business changes. Summary keeps the greeting/date, invoice and
active-client KPIs, shortcuts, at most three daily events and three recent invoices,
with links to details. Business owns the complete existing profile and subscription;
Agenda keeps workday/work information; the other sections retain their integrations.
Only active details mount. Banking/private-document/news queries no longer start on
Summary. Existing scoped Query caches are reused. Activity has its own loading/error
and retry state. Profile tabs are locked during saves, preserving write guards.

Validation: production typecheck/build and 48 desktop/mobile browser fixtures passed
for Home, dashboard and profile workflows, including section caching, workspace-tab
retention, keyboard navigation/320px overflow, AI handoff, role guards, retries and
business isolation. No live business writes or deployment performed. Pending bilingual
notes: ../release-notes/react-web-preview.md (`react-web-preview`).

## Sidebar active hierarchy — 2026-12-03

The shared navigation tree now reserves its accent background, 3px indicator and
semibold accent text/icon for the current page (or its top-level compact proxy).
Expanded parents use a subtle neutral surface; active ancestors use accent text/icon
without a selection border. Host palette tokens also resolve readable navy chrome.
Dimensions, chevron animation, focus, tooltips and menu structure are unchanged.
Selection continues to derive from the shell workspace destination/router; ancestor
reveal and flyout cleanup also respond to business scope changes. Disclosure remains
independent and persisted in the existing user/business store.

Validation: typecheck/production build, 5 navigation model tests and 12 desktop/mobile
production browser fixtures covering the tree, permissions, keyboard, tabs, compact
mode, light/dark/navy hierarchy, Back and reload. Business scope handling was reviewed
in source; live organization switching and arbitrary custom palettes were not tested.
Not deployed. Rules: AGENTS.md and ../calendar_app_frontend/docs/design/surfaces.md.

# Hexora web migration audit

## Conversational Create Group — 2026-12-03

Welcome's Create Group action now lazy-loads the native React setup dialog instead
of opening Flutter. Shared `ConversationalForm` owns deterministic step navigation,
conditional questions, editable answers, validation, progress, form mode and final
review; the owning feature retains API calls and account-scoped session drafts.
Desktop uses a centered dialog; phones use the full screen with 44px controls,
16px inputs, keyboard focus, reduced-motion support and semantic light/dark surfaces.
No AI call, new group types, backend change or financial calculation was added.

Fields and payload were matched to Flutter's CreateGroupData, CreateGroupUseCase,
Group.toJsonForCreation and GroupApiClient: name, optional sector/activities and
description; required legal identity and billing address; optional contact details;
currency/VAT/language defaults; optional photo and email/role invitations.
POST `/groups` retains the authenticated user's owner identity. Photo upload reuses
the existing group-scoped SAS validation, credential-free Azure PUT and photo PATCH.
The returned group is validated before adding it to the account's business cache.
Member invitation email/role fields preserve the existing creation contract; this
is not a new user-directory selector. The authenticated profile does not expose
email, so self-invitation validation remains with the server.

Confirmation is required before creation or invitations. An uncertain result stays
locked across dialog closure/reload to avoid duplicate creation; users are directed
to check their group list. Confirmed creation is retained before image upload so
image retries never repeat POST `/groups`. Drafts use sessionStorage scoped by user;
photos remain in memory and must be selected again after closing. Storage failure
falls back to memory. Backend authorization and invitation delivery are not inferred
from a successful frontend request.

Validation: full build/typecheck and eight creation/image-contract unit tests passed.
21 Playwright fixture checks passed across desktop, touch tablet and
phone, including Spanish/dark 320px layout, centered desktop geometry, required-field
focus, conditional questions, final-review payload, draft retention/account isolation,
permission rejection, uncertain-write recovery and image-retry duplicate protection.
Screenshots were inspected. Live endpoint validation, actual Azure upload, invitation
delivery and physical-device verification remain pending. This feature is local and
not part of the earlier responsive production deployment. Release draft remains
`../release-notes/react-web-preview.md` (`react-web-preview`).

## Integrated financial table totals — 2026-12-03

Invoice and receipt registers reuse `FinancialTableFooter`, a native sticky `tfoot`
inside the same `DataTable` and scroll container as the header/body. The summary
uses the current ordered columns, spanning only the leading descriptive columns,
with normal numeric cells and the trailing actions cell retained. Shared padding,
right alignment, tabular numerals, 40px row height and semantic surface/border tokens
replace the independent summary cards. Pagination follows the table. No offsets,
width measurement scripts, independent flex distribution or separate scroll syncing.
Each currency has its own row; incomplete-data disclosure remains available.
The existing invoice/receipt aggregation and money formatting functions are unchanged;
they still consume all filtered records, before pagination. Shared card-mode CSS
provides labelled compact totals if a consumer opts into mobile cards; these two
registers retain their existing horizontally scrolling mobile tables.
Build/typecheck and 12 calculation/contract unit checks passed. Browser checks cover
native cell boundaries/padding, footer height, vertical/horizontal scrolling, changing
column widths, sidebar/window resizing, pagination/filtering, currencies, incomplete
values and receipt workflows in desktop/mobile emulation with light/dark locales.
This is a local change, not deployed; physical-device validation remains pending.

## Recurring-invoice loading investigation — 2026-12-03

Matched the reported client-directory and series error banners to Recurrences.
Removed an assumed 200-row pagination loop from client loading: Flutter’s existing
ClientsApi.list contract returns a complete array and does not advertise pagination.
Scope validation remains mandatory. HTTP, network and schema failures now expose
a bounded diagnostic without payload values, rather than identical generic errors.
Build/typecheck and four desktop/mobile fixture cases passed (including 250 clients,
HTTP failure, retry and invalid-series data). This fixes a reproduced pagination
compatibility issue; the user’s actual series response has not been supplied, so
the reported live failure is not claimed resolved.

## Telegram selected-chat parity — 2026-12-03

Source: Flutter `telegram_section_screen.dart` (`WorkspaceHeader`, `TopicTabs`,
forum body) and `components/telegram_chat_view.dart` (message list, bubbles,
media card, composer), `telegram_domain.dart` send/poll flows, the three picker
dialogs and `TelegramApiClient`. React now renders the white header (avatar,
title, More actions → Refresh/Export), forum topics as an accessible tablist that
always selects the saved or first topic (the former “All messages” option is
removed for parity), accumulated history with “Load older”/beginning marker,
localized Today/Yesterday/long-date separators, five-minute same-sender runs,
outgoing detection by digits of `telegramUserId` (chat/channel senders never
outgoing), edited/forwarded/reply metadata, #/@ highlighting and document cards.
PDF cards preview in a dialog through `HexoraPdfViewer` and download via the
existing authenticated document endpoint; message-provided URLs are still never
used. Non-PDF documents download directly; other media show metadata only.

Composer: reply target, up to 10 attachments, collapsible attachment list,
auto-growing input, Enter/Shift+Enter, “Send N files”, file/client/worker/budget
actions (inline on desktop, menu on ≤700px). Send selection matches Flutter: text
→ POST `messages` (`replyToMessageId`, `forumTopicId`); one upload → `documents`
with `file`; several uploads or budgets → `files[]` + JSON `presupuestoIds` (server
renders budgets). 413/401/403 map to specific messages; unknown/5xx/408 keep the
duplicate lock. Pickers reuse existing endpoints and parsers: clients, invoices,
receipts, structured quotations (`/pdf/preview`, `%PDF-` checked), worker
`totals` + `export/pdf/preview` (404 month fallback as in Flutter, `canReadWorkers`
gate) and budgets (server totals only, draft confirmation). Polling uses
`afterMessageId` every 3 s while visible, merges into the cached first page and
auto-scrolls only near the bottom. Shared `RowActions` triggers are now
`type="button"`; inside a form the mobile attachment menu previously submitted it.

Validation: typecheck of `src` and 14 new contract unit tests (226 unit tests
total) passed; 30 Telegram + 8 Business Chat desktop/mobile browser fixtures passed
on the production bundle, including the new selected-chat scenario, mobile 320px
overflow and the premature-submit regression. The full browser suite has 13
desktop failures in documents, column filters, income, menu, premium and
bar-position specs that reproduce identically without the `RowActions` change; they
are unrelated to this increment. A concurrent edit in
`tests/browser/proposals.spec.ts` currently fails `tsc -b` (unused `info`). No live
Telegram account, sends or PDF fidelity were exercised; live validation pending.

## Document history timeline — 2026-12-03

The shared document details history now uses canvas-based timeline rows, author and
date metadata, version transitions, field summaries, edit reasons and keyboard
expandable recorded changes. Existing history ownership validation remains in the
fetching component. Optional legacy date/user/version aliases are retained; missing
change values are disclosed rather than reconstructed. Event titles derive from
recorded event type, not current document status. Build/typecheck and six
desktop/mobile document-details browser fixtures passed, covering invoices,
receipts and quotations, expansion, PDFs and navigation. Live history validation
remains pending.

## Receipt register parity — 2026-12-03

Audited Flutter `receipts/views/group_receipts_view.dart`,
`receipts/widgets/receipt_list_item.dart`, `models/receipt/receipt.dart` and the
React invoice register. The React receipt list now has per-status counts in its
tabs, the invoice column order (number, date, client, status, sending, taxable
base, total), sending badges with sent time or backend error as a hint, column
filters/sort for sending and taxable base, a debounced search that also matches
line concepts, notes and amounts, an icon refresh and clear action, record count,
icon pagination and filtered per-currency totals.

Wire semantics follow Flutter: nested `totals` take precedence over legacy
top-level `subtotal`/`total`; rows group, sort and filter by `issueDate`, falling
back to `registeredAt`/`createdAt` for drafts; receipts without a currency are
shown in EUR (issuer snapshot currency when present) instead of "—". Totals only
add server amounts with Decimal per currency; nothing is recalculated. New schema
fields are optional and fall back to null when malformed, so one bad cell never
rejects a document. Spanish copy uses receipt (masculine) wording: Emitido,
Enviado, No enviado; draft rows read "Borrador" instead of the plural tab label.

Not migrated (write workflows that need confirmation parity first): batch
"Emitir todos"/selected issue, mark sent/unsent, delete from the row menu, Excel
export of the filtered list and the Flutter column-visibility menu. Concept and
notes columns were not added because the shared React table has no
column-visibility control yet; both remain searchable.

Validation: build/typecheck passed; unit tests passed including 6 new receipt
presentation tests; 6 new desktop/mobile receipt-register fixture cases and the
16 document-detail cases passed. The shared column-filter spec now measures a data
row rather than the month header; it still fails later on Notifications (no
table), unrelated to receipts. The documents spec "receipts: create…" Save-draft
assertion fails identically with the previous list and schema. Live authenticated
validation remains pending.

## Independent Propuestas / Presupuestos — 2026-12-03

The Operations category has independent `proposal-group` and `quotation-group`
branches in the canonical tree. `/proposals` is the new commercial-document list;
`/presupuestos` remains the financial quotation list. Existing editor/resource
routes and saved document IDs remain unchanged. Listings reuse the shared table
implementation with independent scoped filters and table state, relevant title or
financial-total columns, and only their own creation action. Ancestor expansion,
compact flyouts, permissions and the approved chrome palette are preserved.

Classification follows Flutter `models/presupuesto/presupuesto_kind.dart`:
explicit `presupuestoKind` takes precedence; only records without it infer a
commercial document from `proposalTemplate`. List, edit and PDF routing use this
same rule. No records, database types or historical PDFs are rewritten.

Conversion audit: Flutter's `presupuesto_invoice_conversion_view.dart` requests
`PresupuestoKind.structured`; React's existing conversion posts to
`/presupuestos/:id/convert-to-invoice`. The standalone conversion now selects only
issued structured quotations and rechecks scope, identity, status and kind before
writing, preserving confirmation and uncertain-write protection. Proposal detail
operations already support invoice, advance/final invoice and receipt actions;
those contextual operations remain untouched. No new conversion was introduced.
The shared `/presupuestos/pdf/all?groupId=...` endpoint has no verified kind filter;
its existing export remains explicitly labeled as including both modules.

Proposal rich text, sections, template AI, images, variables and PDF preview retain
their existing workspace. Structured quotation editing retains the shared financial
editor, calculations, groups and AI. This change establishes navigation separation,
not new editor capabilities or live backend verification.

Validation: build/typecheck passed; 221 unit tests passed (one existing skip).
All 48 selected desktop/mobile fixture cases passed across the final suite and
targeted rerun, including proposal issuance, AI templates, PDFs, contextual
conversions, independent lists/filters, compact navigation and conversion guards.
Live authenticated validation remains pending.

## Native Home business profile — 2026-12-03

Audited Flutter `dashboard_preview/business_profile_card.dart`,
`billing_profile_inline_editor.dart`, `BillingProfileApi`, `Group.toJson`,
`UpdateGroupUseCase`, `UploadGroupPhotoUseCase` and `blob_server.dart`.
The Home card now has inline name/description/contact editing, separate photo/logo
controls, critical versus optional setup issues, and native fiscal configuration.
General, Contact, Documents and Region retain fiscal fields, IBAN, VAT/currency,
language, logo, layout, accent, font and scale. Spanish postal autofill follows the
Flutter mapping. PDF design previews use the shared viewer and saved issuer data;
preview never saves edited fiscal fields. No historical document regeneration.

Contracts follow the existing Flutter calls: GET/PUT `/groups/:id`, group image
SAS POST plus credential-free Azure PUT and PATCH `/groups/:id/photo`, billing
GET/POST, website-only PATCH, separate logo multipart upload and invoice-design
preview POST. Canonical group updates preserve existing sector, activities,
roles, members, business hours and other supported configuration. Contact-only
billing updates preserve banking, tax and branding values from the latest profile.
Group identity and every billing response are checked for business scope.

Business identity editing uses owner/admin/co-admin access; fiscal edits/uploads
also require billing permission. Drafts use the scoped workspace editor store and
existing unload/business-switch protections, survive tab navigation, and ask before
discard. Saves lock synchronously, detect stale edited fields and retain partial
success without repeating an already-confirmed identity write. Unknown results lock
writes until explicit authoritative reload. Images save separately from text drafts.

Validation: build/typecheck, 8 unit tests, 40 Vite desktop/mobile Home/profile browser
fixtures and 24 profile fixtures against the production bundle passed. Coverage
includes normal/failed/partial/uncertain saves, duplicate prevention, stale data,
independent uploads, invalid image content, permissions, missing-profile creation,
preview failure without saving, draft retention, Back navigation, business switching,
and 320/768/1440 layouts. Desktop dark screenshot inspected. Browser emulation and
API fixtures only: real uploads, live PDF design fidelity and real devices remain
unverified. This increment is local and has not been deployed.

This supersedes the older Home profile-editing legacy-link boundary below. The
broader Settings page (membership, roles, danger zone) is outside this card migration.

## Mobile recurring receipt presentation — 2026-12-03

Inspected Flutter `receipts/recurring/recurring_receipts_screen.dart`, the active
`recurring_series_list_view.dart`, its filters and selected-series drawer. The
current Flutter list uses a selected-series panel spanning available width below
720px; `RecurringSeriesCard` is present but is not mounted by this active list.
React adapts the active selected-series interaction with a native modal summary,
full-screen below 720px, and compact touch rows plus collapsed filter controls.
Search, filtering and pagination remain mounted behind the panel; Escape/back
restores focus. Existing shared mutation handlers preserve confirmation, permissions,
busy and uncertain-write checks. No new data writes or unverified totals.

Scope is the list and supported series summary/actions. Flutter's generated receipt
history, preview, create/edit and run-now workflows are not claimed as migrated.
Those require their own API/permission/document parity work. The native dialog
uses full-screen mobile presentation for focus trapping and safe-area handling.

Validation: full build/typecheck, 4 workflow unit tests and 10 targeted browser
fixtures passed. Coverage includes 320/600/720/900px, EN/light and ES/dark,
focus restoration, cancel/accept confirmations and preserved search. This remains
fixture-only; live authorized validation and deployment are pending.

## Recurring receipt list UX — 2026-12-03

The existing recurring-receipt workflow now uses ModuleHeader, Toolbar, shared
column filters, responsive DataTable rows and counted pagination. Search matches
series names/IDs and populated client names. Dates are formatted in the browser's
local zone (disclosed below the list); date-only values retain their calendar day.
Statuses and frequencies are localized. Empty/error states do not render stale
rows, and filtering resets/clamps pagination. Creation and rule editing stay in
the existing app; pause/resume/cancel requests, confirmations and uncertain-write
locks are preserved. No financial or scheduling API changes.

Validation: 4 income workflow unit tests and 6 targeted desktop/mobile browser
fixtures passed (EN/light, ES/dark, 320px, search, pagination, pause/cancel).
Full build/typecheck encountered unrelated errors in document-contracts.ts,
invoice-group-controls.tsx, invoice-lines.tsx and invoice-groups-ai.test.ts during
concurrent invoice work; no full-build success is claimed. Live validation and
publication remain pending.

## Populated worker time records — 2026-12-02

View hours now uses shared DataTable rows and RowActions for saved records, with
calendar date badges, completed/running states derived only from end timestamps,
durations, breaks, notes and time ranges. Overnight records include the end date.
Missing days remain optional with authorized creation controls. Contextual edit
and confirmed delete retain existing permission, locked-edit and busy safeguards.

Monthly chips and the footer use authoritative server totals; record counts come
from loaded entries. Default hourly rate is labelled explicitly and never used to
recalculate historical pay. The footer offers Record hours, and narrow layouts use
the shared responsive table presentation. Inactive rows remain on the workspace
canvas under the shared surface contract rather than copying white row backgrounds.

Validation: build/typecheck, 10 worker unit checks, 16 existing hours browser checks
and 4 new populated-record checks passed. New coverage includes desktop/mobile,
light/dark, 320/768px overflow, overnight/running/locked states, contextual actions,
and footer creation. Fixture validation only; live acceptance remains pending.

## Worker annual hours overview — 2026-12-02

View hours now replaces the directory with a year/month navigator and the existing
worker-hours workflow. It follows Flutter's `worker_monthly_overview_inline.dart`
and `month_list.dart`: twelve scoped monthly `/totals` requests using local month
boundaries, without recomputing pay. Query keys reuse the entry editor's invalidation
scope; failed months show unavailable values, independently of entry loading.
Worker list placeholder data is retained only within the same business/user and
status while the period changes. Navigation preserves scoped drafts and existing
permission checks, confirmations, uncertain-write locks, imports and PDF exports.

Desktop uses the shared DataTable for month totals and the selected-row indicator.
Mobile uses an accessible month select. Options groups existing entry/report/import
controls; the worker header retains authoritative pay and advance values. Empty
months offer entry creation only to authorized users. No backend changes.

Validation: build/typecheck, 10 worker unit checks and 16 desktop/mobile browser
fixtures passed, including light/dark overview, year/month navigation, retained
period drafts, read-only access, creation/edit/delete, advances, Excel import/export
and payroll/calendar PDF previews/downloads. Fixture-only validation; live account
acceptance and deployment remain pending.

## Business activity notification inbox — 2026-12-02

Grouped recent/last-seven-days/older list with responsive detail pane, metadata,
relative times and localized known titles; unknown notification content retains
server fallback. Reuses scoped list queries, existing column filters and pagination.
Opening never mutates read state. Explicit read/unread uses PATCH /notifications/:id
with only isRead and validates returned recipient, business, ID and new state.
Important audit difference: Flutter's markNotificationRead calls /:id/read, which
the inspected backend routes to the separate JobNotification model. React uses the
NotificationUser update route instead; job/user-global experiences remain separate.
Read errors preserve content and request refresh before retry. Document shortcuts
reuse DocumentDetail's scoped read; recurrence shortcut preserves existing state and
blocks while its editor is dirty/busy/uncertain. No arbitrary payload URLs are followed.
No bulk deletion, background job actions or notification ownership changes.

Validation: production build and four notification unit tests passed. Two mocked
browser tests passed (desktop/mobile), covering explicit read updates, permission
failure recovery, pagination, filters, business isolation and 320/768/1440px widths.
Resize assertions wait for the existing navigation collapse transition to settle.
Detail screenshots inspected on desktop/mobile. Live backend writes and shortcut
navigation with real documents remain unverified; no production data was changed.
Final typecheck rerun encountered unrelated concurrent worker-hours/worker-list
type errors; the earlier production build passed before those workspace edits.

## Settings layout — 2026-12-02

The full Settings page reuses QuickSettings with an expanded presentation:
compact navigation and appearance/language sections plus account/business context.
Container-width breakpoints stack the layout on narrow workspaces. Theme choices
retain their existing values and the shared semantic palette; sync notices preserve
the existing retry/local-position behavior. The popover retains its compact controls.

Validation: build/typecheck and 8 API unit tests passed; 4 light/dark desktop/mobile
layout fixtures passed, exercising 1440/768/320px widths and display/language changes.
Four existing load/save failure and retry browser fixtures passed. Two existing
bar-position cases fail before preference interactions on an unrelated toolbar
height expectation (expected 44px, actual 50px). Live account synchronization and
native-device validation were not performed. No deployment or publication.

## Shared receipt and itemized quotation creation modes — 2026-12-02

Receipts now use the shared client → lines → review wizard for creation as well
as editing. Receipts and itemized quotations expose Manual/AI Chat/JSON through
the existing editor; quotation templates remain independent. They reuse the
invoice conversation/proposal presentation, scoped editor state, review/footer,
explicit apply confirmation, stale-proposal guards and authorized PDF viewer.

Document-specific adapters match Flutter's `currentLines`/`history` JSON and
multipart `file` contract at `/receipts/:id/lines/ai-chat` and
`/presupuestos/:id/lines/ai-chat`. Receipt previews send `draftLines`; quotation
previews send `blocks`/notes/recorded advance percentage. Receipts retain their
quantity × price rules without adding VAT. Quotation non-billable content remains
outside billable AI replacements. JSON applies validated lines locally rather
than invoking the separate legacy import endpoint.

These APIs require a saved ID: an explicit Prepare draft action uses the existing
confirmed save and authoritative reload, allowing only an empty new draft or
valid existing content. Opening AI never saves or issues implicitly. Unknown
save outcomes keep duplicate-write locks; failed chat retains input/attachments.
Receipt manual fields remain specialized instead of acquiring invoice-only groups
or payment controls. Saved PDFs still require an ID; live API/PDF parity is pending.

Verification: build/typecheck and 178 unit tests passed; all 54 production-bundle
document browser checks passed on desktop/mobile, excluding the development-only
HMR test. Four additional rerun checks cover failed AI attachment retention and
document-specific PDF request payloads. Requests use fixtures, not production.
Pending bilingual announcement: `../release-notes/react-web-preview.md`,
`announcement_key: react-web-preview` (draft, unreleased).

## Review PDF panel presentation — 2026-12-02

Saved document review opts into the shared PDF viewer's title/header presentation:
PDF preview, actual draft-state badge, refresh and expand/restore actions. The
toolbar groups page navigation, zoom, fit, download and print. The existing viewer
and original PDF bytes remain unchanged; header travels with the expanded viewer.
Fit width measures the actual scroll viewport, including its scrollbar. Other PDF
consumers keep their existing toolbar; no PDF template, calculation or save logic
changed. This is a styling refinement, not a separate public announcement.
Build/typecheck passed. Review browser run: 9 passed, 1 skipped, 2 failed on the
existing expectation that an unchanged saved draft has an enabled Save button.
No save/issue behavior was changed here. New header, draft badge, expansion/restore
and fit-width assertions passed for invoices, receipts and quotations on desktop
and mobile. Desktop fixture screenshot inspected; live PDF contents not changed.

## Invoice register multiple selection — 2026-12-02

React invoice rows now support Ctrl/Cmd toggling, Shift ranges in filtered/sorted
order, additive Ctrl/Cmd+Shift ranges, a selected count and clear action. Selection
is independent of document details and prunes hidden/removed IDs; business/user
changes clear it. Existing normal-click details and action menus remain available.
No bulk write actions or financial calculations changed. Shared table selected
surfaces provide the light/dark highlight and primary indicator.
Build/typecheck, 3 invoice presentation unit tests and 12 desktop/mobile browser
fixtures passed (English/light and Spanish/dark). Ctrl-click is dispatched in the
fixture because macOS reserves physical Control-click for its context menu;
Cmd-click and Shift-click use browser mouse input. Live data validation remains
pending.

## Bank suggested linking panel — 2026-12-02

Compared Flutter `statements_ai_match_suggest_dialog.dart` and
`StatementsApi.aiMatchSuggestions` with backend `buildAiStatementMatchSuggestions`.
React Link opens a responsive right-side dialog with details/link tabs, default
best suggestion, ranked combinations, month groups, date/difference sorting,
explanations and existing-link/conflicting-confidence warnings. Requests use the
same POST /statements/entries/:id/ai-match-suggestions parameters and scoped cache.
Validated entry, direction, document kinds/IDs and confidence values; never follows
an arbitrary response-supplied apply URL. Confirmation uses existing invoice/expense
link endpoints and existing uncertain-result locks. No auto-link or financial changes.
Manual selection and unlink remain accessible on lookup errors and empty results.
Transaction header does not infer a currency missing from the statement API.
Build/typecheck and 5 contract/status unit checks passed. Four desktop/mobile
bank-action fixtures passed, including combination linking, manual linking/unlink,
details, explanation, error fallback and overflow checks. Mobile screenshot inspected.
Live reconciliation, AI ranking and document preview parity remain unverified;
this panel displays document metadata, not a migrated per-candidate PDF viewer.

## Calendar event CRUD safeguards — 2026-12-02

Audited existing React create/edit/delete actions against Flutter's
`services/groups/event/api/event_api_client.dart` and the backend delete response.
Kept POST /events, PUT /events/:id and DELETE /events/:id, scoped permissions,
canonical edit fetch, confirmation dialogs and calendar cache invalidation.
Added synchronous duplicate-submit protection across calendar writes, disabled
editor fields while saving, and retained server validation feedback with the draft.
Six desktop/mobile fixtures passed for create, failed-save recovery, edit, cancelled
and confirmed delete, and read-only access. No live event mutations performed.
Final full build/typecheck passed after concurrent quotation changes settled.
Broader static-preview regression run: 44 passed; the two failure-message checks
were updated to expect the server feedback and passed on rerun (46 cases covered).
The earlier dev-server run was affected by concurrent hot reloads, so verification
uses the built preview instead. Build before running playwright.calendar-crud.config.ts.

## Recurrence register alignment — 2026-12-02

The recurrence list reuses invoice-register styling for compact rows and the same
semantic toolbar/search/header surfaces, amount alignment and selected-row border.
Recurrence-only CSS stays scoped to the main list, not the detail/template tables.
Preserved mobile row layout, column filters, pagination, sorting, permissions and
existing edit/remove/detail workflows. No API or scheduling changes. Build passed;
24 desktop/mobile recurrence fixtures passed before the final narrow-table sizing
adjustment, followed by focused desktop/mobile header-filter checks. Minor styling
change: changelog entry only; no new public announcement draft.

## Issued invoice editor reuse — 2026-12-02

Compared Flutter invoice_editor_controller_draft_flow.dart: issued updates use
the existing issued endpoint with a reason; draft saves use the draft endpoint.
React already had both routes and revision checks but routed issued documents to
generic line inputs without AI. Issued invoices now reuse InvoiceLines and
InvoiceAiChat, including local proposal review, manual groups/units/notes and
explicit save. Date/client behavior and request calculations are unchanged.
The invoice list exposes a permission-gated compact Edit action. Voided and
unsupported document variants remain excluded/read-only as before.

Proposal/preview-only validation uses a non-persisted reason placeholder so AI
can be reviewed before a real audit reason is entered; the form reason is never
filled automatically, and the actual save still rejects an absent reason.
No numbering, payment, VAT or PDF-generation changes. This is not a claim of full
Flutter parity: payment editing and unsupported document variants retain their
existing handoff. Build/typecheck and desktop/mobile issued-edit fixture tests
passed; live issued documents were not modified. Pending bilingual draft:
`../release-notes/react-web-preview.md`.

## Unsaved invoice AI — 2026-12-02

New invoices use POST /invoices/lines/ai-chat with groupId, clientId, currency and
the existing multipart message/history/lines/note/locale/grouping/attachment fields.
Saved invoices retain the ID-specific endpoint. Client selection is required.
The empty-draft preparation path has been removed. Proposals and their application
remain local until explicit confirmed Save uses the existing creation endpoint.
Generation locks competing editor saves; attachment-only messages are supported.
Backend errors retain text, attachments, proposal and conversation. Follow-up
requests include the current non-stale proposal, including its draft identifiers.
PDF preview still uses the saved-invoice endpoint; no unsaved PDF API was assumed.
Build/typecheck and desktop/mobile fixture tests cover unsaved multipart requests,
scope/client, no pre-save writes, editable applied lines, one explicit creation,
existing-ID requests, error retention and stale-proposal protections. Live API
availability and provider generation are not verified. Pending bilingual draft:
`../release-notes/react-web-preview.md`.

## Notifications presentation — 2026-12-02

Business notifications retain the same scoped GET requests, loaded-only filters,
pagination and read-only details. Compact search, message excerpts, unread icon/text
indicators and responsive rows use existing theme tokens. Explanations and the
current-app action link remain available in an expandable help section. Server
fallback titles/messages are preserved verbatim, not translated by inference.
No read-state mutations or new notification actions were introduced.

Validation: Vite production bundling and two desktop/mobile browser fixture tests
passed, covering search, pagination, scope switching, unchanged unread state and
layout widths 320/768/1440 with compact navigation. Screenshots reviewed. The latest
full typecheck is blocked by unrelated worker-module errors in time-entry-editor
and worker-hours; live notification data and dark-mode visual checks remain pending.
Pending bilingual draft: `../release-notes/react-web-preview.md`.

## Utility context controls — 2026-12-02

Preserved shared top/bottom utility bar, actual logo/business avatar and native
business select. Both controls retain 36px heights, 28px imagery and compact
spacing with the subtle separator; chevrons explicitly share 14px/1.75 geometry.
Hover/open feedback uses host navy/theme tokens. Native select `:open` drives
rotation (where the browser exposes it), with reduced-motion override; existing
tooltips, keyboard semantics and focus rings remain. The Hexora logo still
navigates to the business chooser, not a dropdown, so no artificial expanded state
or changed navigation was introduced. No backend changes or public announcement
draft for this minor styling refinement.

Validation: build/typecheck and eight desktop/mobile utility-bar fixture tests
passed, including top/bottom geometry, control/image/chevron sizes, keyboard focus,
native desktop picker open rotation, business switching and preferences. Native
picker dismissal in headless macOS Chromium required focus transfer after Escape;
mobile native-picker animation and other browser engines still need manual checks.

## Bank document link status — 2026-12-02

Compared Flutter's statements_all_data_table_row and existing backend invoice and
expense link routes. React now displays link status in the transaction table and
detail view from document identifiers, not optional document numbers. Supports
Flutter's legacy negative-entry invoice-ID fallback and ID aliases. Local No
procede remains explicitly local; linking clears that local marker. Linked is not
a full-payment or amount-match claim. Direct Link document / Change links buttons
reuse the existing confirmation dialog, scoped candidate queries and replacement
payloads, including explicit empty arrays to unlink. Existing backend permissions
and accounting calculations are unchanged. Expense candidates now retain their
statementEntryId for already-linked warnings. Automatic suggestions and bulk
reconciliation are not added by this change.

Build/typecheck, seven banking contract tests and four desktop/mobile browser
fixtures passed. Fixtures exercise income/expense linking, unlinking and status refresh; live
reconciliation remains unverified. No production bank records were changed.

## User and business identity photos — 2026-12-02

Preserved `photoUrl` from the existing Flutter user contract (React previously
stripped it). Shared IdentityAvatar renders HTTPS photos with no-referrer, initials
or icon fallback, and source-specific failure state so a changed identity/photo can
load after a prior failure. Business logos use contain; human photos use cover.
Adopted in welcome greeting/business cards, utility-bar user/business controls,
dashboard business profile and Business Chat messages. Chat uses the existing
`GET /groups/:id/chat/members` photo aliases with user/business-scoped query keys,
cancellation and optional failure fallback; sending does not depend on photos.
No new upload flow, profile writes, permissions or production changes.

Validation: build/typecheck, 117 unit tests and 14 desktop/mobile welcome/chat
fixture checks passed, including loaded photo dimensions, missing-image fallbacks,
business switching, member photos and retained chat drafts. Live signed-photo URL
expiry/refresh remains dependent on the existing profile API; no live validation.

## Navigation chrome refinement — 2026-12-02

Audited Lucide usage, tree definitions, shell tab icon conditionals, dashboard
shortcuts and utility controls. Destination icons now derive from the existing
tree definition through `navigationIcons` and `NavigationIcon`; tabs no longer
maintain a conflicting icon map. Workers consistently use HardHat, maps use Map,
and creation shortcuts reuse their destination icons. Non-navigation status and
action icons remain purpose-specific Lucide glyphs.

Preserved theme tokens, selected colours, routes, access guards, compact flyouts
and mobile behaviour. Tree children have compact indentation/connectors, 16px
icons and shortened recurring/sending labels with full accessible names/tooltips;
up/down/Home/End keyboard focus complements existing disclosures. Navigation
scrollbars are thin. Tabs use constrained widths, visible draft indicators derived
from existing scoped stores, and minimal horizontal reveal before paint and on
resize. Manual scrolling, close guards and history remain unchanged. The business
selector is visibly interactive and weather no longer needs a decorative capsule.
Utility icons share sizing/stroke rules. Global rules are recorded in AGENTS.md.

Validation: final build/typecheck passed; 114 unit tests passed; six desktop/mobile
navigation browser fixture checks passed against a fixed preview build, including
permissions, compact flyouts, shortened accessible labels, keyboard navigation,
manual scrolling, reopen/close and active-tab visibility after resize. Desktop and
mobile navy screenshots inspected; light/dark screenshots captured. Earlier dev
checks were interrupted by concurrent invoice HMR/translation edits; no unrelated
invoice changes were made to resolve them. No production calls or deployment.

## Map response compatibility fix — 2026-12-02

Compared Flutter `ClientServiceLocation.fromJson` and `_locationItems` with the
React map parser. React previously required `{clients: [{id, name, latitude,
longitude}]}`, rejecting nested service locations and `locations` envelopes before
mounting the map. The parser now normalizes the Flutter-supported array/envelope,
client identity, nested location and numeric-coordinate shapes, filters disabled
or nonpositive-radius locations, and still rejects missing/invalid coordinates
instead of fabricating positions. No business data or permissions changed.

Build/typecheck, five map unit tests and two desktop/mobile browser fixture checks
passed. Browser checks cover nested locations, search, business isolation and token
failure recovery. Live Azure authentication/tile rendering remains unverified.

## Invoice independent-block parity follow-up

Compared Flutter `InvoiceBlock.toJson`, concept utilities and independent-block editor against React. Exposed `conceptTitle` (property/unit), single-element `conceptItems` (work concept), and `serviceDate` with `serviceDateCleared` for explicit clearing; preserved remaining raw block fields. Supported-document checks now accept single independent concepts but still reject explicit grouping/composites. New checklist blocks reuse `{type: checklist, title, items: [{text, checked}]}` with required task text and round-trip tests. Review renders metadata and checklist content without item-price labels on checklists. Description is visibly editable, with semantic input/selected surfaces and stacked mobile fields. Monetary calculations, numbering and saved totals are unchanged.

Not complete Flutter parity: group inheritance, composite concepts, per-block note/discount tools, editable payment status and live unsaved totals are not migrated. The existing Note action edits document notes; the existing Discount action reveals per-item percentage fields. Group and payment limitations are explicitly labelled rather than decorative controls. Build/typecheck, 99 unit tests and 24 desktop/mobile document fixture checks passed; desktop screenshot inspected. Live accounting integration and PDF parity remain pending; no production writes.

## Manual expense creation — 2026-12-02

Audited Flutter expense upload screen, stepper, document totals fields,
ExpenseFormHelpers and ExpensesApi, and backend createExpense, expenseCreateRequest,
expenseSummaryTotals and upload limit. React now offers New expense → Document →
Details → Review → Saved. PDF/PNG/JPEG/WebP files up to 10 MB can be selected or
dropped/replaced; local blob previews remain visible throughout the workflow and
are revoked on replacement/unmount. Mobile stacks the preview below the form.

This is the manual **document-summary totals** path only. User-entered amounts are
preserved; validation and the derived single summary VAT bucket mirror Flutter's
five-cent tolerance and two-decimal rate. No line tax/discount engine was ported.
OCR/batch import, line editing, withholding, advances/final settlements, provider
selection/linking, bank reconciliation and existing-expense editing remain Flutter.
The handoff uses `/gastos`; users must select the same business there.

Existing billing permission gates creation (conservative relative to backend's
group-membership check). POST /expenses uses the existing multipart contract and
only occurs after review. The validated `{ok:true, expenseId}` response advances
to Saved; no server recalculation is claimed for the entered summary. Unknown/5xx
responses preserve the draft and lock repeat saving. Scoped in-memory drafts retain
the file across tab changes and participate in close/business/logout/reload guards;
they do not survive a browser reload. No backend or production data was changed.

Validation: build/typecheck, three contract tests and six desktop/mobile fixture tests
passed, covering preview, validation, explicit save, tab retention, uncertainty and
permission denial. Screenshots reviewed; overflow checked at 320px. The mobile
footer stays in normal flow to avoid covering the document/review.
Real attachment rendering and authorized live saving remain pending.

## Business Chat text migration

Final combined verification: build/typecheck and 32 desktop/mobile Business Chat + document browser fixture checks passed. The earlier failed chat run used an incomplete permissions fixture; supplying the required `canManageBilling` boolean resolved setup without changing application guards. Desktop/mobile screenshots inspected.

React now follows the Flutter Business Chat directory/header/conversation/composer layout, with human initials (no AI branding), localized date separators, own-message alignment, narrow-screen directory/back navigation and empty search feedback. Existing semantic canvas, button, toolbar, state and message primitives are reused; a feature-owned composer retains independent human-chat persistence. No fake live/connected/delivered indicator is displayed.

Audited Flutter `BusinessChatApi.send` (POST `/groups/:groupId/chat/conversations/:id/messages`, body `{body}`, 201 message object) and `ChatComposer` enablement via the selected accessible conversation. React enables sending only after validated conversation message access; backend membership authorization remains authoritative. Response conversation IDs are validated. Drafts are scoped in workspace state, reset on business/session changes, retained across tabs/conversations and included in workspace exit guards. Busy sends reject double submission; 4xx failures retain editable text, ambiguous failures retain text and lock resend with explicit Flutter handoff. Older pagination preserves scroll position; initial/send navigation scrolls the message list, not the page.

No live sockets/presence, read acknowledgements, new conversations, member management, mute, incidents, reply/edit/delete, native attachments or rich business-record actions in this increment. Existing rich-content Flutter links remain. Refresh is manual and capabilities are disclosed in the UI. Initial build/typecheck, 90 unit tests and eight dedicated desktop/mobile fixture checks passed. Live messaging and production data were not used; no deployment. Shared navigation regression checks recorded separately below.

## Claro azul navigation chrome — 2026-12-02

Blue-light theme now uses Flutter AppColors.dashboardTopBar (#14263A) and
navigationForeground for the sidebar, workspace tabs, top bar and movable bottom
workspace bar. Theme-scoped chrome tokens provide readable muted labels, borders
and hover states. Content, selected tabs, forms and popovers retain the existing
light semantic tokens; other theme variants and preference persistence are unchanged.
This is an intentional navigation-only surface exception, not a dark content theme.

## Invoice sending center — 2026-12-02

Replaces the single-invoice sending form with the Flutter-style grouped workspace:
pending/history/attention views, customer search, date range, expandable invoices,
per-currency totals, eligible selection and sticky review bar. Sender and default
footer are read from existing mail APIs; recommended invoice templates are loaded
for the exact selection, with Flutter's standard-message fallback. A native modal
reviews recipients, messages, invoice numbers/totals and footer preview. HTML
previews use empty sandbox permissions and a restrictive CSP.

Audited Flutter invoice_sends_screen.dart, MailApiClient and backend mailController
and messageTemplateController. Same owner/admin/co-admin email feature gate plus
billing permission applies. Before each POST /mail/send the client rechecks
invoice scope, issued/delivery state, client, amount, date, number and updatedAt,
and reloads recipient email. These checks are not an atomic server revision lock.
Server invoice/template/footer rules remain authoritative. Sending is sequential;
explicit reused/inProgress results and unknown failures are never reported as a
new-send success. Successful clients cannot be reselected within this operation;
uncertain outcomes stop the batch and require history reconciliation in Flutter.
No live email was sent during validation.

Filters, selections and outcomes live in scoped workspace memory. This is not a
durable background job and does not restore sending across browser reloads.
History represents invoice delivery state, not the full email audit log. Footer
and template editing, recipient correction and advanced retry remain
in Flutter. Handoff opens Income; users must select the same business there.
Native batch data is not persisted to browser storage. English/Spanish copy is
provided via the existing income module's locale convention.

Validation: build/typecheck, three sending contract unit tests and six dedicated
desktop/mobile Playwright fixture tests passed (grouping, recipient eligibility,
review before POST, multi-invoice payload, history, pending response handling and
permission denial). Overflow checked at 320px; desktop screenshot reviewed.
Live integration and deployment remain pending.

Attachment preview follow-up: Flutter places invoice PDF actions above the email
body in its review dialog. React now does the same, using authenticated
`GET /invoices/:id/pdf/preview`, scoped query keys, request cancellation, PDF
signature validation and revocable blob URLs. Previews expand inline with a
new-tab fallback, loading/error/retry and close controls; opening them does not
save or send. Existing document-detail previews are unchanged. Build/typecheck,
three contract tests and six desktop/mobile sending fixture checks passed,
including preview open/close, invalid PDF handling and no send before confirmation.
Fixtures verify transport and controls, not real PDF rendering or live parity.

Final shared-tree recheck: newly concurrent invoice-lines.tsx edits introduced
missing localization-key type errors outside this increment. The earlier full
build passed; the current full typecheck is blocked by those unrelated edits.

## Telegram interaction migration — 2026-12-02

Extends the earlier read-only Telegram increment with screenshot-aligned directory,
All/Groups/Channels/Private filters, unread badges, message dates, semantic canvas
empty state, and full-width mobile detail/back navigation. Native text and single
document sends reuse POST messages/documents, multipart file + caption, maximum
25 MB and 1024-character captions. Text limit is 4096. Drafts and pending states are
isolated by workspace/user/account/chat and retained across tab/chat switches in
memory; scope reset clears them. No delivery claim is made from API acceptance.
Unknown/5xx/408 outcomes preserve drafts and lock resubmission until the user checks
history and explicitly acknowledges the duplicate risk. Known failures retain input.

Audited Flutter TelegramApiClient and existing backend telegramRoutes,
telegramController, telegramChat model and chatService. Existing server account
ownership/access checks remain authoritative; user/account mismatches fail closed.
Forum composers remain in Flutter, as do connection/reconnection, topic selection,
advanced exports, quotation attachments and richer media. Explicit links target
Flutter /telegram; this is not full functional parity. History paging and protected
document downloads remain unchanged. No live Telegram messages were sent.

Validation: production build/typecheck, three Telegram contract unit tests and six
dedicated desktop/mobile fixture checks passed, covering filtering, unread counts,
chat draft isolation, text and multipart sends, ambiguous failures and foreign account
rejection. Mobile overflow checked at 320px. Desktop screenshot reviewed. Existing
bundle-size advisories remain; authenticated live validation/deployment pending.

## Invoice creation wizard

Client-step UX refinement: compact functional selection surface, contextual instruction, selected-client identity, collapsible contact details, history heading and actionable empty-month state. Pagination is hidden for a single results page, no-match searches are explicit, and history counts are omitted while loading/failed rather than displaying false zero counts. Scoped data reads, permissions, drafts and writes are unchanged. Build/typecheck, 89 unit tests and 22 desktop/mobile document fixture checks passed. Desktop/mobile screenshots inspected; live validation remains pending.

Dates & terms follow-up: semantic calendar/currency fields and responsive white editing surface now mirror the Flutter second step. Currency is normalized and saved using the existing invoice currency field; existing documents with absent currency are not assigned a currency implicitly. Optional `localDueDate` is retained across steps and save reloads but deliberately excluded from wire payloads. Flutter's `InvoiceDatesStep` and controller expose dueDate, while `Invoice` and draft serialization do not persist it. The React UI and review disclose this gap rather than advertising server/PDF support. Dates are validated as actual calendar dates and due date cannot precede issue date. Build/typecheck, 85 unit tests and 22 desktop/mobile document fixture checks passed; screenshots inspected. No production writes. This supersedes the earlier missing currency/date-controls boundary below, not the remaining advanced-feature boundaries.

New standard invoices use four persisted steps (client, dates, lines, review), scoped with the existing editor draft. Client detail and issued history use validated, cancellable business/user-scoped reads. Month/history lists display server totals per invoice without currency aggregation. Keyboard focus follows steps; compact navigation stacks on narrow screens and uses semantic light/dark tokens. Existing receipts, quotations and issued-document editing remain unchanged. Save/revision/uncertain-response/issue safeguards and financial payloads are reused.

This is the manual baseline, not complete Flutter invoice parity: dates currently expose issue date and notes; due-date/currency controls, AI, templates, advanced blocks, payments and an unsaved PDF preview remain outside this increment. The preview is explicitly a data review; server totals are shown only after saving. No production writes or deployment. Initial build/typecheck and 74 unit tests passed; 20 desktop/mobile document fixture checks passed, including history, keyboard focus, draft retention and permission checks. Subsequent full typecheck encountered unrelated concurrent translation errors (latest: Telegram `back` key); Vite bundling passed. Screenshots inspected; live accounting parity remains pending.

## Quick notes board presentation

Validation: four contract tests and six desktop/mobile browser fixtures passed (filters, paging, details, tenant switching, denial/retry, Spanish and dark mode). Updated stale preferences selectors in the notes fixture. Vite bundling passed; full typecheck was blocked by concurrent unrelated edits (Telegram initially, workers translations on the final run). No live notes were modified.

Migrated the read-only list to a responsive three-column board, preserving scoped GET `/groups/:groupId/quick-notes`, permissions, filters, pagination and details. Cards display server audit identities/timestamps and latest change reason from `changeHistory`; counts reflect all filtered notes, while rendered cards retain the 50-item page bound. Column limits are displayed, not modified. Empty columns distinguish no matches from notes on another page. Creation links explicitly hand off to current Flutter; editing, deletion, status changes, drag/drop, live socket updates and limit management are not migrated. Flutter quick-note board/API and backend routes/controller/schema were inspected; mutation reason requirements remain untouched. No production writes or deployment.

## Guided assistant results

Audited Flutter insights remote-table requests/menu tokens and backend insights routes, followups, chatAuto and table controllers. React now supports guided menu/back tokens, independent Guided/Ask session conversations and a responsive conversation/results split. Tables render escaped scalar cells; server-formatted totals are never recalculated. Only POST `/insights/chat/table/bank-movements` and `/insights/chat/table/invoices` are accepted for retrieval; scoped keys, abort signals and forced current groupId isolate results. Inclusive end dates become exclusive API bounds. Filters intersect the original query period, matching Flutter. Partial results are labelled.

No arbitrary response action/endpoint is executed. Export, linking, event/quick-note confirmation and persistent conversation history remain in Flutter. No production AI requests or data writes were used in automated validation. Build and two contract tests passed; guided result and denied-access browser fixtures passed on desktop/mobile. Ask-mode desktop passed; mobile initially timed out switching workspace tabs and passed an isolated retry (flakiness retained as a validation caveat). Live integration remains unverified.

## Remaining Income entries: native baseline

Validation: build/typecheck and 72 unit tests passed. Six dedicated desktop/mobile
fixture checks passed covering all seven routes, successful classification/create/
recurrence/conversion/send requests, permission denial, and preserved drafts with
uncertain-write lockout. These tests seed a fixture session and do not verify
login, real email delivery, production conversion or live scheduling. Full
application regression and advanced workflow parity remain pending.

After the final server-total review display was added, a fresh typecheck was
blocked by concurrent missing AI-result localization keys in
`features/ai/results.tsx`; the earlier successful build and six browser checks
precede that unrelated work. No unrelated AI edits were overwritten.

All seven former generic handoff routes now mount native content. Source contracts
were checked against ClientsApi, ClientClassificationStore, ClientInvoiceStats,
ServiceApi/Service.toJson, RecurringInvoicesApi/RecurringReceiptsApi,
PresupuestosApi.convertToInvoice, InvoiceSendsScreen and MailSendRequest.

- Organize clients: paged search, current entity/property classifications and
  confirmed individual classification changes. Registers the classification, then
  patches only the selected field, preserving the other categories.
- Income analysis: server-calculated monthly issued/draft statistics for one
  selected client over 12 months. Explicitly not cash collected or business-wide
  analytics; no browser financial calculations or invented currency.
- Create client/service: validated basic registration; Flutter's invoice/receipt
  document-type defaults, contact fields and service duration.
- Recurring invoices/receipts: real series, search, paged display, next run and
  confirmed pause/resume/cancel. Existing issued documents are not edited.
- Invoice sends: single issued-invoice selection, explicit recipient, subject
  and plain-text message, default footer and PDF attachment via existing mail API.
  Requires configured business email and existing admin/feature/billing guards.
- Convert quotation: issued quotation selection, confirmed server conversion and
  current document/business recheck. Backend remains authoritative on prior
  conversions and eligibility. No local totals, numbering or PDF changes.

User/business-scoped draft state survives tab switches and clears on scope changes.
Existing close/business/logout/unload guards include these drafts. A synchronous
busy flag prevents double writes; ambiguous failures lock retries. Send/conversion
requests remain locked after acknowledgement until records are checked; they never
claim delivery. No live business write was performed.

**Remaining parity gaps:** new recurring-series creation, schedule/line editors,
run-now/activity/generated-document drilldown; bulk classification/renaming/merging;
advanced customer tax/address/contracts and service pricing; business-wide income,
cash collection and exports; bulk sends/templates/footer preview/delivery history;
conversion navigation to the created invoice and advanced conversion variants.
Do not announce full migration or remove advanced Flutter links based on this work.

## Login presentation — 2026-12-02

React login follows Flutter's authentication screen: shared brand asset, semantic
canvas/white form surfaces, desktop split, compact single-column layout below
1100px, ES/EN selector, feature tiles, labeled fields and password visibility.
Existing login/session API remains in place; duplicate submission uses a ref lock.
Public news uses the Flutter public endpoint with authentication placement and
language, without credentials, with loading/empty/error/retry states. Registration,
password recovery, download and all-news links deliberately open the existing
Flutter routes; these account flows are not newly implemented in React.

Validation: TypeScript and Vite production bundling passed; four dedicated
Playwright desktop/mobile fixture checks passed (validation, failed-login recovery,
retained credentials, visibility toggle, links, Spanish, 320px and dark/reduced-motion
preferences). No live sign-in or deployment was performed. Existing large-chunk
warnings remain. Run with playwright.login.config.ts after building.

## Workspace tabs — 2026-12-02

Migrated Flutter-style tab chrome: folder menu lists open and recently closed
sections, conditional overflow arrows, rounded canvas-colored active tabs, larger
icons/labels, truncation and hidden scrollbar with native touch scrolling. Menu
supports Escape/outside dismissal; arrow/Home/End navigation and existing draft
close guards remain. Home retains the React workspace’s pinned behavior.
Desktop/mobile fixture checks cover switching, scrolling, closing/reopening and
selected close-button visibility; screenshots cover light/dark. Live account
validation is pending. The initial build passed; a later combined-tree typecheck
was blocked by concurrent Auth localization and Income workflow errors outside
this tab change. The final unit run passed 72 tests.

## Business Home dashboard

References: Flutter dashboard_preview_screen.dart, business_profile_card.dart,
BusinessHomeDataSource and BusinessPlanSummaryCard. Home invoice counts use the
same rule: paid/pagada paymentStatus or paidAmount > 0; pending = all minus paid.
This explicitly includes partial payments, drafts and other statuses in the total.
Cards link to the invoice directory; Clients opens the active-client filter.
GET `/clients` is paginated in 200-record pages (server cap), deduplicated and
limited to 5,000 scanned rows; a capped result is labelled with `+`. No first-page
count is presented as an exact business total. Failed counters show dashes/retry.

Billing uses GET `/billing-profiles/group/:id`, handles missing profiles separately
from errors, validates groupId, and checks saved fiscal identity/address/logo for
completion. Plan data uses the existing subscription schema; unknown plan/status
does not become an active Hexora plan by default. Queries are user/business scoped,
permission gated and cancellable. This was the initial increment; the Home content
migration below supersedes its banking and shortcut boundaries. The native Home
business-profile increment above supersedes its legacy profile link; expense and
client/service creation also open native workflows. Document creation, calendar, settings and Premium
use existing workspace tabs.
All changes are frontend-only with no production writes or deployment.

Dashboard validation: two calculation/scope unit tests and two desktop/mobile
browser tests passed against an isolated successful production build with API
fixtures. Checked greeting, counts, saved fiscal data, incomplete setup, document
shortcut visibility, Premium navigation, business switching, unavailable counters
and no horizontal overflow. Desktop/mobile screenshots inspected. A subsequent
full-project build was blocked by concurrent login localization and income-workflow
type errors; live validation remains pending. Older browser assertions were updated
to identify the dashboard rather than its retired “Your workspace” heading.

## Calendar feature expansion — 2026-12-02

The React calendar now has a six-week month grid, Monday-based week/day timelines
with overlap lanes, agenda pagination, upcoming/completed lists, local date
navigation, search, assignee filtering and per-day forecast from the saved profile
location. It loads every agenda page for the visible range before displaying the
calendar; more than 10,000 entries produces an explicit range error.

Tasks use `/events/tasks` with pending/done/all and mine filters, due time, notes,
reminders and selected business users. Calendar event forms use `/events` and
`/events/:id`, with client/service selection, assignees, all-day mode, location and
basic daily/weekly/monthly/yearly recurrence. Editing an occurrence first fetches
its parent event; edits/deletes explicitly apply to the entire series. Work-visit
updates preserve existing visit services instead of replacing the full service set.
Deletion validates the API's `{ deleted }` response wrapper. Task reopening resets
status to pending before calling `/done`, because the existing backend otherwise
restores completion from status=done. Partial failures are not shown as success.

Business hours use the existing group business-hours GET/PATCH contracts and
server validation. Completion evidence uses the existing upload/read SAS and
photo registration endpoints. Storage uploads send no Hexora credentials, accept
only HTTPS Azure Blob URLs, and do not unlock completion until registered evidence
satisfies the event requirements. Backend authorization remains authoritative.

Calendar AI uses `/insights/chat/events/preview` with selected-date context and
clarification history, reviewed single-event confirmation, and route recalculation/
confirmation. Route order, travel durations/distances, server geometry and stop
markers are shown; conflicts prevent confirmation. Successful confirmations
invalidate scoped calendar data. Ambiguous writes remain marked uncertain to
prevent the same proposal being confirmed again. AI access remains owner/admin/
co-admin plus the business AI feature. Previewing never automatically saves.

Local editor and prompt state survives tab switches, resets across businesses,
and is guarded before leaving the business or reloading. Query keys include user
and business; reads are cancelled on navigation. UI copy is EN/ES and uses existing
surface tokens. Calendar features and map rendering remain lazy-loaded.

This is a substantial feature expansion, **not verified full Flutter parity**.
Remaining gaps: drag/resize gestures, per-occurrence recurrence exceptions and
recurrence removal, advanced recurrence selectors/categories, voice input, durable
AI conversation history, socket-driven refresh and full calendar Insights analytics.
The server agenda expands recurrence using UTC; Flutter's local-time recurrence
behavior, DST transitions, overnight business hours, live Azure uploads/maps,
live AI route/conflict handling and role-specific access require authenticated
parity validation before release. Do not remove the Flutter handoff or deploy as
full parity based on mocked responses.

Validation: production build and 66 unit tests passed; 28 desktop/mobile
fixture checks passed for views, responsive dark mode, write confirmation, failed
drafts, tasks/reopening, canonical recurring IDs, deletion, all-page loading,
business isolation, AI event/route confirmation and evidence upload gating.
The six existing Calendar regression checks also pass with the new controls. No live
business mutation was performed in this task.


## Manual income documents increment

The three create destinations now open native manual editors, and invoice and
structured quotation details include Edit. Receipts now have a native scoped list,
search/status filters, pagination, selection and Create/Edit actions. Existing
invoice and quotation lists/PDF download flows are retained. Receipts list paging
is local over the existing full-list endpoint; it is not server pagination.

Source inspected: Flutter InvoiceApi, ReceiptsApi, PresupuestosApi,
InvoiceBlock/InvoiceBlockPayload and ReceiptLine; backend invoice/receipt/
presupuesto routes and create, draft/issued update, issue and read controllers,
blockValidation and group permissions. Uses POST `/invoices`, `/receipts`,
`/presupuestos`; PATCH `/:id/draft` or `/:id/issued` for invoices/quotations,
PATCH `/receipts/:id`, and POST `/:id/issue`. Reads validate document ID/business;
client search is paginated and scope-validated. Client snapshot names take priority
over live customer names. Existing clients remain fixed when editing to avoid
silently replacing historical identity snapshots.

This is standard/manual document coverage, not full Flutter parity. Creation uses
existing clients; manual customer creation, AI/OCR, template quotations, explicit
grouping, composite concepts, evidence-bearing/legacy line-only invoices, advances,
settlements and worker blocks are not migrated. Unsupported documents open an
explicit current-app handoff instead of flattening/dropping their structure.
Receipt recurrence and invoice conversion/sending remain separate handoffs.

No Dart financial calculations were reimplemented: editors submit line inputs,
never totals or numbering, and reload server-calculated amounts after successful
writes. Payload fixtures exercise the Flutter block/ReceiptLine wire semantics:
units, custom receipt unit labels, service dates, structural ordering, explicit
date clearing and preserved overrides. Numeric edits remove stale derived totals;
unchanged lines preserve server values. Notes/date-only edits omit lines entirely,
avoiding needless replacement of persisted invoice lines. A new draft is never
issued implicitly. Issuance requires a separate confirmation and leaves numbering,
validation, saved appearance and financial calculations with the server. No email
is sent. Issued edits require a reason and explicit confirmation and use existing
audited revision endpoints rather than modifying finalized snapshots locally.

Writes are billing-permission-gated; the backend remains authoritative. Editors
live in the existing in-memory user/business-scoped workspace store, survive tab
changes, and reset on scope/session change. Closing, switching businesses and
signing out guard unsaved work; page unload warns. Pending saves are not cancelled
just because their tab unmounts. Repeated clicks are guarded synchronously. An
ambiguous write result locks resubmission and directs users to verify the list or
reload a known document; no idempotency contract was invented. A fresh read before
existing-document writes detects revisions changed since loading. This is not an
atomic lock: the backend lacks an If-Match/conditional-update contract, so a change
between preflight and write remains a migration limitation.

Validation: build/typecheck, 66 combined-tree unit tests and 18 dedicated
desktop/mobile browser fixture checks passed. Coverage includes all three creation,
save, issue and issued-edit routes, confirmation cancellation, add/remove lines,
tab retention, denied access without data requests, uncertain-save retry lock,
existing receipt editing, server-validation recovery, stale revision rejection, business-switch discard guards,
Spanish/dark mode and 320 dp overflow checks. These are intercepted fixtures, not
live accounting integration tests. No production documents were created or changed;
deployment and authorized end-to-end live validation remain pending.

## Quick settings migration

Migrated Flutter hexora_quick_settings.dart and UserPreferencesApi to the React
bar and Settings page using the existing GET/PATCH /users/me/preferences contract.
Fields: navigationLayout (unified/split), navigationDisplayMode
(automatic/iconsOnly/iconsAndText), globalHeaderPosition, topNavCollapsed,
themeMode, lightThemeVariant (neutral/blue), locale. Query cache is user-scoped;
partial updates preserve unrelated preferences. Controls wait for save success,
disable concurrent writes and expose retry on failure; no production writes were
performed during validation.

Unified navigation keeps the current module in the rail with all authorized
destinations in the launcher; split exposes the full grouped rail separately.
Contextual feature navigation remains owned by each React module, not a claim of
complete Flutter sidebar parity. Automatic display responds to viewport changes.
Top/bottom positioning keeps the workspace mounted, preserving editor state.
Collapsed bars retain a quick-settings recovery control. Escape restores focus;
outside clicks dismiss; the panel scrolls on narrow/short screens. Settings uses
the same controls rather than independent local state.

Validation: build and 64 unit tests passed; desktop/mobile intercepted API tests
passed for persistence across reload, layout/display, placement, visibility,
blue-light/dark appearance, language, failed-save retry and Escape focus.
Live account synchronization and full Flutter layout parity remain unverified.

## Banking viewer increment

Audited Flutter StatementsApi, EnableBankingApi, premium_feature_access.dart and
backend statementRoutes, requireStatementBusiness, getGroupEntries/listBatches,
statement models and listGroupEntries query service. Native Bank now replaces the
legacy navigation handoff. GET `/statements/entries` uses groupId, page/size=50,
descriptionSearch, amountType and exclusive date_to (UI end date advanced by one
calendar day). GET `/statements?groupId=...` returns import history without server
pagination. This history list is not an upload capability.

Frontend retains owner/admin/co-admin plus premiumBanking gates, including the
existing founding-group exception. Missing flags fail closed. Only the active,
allowed section mounts banking queries; no permission evaluation opens a dialog.
Rows and batches are validated against the selected business. Query keys include
user/business, filters live in the existing scoped store, and request signals
cancel stale work. Switching businesses resets selections and filters.

No mutations, bank-provider connect endpoint, automatic import, reconciliation,
AI matching, exports or aggregate financial metrics are implemented here. Existing
Flutter links describe this boundary. Amounts/balances are server values; the
projection omits currency, so the UI states that fact rather than assuming euros
or summing accounts. 404 (entries feature disabled), permission errors, retry and
empty filter results are distinct. No backend or production changes.

Validation: production build and 64 unit tests passed (including banking gates,
cross-business rejection and inclusive-date conversion). Two dedicated desktop/
mobile browser checks passed against an isolated production build with intercepted
API fixtures: no banking requests on Home, transaction/details/filter/history
navigation, business switching, denied-access request suppression, tab/footer
retention and refresh. No uncaught browser errors or business-data mutations were
observed in these fixtures. Live authorized banking validation remains pending.

## Compact invoice header

Income tools now sits within the invoice heading alongside creation and refresh,
instead of consuming a separate row. Its expanded menu overlays the list with
bounded scrolling; mobile controls wrap and keep the title readable. Invoice
content top padding and heading margins are reduced without changing filters,
permissions or financial behavior. Other module headers retain their layout.
Added a browser assertion that opening Income tools does not shift the toolbar.

Verification is currently blocked by concurrent incomplete calendar imports
(`event-editor`, `calendar-planning`). Unit run: 49 passed, one existing Income
handoff expectation failed for createReceipt, whose migration is changing
separately. Browser layout verification remains pending. This minor layout change
does not add a separate public announcement draft.

## Downloads panel increment (2026-12-03)

Reference: Flutter `download_jobs_store.dart`, `download_jobs_top_menu.dart`,
`download_job_display.dart` and `services/downloads/downloads_api.dart`.
`features/downloads/` lists `GET /downloads?groupId&mine=true&limit=50` in a
user:business-scoped query, drops other-business or malformed jobs, polls every
12 s only while a job is queued/processing, and badges files that become ready
after the first load (cleared on opening). Labels, statuses and file kinds match
Flutter. Ready files download through the authenticated client for same-origin
`/api/…` URLs (default `/api/downloads/:id/file`); external HTTPS URLs are fetched
with no credentials or token; any other URL is refused. Failures use the shared
toast with Retry. "View all" expands the list in the popover; Flutter's Settings
→ generated-files screen (type/date filters) and job creation (VAT audit exports)
are not migrated. Filenames come from job metadata, not Content-Disposition.
Validation: 3 unit tests, 8 desktop/mobile fixture cases (listing, tenant
filtering, authenticated and token-free external downloads, polling stop/start
with a controlled clock, badge, failure + retry, expansion, popover overflow).
Live account validation pending.

## Global bottom bar increment

Reference: Flutter wide_layout.dart `_DashboardTopNav`, global navbar, weather
API client and backend integrations/weatherRoutes.js. Shared React footer spans
both columns in a dedicated grid row; it does not overlay scrolling content.
Business selection reuses the shell callback and scope; quick preferences reuse
existing locale/theme/compact state. Exit/sign-out retain document draft guards.
Profile and members link to current Flutter in a new tab; member presence is
not migrated and no fabricated badges are displayed. Downloads are native since
2026-12-03 (see "Downloads panel increment").
Notifications reuse the existing permission-gated destination. The back action
explicitly returns to the business chooser, not arbitrary browser history.

Weather GET `/weather/:location?days=1` uses the saved user location, scoped query
keys, cancellation and a ten-minute cache. It shows a forecast min/max range, not
current conditions. Missing location, loading and unavailable states are explicit;
no geolocation prompts or new external API configuration. Weather hides on narrow
screens and action controls wrap. Light/dark semantic tokens are reused. Existing
Flutter, backend and production deployment are untouched by this increment.

Validation: production build passed. Two dedicated desktop/mobile fixture browser
checks passed for footer placement, no horizontal overflow, business switching,
popover reset, theme selection, Escape focus restoration, notification navigation
and return to the business chooser. Screenshots were inspected at both sizes.
No live data writes or production validation were performed. The full unit suite
initially reported an unrelated stale Income handoff expectation while document
creation was being migrated concurrently.

## Initial welcome and business selection

The authenticated entry screen now requires explicit business selection rather
than opening the first membership. It reuses validated groups and preferences,
and reads published home announcements through GET /announcements with language,
placement=home and a three-item limit (Flutter AnnouncementsApi contract).
Search is local to loaded memberships. Favorites are device-local and user-keyed,
not synchronized server preferences. The selected business survives same-tab
reloads; sign-out clears that selection. Businesses in the workspace header
returns to the chooser and cancels outstanding scoped queries.

The screenshot-inspired welcome uses semantic light/dark surfaces, a greeting,
news, business cards and compact action panels. Weather, completion percentages,
active-business status and announcement categories are not fabricated. Profile
and business creation are labeled current-app handoffs, not React editors.
No business data is fetched before selection. No production mutation was tested.

Validation: build and 47 unit tests passed; four dedicated desktop/mobile fixture
checks passed for selection, search, favorites, returning, Spanish, dark theme,
empty memberships and overflow. Live API and Flutter handoff validation remain
pending; this is a local development preview.

Broader regression checks: 38 welcome/workspace checks passed against the dev
server. A subsequent production-preview run passed 37/38; the mobile calendar
business-switch check failed again on retry (expected business2 event 0 was
absent). Full workspace parity is therefore not verified. The four welcome
checks passed in both runs.

## Income submenu parity

Audited Flutter `group_invoices_side_menu.dart`: Clients (all, organize, income
analysis, create client/services); Invoices (issued, recurring, sending, create);
Itemized quotations (all, convert, new); Receipts (all, recurring, create).
The React registry includes all 14 entries, with stable tab destinations and
localized tooltips. Existing clients/invoices/quotation lists remain their original
modules. Creation for invoices/receipts/quotations and the receipt list now have
native implementations (see manual document increment below). The remaining seven
destinations remain explicit migration handoffs. Links open the existing app root; no unsupported
Flutter deep links or business-switch assumptions were invented. Users are told
to select the same business and navigate to Income in Flutter.

Section-collapse state uses existing business/user-scoped navigation persistence;
compact mode ignores it without mutation. Create/convert controls in the sidebar
are gated by canManageBilling; Flutter remains authoritative on any handoff.
No fabricated counts are displayed. No backend, Flutter, PDF or deployment edits.

Validation: production build passed. Income navigation browser checks passed on
desktop and mobile with intercepted API fixtures: all 14 entries, compact-mode
visibility, independent section preferences, handoff destination and refresh.
No live production writes were performed.

## AI Assistant increment

Separate `aiChat` destination uses POST `/insights/chat/auto` with
`interactionMode: openQuestions`, explicit business scope and the last six turns.
Matches inspected backend owner/admin/co-admin and premiumAiChat gates, including
the existing founding-business exception; server authorization remains definitive.
No confirmation/action endpoint is invoked. Structured replies show an explicit
review notice and link to current Hexora. No transfer of proposals is implemented.
Drafts use the scoped workspace store; responses use the session/business Query
cache and survive tab switches. Leaving the view aborts its pending request and
preserves the question. Session logout clears both stores. No server history is
overwritten and session-only conversation retention is explained in the UI.
Voice, streaming, saved history and full proposal/table rendering remain unmigrated.
Source inspected: InsightsApi and backend Insights routes, admin and Premium guards,
`answerOpenQuestions` and `buildChatResponse`. Tests use fixtures, not production AI.

Validation: TypeScript and production build passed; 37 unit tests passed.
Four AI-specific desktop/mobile browser checks passed against an isolated production
build, covering permission denial without Insights requests, question submission,
failure recovery, draft retention and follow-up context. Live AI validation pending.

## Notifications increment

Audited Flutter NotificationApiClient/NotificationUser and backend
notificationRoutes, notificationController and notificationService. This section
uses `/notifications/group/:groupId?limit=50&skip=N`, not the separate background-job
notification feed. Backend checks group:read and recipient ownership. The response
is an array without total or search/status support; React loads explicit 50-record
pages and clearly labels search/filters as applying to loaded messages only.
Recipient and business IDs are validated before rendering, with user/business
query keys and cancellation. Duplicate IDs from offset-page shifts are deduplicated.
Titles/bodies use backend fallbacks as text, never raw HTML or executable links.

This increment is read-only: no mark-read, delete, invitation action or automatic
mutation. Those remain in Flutter. UI copy is EN/ES; notification content retains
the backend's stored language. Filters survive tab changes and reset by business.
The saved tab cap was raised to 30 to accommodate the growing migrated destinations
without invalidating navigation persistence after opening more than ten modules.

Contract tests cover recipient/business mismatch, unread state, missing timestamps
and high priority representations. Desktop/mobile fixtures exercise details,
load-more, filters, business switching and GET-only behavior. Final verification
results are recorded in the task handoff; live authenticated data remains pending.
Verification: 37 unit tests passed, including three notification contract checks.
A build passed after the concurrent Expenses file appeared. Browser validation was
then blocked by another concurrent shell import for a missing
`features/telegram/telegram-view`; no full desktop/mobile pass is claimed for this
increment. Re-run `playwright test tests/browser/notifications.spec.ts` after the
other session finishes. Current combined-tree build status may change with those edits.

## Map increment

Read-only client locations use the existing authenticated
`GET /groups/:groupId/time-tracking/client-locations`. Audited Flutter MapsApi,
ClientMapScreen and backend locationTrackingController/requireWorkerTimePermission.
The endpoint scopes by business on the server and returns `{clients}` without a
groupId field; React keys queries by user/business and cancels inactive requests.
Invalid coordinates fail validation instead of fabricating locations. Missing
permission denies access and does not request map credentials.

Azure Maps uses the existing GET `/maps/token` contract. Tokens stay in component
memory, refresh through the SDK callback, and never enter URLs or persistent stores.
The SDK/map are lazy-loaded, resized with the workspace, and disposed on unmount.
Search survives tab switches and resets on business changes. No geolocation,
tracking, route optimization or data writes are introduced. Editing remains Flutter.

SDK integration follows the [official map-control documentation](https://learn.microsoft.com/en-us/azure/azure-maps/how-to-use-map-control).
The SDK adds a roughly 1.7 MB minified lazy chunk (441 KB gzip); it does not load
on Home. This is a known size tradeoff, not a performance-parity claim.

Map contract tests and desktop/mobile fixture checks cover invalid coordinates,
search, selection, business switching, reload and token-service failure. Live Azure
tile rendering and authenticated business data remain unverified. No production
data was modified. Current map verification: build passed; three map unit tests
and two map browser checks passed (full unit run at this point: 28 tests).
Final integration recheck was blocked by concurrent shell imports for missing
`features/workers/worker-list` and `features/emails/email-view`. The successful
build above predates those unrelated edits; the current combined tree is not
claimed build-clean. Map search retention was added after the browser run.

## Business Chat browsing increment

Adds the lazy-loaded `businessChat` workspace destination with title search,
conversation selection retained across tabs, chronological message history,
cursor-based older messages, deleted-message redaction and manual refresh.
It uses the existing group-scoped chat endpoints and server conversation access
checks, independently of financial `canViewAllData`. A successful business
permissions response is required before mounting; chat endpoint denial remains
authoritative. Query keys include user, business and conversation, requests consume
abort signals, and selections reset when switching business or signing out.

Source reviewed: Flutter `BusinessChatApi`, shared chat surface contract, and
backend `routes/communication/chatRoutes.js` in the local backend audit checkout.
The conversations GET has existing initialization side effects (General channel,
participants and read states). No live chat endpoint was invoked during validation.
This is a browsing increment: no composer, mark-read writes, sockets, sending,
attachments download, moderation or channel-management parity is claimed.
Rich messages and replies link to current Hexora instead of silently vanishing.

Validation: production build, all 28 unit tests and two targeted desktop/mobile
Playwright fixture checks passed. Authorized live chat validation remains pending.

Status: phase-one implementation; not a production replacement. Audited 2026-12-02.
Frontend baseline: `17f87ab0`, plus existing uncommitted document surface refinements.
Backend source inspected read-only at `284d487547ac1c8975a3c81437fcade2f67d1cb9`.
Source inspection does not establish which backend revision is deployed.

## Architecture and boundaries

Keep `calendar_app_frontend/` for the working Flutter web, Android and iOS app.
Add sibling `hexora-web-react/` for React on branch `codex/react-web-migration`;
keep the backend in its existing separate repository.
No database, backend, mobile or production deployment changes are needed for this slice.

Flutter uses Provider/ChangeNotifier, service repositories, widget-local editors,
and a business-scoped WorkspaceTabManager. Routes are registered in
`lib/presentation/routes/routes.dart`; workspace destinations are in
`lib/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart`.
React uses Query for remote state and one Zustand store for navigation only.
Mount only the active route; retain lightweight tab/filter state separately.

## Feature inventory and dependencies

Paths below are relative to `calendar_app_frontend/lib` unless noted. Inventory
covers module families; each family still needs screen/action acceptance cases
before it can be declared migrated.

| Module | Source and dependencies | Migration status / boundary |
| --- | --- | --- |
| Authentication | `services/auth/`, `presentation/screens/auth/` | Email login, profile and refresh first. Registration, recovery, social login, verification and managed-worker forced password change stay in Flutter. |
| Business context and permissions | `services/groups/`, `models/groups/`, `state/user_preferences_provider.dart` | Membership list and permissions precede feature requests. Unknown permissions deny access. |
| Shell, tabs, profile, preferences | `presentation/screens/workspace/dashboard/`, `navigation/`, `presentation/screens/profile/` | Preview shell, compact navigation, scoped tab history; legacy preference keys need deliberate mapping. |
| Home, announcements, plans, notifications | `presentation/screens/home/`, `workspace/premium/`, `services/announcements/`, `services/notification/` | Home preview only; announcements/subscriptions/notifications remain Flutter. |
| Clients, contracts, providers, services | `services/clients/`, `providers/`, `service_catalog/`, `workspace/sections/services_clients/` | Prerequisite for document editors; not migrated. |
| Invoices | `services/invoicing/`, `models/invoice/`, `workspace/sections/invoices/` | First read-only list, filters, sorting, pagination, totals and authenticated PDF download. Editing/issuing/sending/payment/recurrence/linking remain Flutter. |
| Receipts | `services/receipts/`, `workspace/sections/receipts/` | Requires clients, billing profile, totals and document editor parity. |
| Quotations and proposals/templates | `services/presupuestos/`, `workspace/sections/presupuestos/` | Word-style templates, line documents, conversions and independent blocks require separate parity tests. |
| Expenses, suspects, tax/VAT | `services/expenses/`, `suspects/`, `tax/`, `vat/` | Upload, OCR, review, payment and reporting workflows remain Flutter. |
| Banking | `services/statements/`, `enable_banking/`, `truelayer/` | Provider connection, imports, reconciliation, Premium gating remain Flutter. |
| Calendar, agenda, recurrence, undone/upcoming | `services/groups/event/`, `agenda/`, `recurrence/`, `presentation/screens/calendar/` | Timezone, recurrence expansion and socket lifecycle need migration. |
| Maps, routes, weather, business hours | `services/maps/`, `weather/`, `workspace/sections/business_hours/` | Geolocation, planning and map licensing require validation. |
| Workers, partners, members, time tracking | `workspace/sections/workers/`, `members/`, `services/time_tracking/` | Payroll/hour calculations, member roles and invitations remain Flutter. |
| Business settings/private documents | `workspace/sections/group_settings/`, `private_documents/`, `services/documents/` | Billing appearance, files, permissions and historical snapshots remain Flutter. |
| AI and contextual document assistants | `services/insights/`, `presentation/shared/widgets/insights_chat/`, invoice/receipt/quotation AI editors | SSE, preview/confirm, voice, draft/history isolation not migrated. Only two future global chat entries: AI Assistant and Business Chat. |
| Business Chat, email, Telegram | `services/business_chat/`, `mail/`, `telegram/` | Specialized engines, attachments, channels, sending, account scopes and sockets remain separate. |
| Notes, downloads, jobs | `services/quick_notes/`, `downloads/`, `jobs/` | Background polling and exports require active-scope cleanup. |

Dependency order: auth → user → memberships → selected business → permissions →
list. Editors additionally depend on clients/services, billing settings, document
appearance snapshots, capabilities, line/group calculations and confirmation flows.

## Verified contracts and compatibility

Backend paths relative to `backend-server/hexora/`:

- `routes/auth/authRoutes.js`: POST `/api/auth/login` with email/password;
  GET `/api/auth/profile`; POST `/api/auth/refresh` with refreshToken. Refresh
  returns accessToken and may omit refreshToken. Invalid refresh returns 403.
  Logout revokes all refresh tokens via a version increment; preview uses explicit
  local sign-out so testing does not sign mobile users out.
- `controllers/auth/authController.js`: login returns flat tokens; Flutter also
  accepts nested tokens. Profile returns the user object. Managed workers can
  require a password change; do not enter the preview workspace for that response.
- `routes/groups/groupRoutes.js`: GET `/api/groups/user/:userSelector` returns
  a membership array; GET `/api/groups/:id/permissions` returns groupId,
  currentUserRole, permissions and permissionDetails.
- `controllers/group/read/getGroupPermissions.js`: `canViewAllData` indicates a
  recognized membership; `canManageBilling` is elevated. Invoice backend reads use
  `group:read`; do not infer permissions from an operational job title.
- `routes/accounting/invoiceRoutes.js` and `controllers/invoice/invoiceController.js`:
  GET `/api/invoices/group/:groupId` returns an array without pagination arguments;
  explicit pagination arguments return an envelope. Status values: draft/issued/void;
  payment: unpaid/partial/paid. Bank-link filtering separately requires Premium.
  Initial UI uses complete-list queries and paginates locally so filtered totals
  cover the filtered set, not just one server page. Large-dataset transfer remains
  a benchmark item; server pagination plus matching summaries is the next optimization.
- Monetary values live in `totals` with legacy root fallbacks. Never silently mix
  currencies or treat missing values as zero. PDF endpoints are authenticated
  `/api/invoices/:id/pdf` and `/pdf/preview`; fetch blobs, never put bearer tokens in URLs.
- Flutter `.vscode/launch.json` sets `API_BASE_URL=https://hexora.dev/api`.
  Vite uses the same backend via a loopback-local `/api` proxy to `https://hexora.dev`.
  No CORS or endpoint modifications made. No separate staging infrastructure.
  Existing remote locale/theme/compact preferences seed the preview without writes.

## Email browsing increment

Inspected the existing backend source snapshot in `routes/communication/mailRoutes.js`,
`controllers/communication/mailController.js`, `requirePremiumFeature` and
`requireBusinessMailbox`, and Flutter MailApiClient/MailMessage/MailFolder.
Mail requires owner/admin/co-admin plus premiumEmail (including the existing founding
business exception). Missing feature/role data denies the React route before queries.
The backend additionally enforces business read access and a configured mailbox.

GET `/mail/messages` returns `{items,nextCursor}`; `/mail/search` returns
`{results,nextCursor}` and requires at least two characters. Both accept groupId,
folder, limit and opaque cursor. Detail GET returns body/attachments only, so the
reader retains subject/sender/date from the validated list response. These endpoints
omit business IDs in their projections; scope relies on the explicit groupId and
backend guards, with rejection of any explicitly mismatched business ID. Opening a
message does not call the separate mark-read endpoint.

The lazy Emails route supports folder/search/cursor/selection retention across tabs,
tenant/session query keys, cancellation and reset on business changes. Plain text
is rendered as escaped React text; HTML is never injected or fetched, avoiding remote
tracking images. HTML-only mail, sending, replies, attachments, synchronization and
account configuration link to the current app. No production mail was sent or changed.
Automated validation uses fixtures; live authorized mailbox validation remains pending.

Email verification: strict TypeScript/production build passed, three mail contract
tests passed, and four Chromium desktop/mobile fixture tests passed for browsing,
body-only details, opaque pagination, server search, tab retention, business reset,
narrow-width overflow and supervisor denial without mail requests. The existing
Azure Maps chunk-size advisory remains. No production deployment was performed.

## Logic still in Dart

Do not assume the backend owns every calculation. Invoice independent blocks and
`editor/widgets/blocks_table/block_card.dart` calculate quantity × price, discounts
and VAT. `presupuestos/views/presupuestos_view.dart` and
`documents/presupuesto_document_workspace.dart` derive mixed-tax summaries and
fallback totals; quotation conversion rounds advances and remaining amounts.
Receipt detail has quantity/price fallbacks. Calendar recurrence and work-hours
aggregation also run locally. Preserve fixtures for rounding, mixed VAT, discounts,
advances, independent groups, currency, dates and historical snapshots before porting.
Phase one reads server totals only and does not issue, edit or mutate documents.

PDF bytes come from backend generation (`services/invoice/invoicePdf.service`);
Flutter uses pdfrx/browser viewers. Keep saved template versions and issued snapshots.
Do not recreate PDFs in HTML as a shortcut. Upload clients use multipart and Azure
blob/CDN helpers; API client must avoid forcing JSON content type for FormData.
Socket.IO is used by `services/groups/event/socket/socket_manager.dart`; Insights
uses separate SSE transports. No socket or chat dependency is installed before use.

## Design and localization

Map `theme/colors/app_colors.dart` and `WorkspaceSurfaces` into central CSS tokens:
workspace canvas, functional surface, transparent row, selected row, hover,
selected tab, primary, text and borders; include dark equivalents. Reuse Inter and
Hexora logo. Use English/Spanish dictionaries and Intl currency/date formatting.
Keep icon-only controls labelled, focused, and explained on hover/focus.

## Validation and release gates

Verified locally on 2026-12-02:

- Strict TypeScript and production build pass; lazy chunks for login, shell, Home
  and invoices. Main JS is approximately 478 kB (150 kB gzip); invoice chunk is
  approximately 89 kB (29 kB gzip). These are build artifacts, not speed comparisons.
- 11 unit tests pass for token lifecycle, concurrent refresh, stale sessions,
  Premium errors, nullable drafts, missing values and exact per-currency sums.
- 14 Playwright checks pass across Chromium desktop/mobile, covering list filters,
  pagination, business isolation and restoration, permission denial, tab lifecycle,
  authenticated PDF download, late responses, EN/ES, dark surfaces and keyboard use.
- Desktop/mobile screenshots inspected; no document-level horizontal overflow.
- Real local proxy GET `/api/health`: 200 with backend `ok: true`.
  Unauthenticated GET `/api/auth/profile`: 401. No production data was mutated by tests.
- npm installation audit reported zero known vulnerabilities at install time.

Automate contract, stale-session, business-switch, permission denial, tab lifecycle,
filter/summary, keyboard and responsive tests. Fixture browser tests do not count
as real authorized data validation. The user explicitly requested the existing
backend with normal manual sign-in, read-only validation and no new staging host.
No credentials were supplied or extracted. Authenticated business-data validation
remains pending manual sign-in; local development is not blocked by infrastructure.

Performance comparison must use identical browser/device/business/dataset and
production builds. Capture cold/warm navigation, LCP, input latency, heap after
opening/closing tabs, scroll frame times and request counts for both apps. Record
median/p95 over at least 5 trials. Do not invent a Flutter baseline or claim React
is faster from bundle size. Set numeric acceptance budgets after that baseline.

Existing deployment script targets `/hexora/` and `/var/www/hexora-web/`; do not use
it for React. Preview defaults to `/hexora-react/`; production remains Flutter.
Run locally with Vite and the existing API. Any future deployment needs separate
routing and explicit approval before replacing Flutter. Rollback is removal of
that future routing; no database rollback is needed.

Remaining phases follow the supplied brief: business management → document editors
and protected financial workflows → banking/reports → calendar/operations → chat/AI
→ parity, performance and controlled production cutover. No full rewrite is authorized
by completing this first slice.

## Client, service and provider browsing increments

Inspected Flutter `ClientsApi.list`, `GroupClient` and backend
`services/client/clientService.js:listClients`. The existing endpoint returns an
array sorted by name, defaults to only 50 rows, and caps each request at 200.
React explicitly requests 51 rows with an offset advancing by 50: the extra row
indicates whether another page exists without inventing a total count. Name search
and active-status filters are server-side, covering records beyond the first page.
No unsupported global sorting or financial metrics were added.

Clients is lazy-loaded within the existing shell, with restored workspace tabs,
session/business-scoped query keys, cancellation and strict response business checks.
Filters survive tab switches and reset on business changes. Nullable contact and
billing fields display neutral placeholders. All operations are read-only; editors,
contracts, classifications and other client workflows remain in Flutter.

Validation: production build, 14 unit tests and 16 browser checks passed. Desktop/mobile fixture
coverage includes pagination beyond 50 clients, filters, details, business switching
and tab restoration. Authorized live client validation still requires normal sign-in;
no production records were created, changed or deleted.

## Service catalog increment

Inspected Flutter `ServiceApi`, backend `routes/clients/serviceRoutes.js`,
`controllers/catalog/serviceController.js`, `services/catalog/serviceService.js`
and `models/clients/service.js`. GET `/services` requires groupId and membership
read authorization; it returns `{items,total,limit,skip,hasMore}`, defaults to 50
and caps at 200. Name matching is prefix-based and status filtering is server-side.
React preserves that contract with 50-row pages, scoped/cancellable queries and
validation of every record's business. It does not invent service prices or infer
missing duration/weather information. Durations use localized minute units.

Services is lazy-loaded in the existing workspace, with preserved filters across
tab changes, independent client filters, scoped reset and existing light/dark
surfaces. The original read-only detail increment is superseded by the native
service add/edit migration documented below.
Tab regression coverage exposed route-dependent scope cleanup: a changing router
navigate callback could cancel a new tab's request. Cleanup now depends on business
scope rather than navigation callback identity; business/session cancellation remains.

Unit coverage verifies nullable/legacy fields, duration formatting, malformed
pagination and cross-business rejection. Browser fixtures cover pagination beyond
50, filters, tab retention, business switching, reload, narrow-screen overflow and
permission-denied direct links without a service request. Live authenticated
validation remains pending; no automated test changes production records.
Verification for this increment: build, 17 unit tests and 20 desktop/mobile browser
fixture checks passed.

Providers is lazy-loaded with the same business-scoped query keys, cancellation,
permission gate and read-only detail treatment. It uses the existing
`GET /providers?groupId=...` endpoint. The Flutter implementation supports several
legacy response envelopes and provider records may omit `groupId`; this preview
validates identity and name fields, rejects every explicitly cross-business record,
and relies on the scoped request only where a legacy provider has no group field.
Because the endpoint has no documented search or pagination parameters, search and
50-row paging happen locally after the scoped response is validated. It cannot
create, edit or remove provider data.


## Calendar browsing increment (historical; superseded by feature expansion above)

Inspected Flutter `services/groups/agenda/agenda_api_client.dart` and backend
`routes/scheduling/agendaRoutes.js`, `controllers/scheduling/agendaController.js`
and `services/agenda/{index,aggregate,expand,filters,time}.js`. GET `/agenda/work`
checks `group:read`, accepts groupId/from/to/aggregate/limit/skip/types and returns
`{items,total,hasMore,limit,skip}`. Sending an explicit empty `types` includes all
available event types instead of the default work_visit subset. Server recurrence
expansion supplies synthetic occurrence IDs: React preserves `id` ahead of `_id`
to avoid collapsing multiple occurrences of one series.

The initial Calendar increment was a lazy read-only monthly agenda with 50-row pagination, previous/next
month, current month, localized event times and details. Requests use local month
boundaries converted to UTC; rendering uses the device time zone explicitly stated
in the UI. Query keys include user/business/month/page; signals cancel stale work.
Filters survive tab switches and reset on business changes. Wire validation rejects
missing business IDs, cross-business records, malformed dates and reversed ranges.

Compatibility boundaries: this consumes server-expanded occurrences; it does not
port Flutter recurrence calculation. The audited expansion uses UTC wall times and
nonrecurring boundary overlap differs at exactly midnight. Recurrence, exceptions,
DST and business-time-zone parity must be verified with authorized real data before
claiming a complete calendar migration. Editing, drag/reschedule, AI planning,
workers/maps/weather and sockets remain in Flutter. Refresh is explicit; no fake
live synchronization is advertised. Backend and production are unchanged.

Calendar verification: production build and 21 unit tests passed; the full browser
suite passed 28 fixture checks, including six Calendar checks across desktop and
mobile. The six Calendar checks also passed independently after hot reload settled.
An earlier run was disrupted by concurrent quotation-module edits while its import
was unresolved; the subsequent build and browser run passed. No live authenticated
business data was validated, and no production data was changed.


## Presupuestos browsing increment

The React preview adds `/presupuestos`, sidebar/Home entry points, scoped restored
workspace tabs and independent filters. Search and status filtering cover the
complete returned list; local 50-row pagination bounds rendered rows. There is no
server pagination contract in the inspected controller. Large response transfer
remains a limitation. Only server totals are shown; missing amounts/currency stay
unknown. EN/ES, shared responsive surfaces and permission gating are retained.

Source checked: Flutter `PresupuestosApi`/`PresupuestoKind`, backend
`routes/accounting/presupuestoRoutes.js`, `presupuestoController.js`,
`presupuestoPdfController.js` and `models/accounting/presupuesto.js`.
GET `/presupuestos/group/:groupId` supports status/client/kind/number sorting and
returns an array (the Flutter adapter also accepts `{items}`). Records must match
the requested business. GET PDF routes distinguish structured `/pdf` from
`/template-pdf` documents; drafts use `/preview`. Downloads use bearer-authenticated
blobs, check PDF signatures, cancel on unmount and revoke object URLs. Explicit kind
values take precedence over legacy template inference. Historical client snapshots
are preferred when supplied.

Compatibility caveat: the existing backend list GET reconciles linked-invoice
conversion references through `bulkWrite` when stale. The UI offers no writes, but
the inherited endpoint is not guaranteed side-effect free. No live endpoint calls
were made for this increment. Editing, issuing, conversion and template management
remain in Flutter; no document math or PDF generation was ported.

Validation: build/typecheck and 24 unit tests passed (including quotation scope,
nullable fields, monetary values and PDF routing). Six quotation browser fixture checks passed across desktop/mobile against a saved
production build, covering browsing, pagination, PDF download, retained filters,
business isolation, reload, denied direct links, error recovery and Spanish dark
mode. A saved build avoided interference from concurrent edits to unrelated modules.
Live authorized quotation validation is pending.


## Worker directory increment

Audited Flutter `services/time_tracking/api/time_tracking_api_client.dart`,
`models/workers/worker.dart` and backend `routes/time-tracking/timeTrackingRoutes.js`,
`middleware/requireWorkerTimePermission.js`, `controllers/timeTracking/read/listWorkers.js`,
`services/timeTracking/index.js` and `repositories/workerRepo.js`.
GET `/groups/:groupId/time-tracking/workers?status=active|archived` returns an array,
newest first. It defaults to active and supports neither search nor pagination.
The preview searches the complete status-specific response locally and renders 50
rows per page. Large-directory transfer cost remains a migration limitation.

The lazy Workers / Trabajadores directory provides search by name, account username,
job title or reference, active/archived filters, operational role and read-only details.
Optional account state remains unknown when absent; worker status and login account
presence are distinct. No wage totals or currency defaults are invented. Account
administration, time entries, advances, payroll, imports and exports remain in Flutter.

Access requires confirmed membership plus owner/admin/co-admin status for standard
accounts, or an explicit time_tracking:read/manage permission for a worker account
in this business. The profile contract retains only companyId and permission names
needed for this gate. Operational supervisor titles never imply access. Backend
authorization remains authoritative. Missing permissions deny direct routes before
fetching; API 403 and 404 are errors rather than empty directories.

Query keys include user/business/status; cancellation and wire business checks protect
business switching. Filters/page survive tab changes and reset on scope changes;
selected details clear on filter changes and errors. Only the active view mounts.
Live authenticated validation remains pending. No backend or Flutter changes are
part of this increment, and no production records are changed by fixture tests.

Worker verification: production build and 31 unit tests passed. Six dedicated
worker browser fixtures passed across desktop/mobile, covering paging beyond 50,
search, archived records, tab retention, business reset, reload, EN/ES, dark mode,
responsive overflow, denied direct links without data requests and 404 recovery.
These fixtures do not establish authorized live-data or full payroll parity.

The shared workspace browser regression file also passed 30 checks. Concurrent
module edits triggered development hot-reload warnings during that wider run; the
six dedicated worker checks passed with explicit page-error assertions.


## Gastos / Expenses browsing increment

Added lazy `/expenses`, sidebar/Home access and scoped restorable tabs. The existing
canViewAllData shell guard gates the initial business-wide listing; backend expense
scope additionally restricts managers versus individual uploaders. Queries include
user/business identity and cancel on scope changes. Filters survive tab changes and
reset for another business. Missing amounts/currencies remain unknown.

Inspected Flutter `ExpensesApi.list`, backend `expenseRoutes.js`,
`expenseController.listExpenses`, `expenseScope`, `expenseListQuery.js`,
`expenseReportingFilter.js`, `expenseSerialization.js` and `expenseDocument.js`.
GET `/expenses?groupId=...&page=1&size=50` returns
`{page,size,total,totalPages,expenses,summary}`. Search and date bounds are server-side;
`to` is exclusive, so the selected end date becomes the following UTC calendar day.
Every row must match the requested business; response pagination is validated.
Details display vendor identity, invoice number, issue/due dates, server subtotal,
tax/total, category, description, notes and original filename. No financial
calculations are ported. The aggregate response summary has no currency partition,
so the UI does not present it as a financial total.

Uploads, original-file access, OCR/review, editing, payment/reconciliation and exports
remain in the current application. GET `/:id/file` returns a short-lived URL rather
than document bytes; no speculative PDF download was introduced.

Validation: production build/typecheck and 40 unit tests passed, including three
expense contract tests for server values, missing fields, scope/pagination rejection
and inclusive-date conversion. Six desktop/mobile browser fixture checks passed
against a saved production build: server search/pagination, details, tab retention,
business isolation, reload, denied direct links without data requests, error recovery,
Spanish, dark mode and narrow viewport overflow. Live authorized data validation
remains pending; tests use synthetic intercepted API responses.
## Settings preview

Settings reuses the authenticated session, selected business, locale provider and
shell appearance/navigation state. It makes no additional business requests or
writes and adds no administrative permissions. Settings is available after the
existing business permissions check, including members without all-data access.
Language/theme controls mirror the top bar; compact navigation uses existing
user/business-scoped browser persistence. Theme remains shell-local; no new
cross-device persistence is claimed. Advanced editing, billing, membership and
plans remain in Flutter via an explicitly labelled handoff (verify business there).
Live data and administrative editing parity remain unverified.

Settings validation: TypeScript/production build and 43 unit tests passed; the
dedicated desktop and mobile browser fixture checks passed. Browser checks cover
local theme/language changes, tab retention, business switching, narrow layout and
absence of write requests. Concurrent development hot reload emitted context
warnings during the browser run; production runtime validation remains pending.


## Telegram browsing increment

Audited Flutter `services/telegram/api/telegram_api_client.dart` and backend
`routes/communication/telegramRoutes.js`, `controllers/communication/telegramController.js`
and `services/telegram/{accountService,chatService,messageService,normalize,serializers}.js`.
Telegram is owned by the authenticated user and external account, not by a business.
The preview labels this personal integration explicitly. Business switches reset
selection and cancel in-flight work, but the same personal accounts can appear in
every business workspace. No invented groupId is sent to these APIs.

GET `/telegram/account` returns accounts with owner and authorization session state.
Only active, explicitly authorized accounts load chats. GET `/telegram/chats` uses
accountId and refresh=true, refreshing the backend chat cache; this can sync metadata
but does not send Telegram messages. Search and 50-row pagination are local over the
returned chat list. GET `/telegram/chats/:chatId/messages` uses accountId, limit=50
and beforeMessageId. The backend returns newest-first normalized messages and paging;
React renders chronological pages, preserving string IDs and preventing repeat cursors.
These message envelopes do not echo chat/account IDs, so request keys and cancellation
provide their scope; account/chat responses additionally validate user/account IDs.

Telegram uses shared human-conversation surfaces with sender identity, timestamps,
plain text and captions. No AI branding or inactive composer controls are added.
Document downloads call the authenticated same-origin message-document endpoint,
never a server-provided download URL. Blob URLs are released and downloads cancel
on unmount or account/chat/page changes. Other media, topics, replies and rich content
link to the existing app. Unavailable accounts, empty lists and errors are distinct.

This increment is a browsing preview, not Telegram feature parity: the API supports
sending text/photos/documents, forum topics, connection/disconnection and export jobs.
Those existing workflows remain in Flutter and are not represented as read-only
backend limitations. No external messages are sent by implementation or tests.
Live authorized account/history/download validation and large-directory performance
remain pending. No new backend, integration credentials or production deployment.

Telegram verification: production build and 43 unit tests passed. Eight dedicated
desktop/mobile Telegram browser checks passed against a frozen production-build
snapshot with mocked APIs. Coverage includes account ownership/authorization, search
beyond 50 chats, older history and tab retention, account/business switching, dark
mode, EN/ES, mobile overflow, authenticated download and recoverable errors. Initial
development-server runs were affected by concurrent hot reloads and two incorrect
test labels; corrected assertions passed against the fixed snapshot. No live
Telegram messages or production test records were created.


## Notas / Notes browsing increment

Added lazy `/quickNotes`, sidebar/Home entry points, scoped restored tabs and
independent filters. Inspected Flutter `QuickNotesApi`, backend
`quickNoteRoutes.js`, `quickNoteController.js`, `quickNote.js` and `group:read`
policies. GET `/groups/:groupId/quick-notes` returns `{notes,columnLimits}`, excludes
deleted records and populates client/assignee identities within the business.
The endpoint permits ordinary members as well as administrators. React waits for
verified business permissions and exposes Notes before the business-wide admin
listing guard; the backend retains final authorization. No access is inferred from
an operational job title.

Every note's groupId is checked. Queries include authenticated user/business scope
and cancel on scope changes. Search covers title, details, client and assignees;
status filters preserve todo/in_progress/done. Local 50-row pagination limits DOM
size but the endpoint returns the entire board, so transfer remains unbounded.
Details preserve multiline text, nullable relations, due date, creator and update
date. Shared surfaces, localized copy and accessible controls are reused. Board
limits are validated but no mutation or limit-enforcement workflow is implied.
Creation, editing, moves, deletion/history and board configuration remain in Flutter.

Validation: production build/typecheck and 47 unit tests passed, including three
notes contract/filter tests. Six desktop/mobile checks passed against a saved
production build: member access, search/status/pagination, details, tab retention,
business isolation, reload, denied requests/recovery, permission lookup failure
without a notes request, Spanish dark mode and narrow viewport overflow. Tests
intercept synthetic data; live authorized validation remains pending.


## Main menu alignment with Flutter

The shared React main menu mirrors `_dashboardNavigationGroups` in Flutter
`dashboard/layout/wide_layout.dart`: General; Operations; Management; Communication;
Configuration. Sidebar and dropdown share one ordered definition and preserve route
IDs, scoped saved tabs and existing feature/permission filtering. Invoices is labelled
Income in the main menu; presupuestos is labelled Proposals. Contextual Income tools
retain their routes and collapsed state, and client/service/provider buttons live in
the directory module. These tools no longer flatten or precede the global menu.

At this initial menu increment, Premium, Invoices by client and Bank had legacy
landing views. Subsequent increments migrated them; see the native module entries
and Invoices by client audit below. Their existing permission gates are retained. Main menu
rows reuse semantic surfaces, soft-blue selection and dark equivalents, adding the
Flutter checkmark, section separators, scroll containment and Escape-to-close behavior.

Menu validation: production build and 47 unit tests passed. Eight desktop/mobile
fixture checks passed against a frozen build, covering exact group/order/labels,
selected calendar, Escape dismissal, dark mode, overflow, denied entries/routes,
legacy landing restoration and contextual income submenu/collapse retention.
Desktop dark and mobile light screenshots were visually inspected. No Flutter or
production deployment changes were made.


## Funciones Premium screen increment

Replaced the existing Premium menu handoff with lazy `/premiumPlans`. Retained its
existing business-wide permission gate, navigation identifier and saved tabs.
The authenticated business response now preserves subscription data and all four
premium flags. Subscription terms are validated inside this screen so malformed
billing metadata does not prevent unrelated workspace modules from loading.
Missing data is explicitly unspecified; no default price, renewal date or active
plan is invented. Zero prices remain valid. Recorded entitlement status is shown
separately from access flags, which remain authoritative for feature availability.
The founding-business override matches Flutter's existing policy.

Source checked: `PremiumPlansScreen`, `GroupSubscription`, `premium_feature_access.dart`
and backend `models/group/group.schema.js`. Displayed terms include plan/status,
base price, billing frequency, free/current period end, next payment, payment method,
discount and renewal terms. Cards cover email, banking, AI and routes, with recorded
entitlement price/expiry/conditions when supplied. Existing semantic surfaces and
centralized light/dark colors are reused with a responsive card grid.

No checkout, activation requests, support messages or subscription writes were added.
The current-app link retains those workflows; enabled access does not imply the
feature has been fully migrated to React.

Validation: build/typecheck and 50 unit tests passed, including three Premium tests
covering preserved wire fields, missing data, zero prices, malformed dates/money,
feature flags and founding-business access. Four desktop/mobile browser fixture
checks passed against a saved build: terms/access display, tab restoration, business
isolation, missing metadata, permission denial, Spanish dark mode and narrow-screen
overflow. Live authorized data validation remains pending.


## Left-menu behavior migration

Audited Flutter `wide_layout.dart` destination groups, grouped switcher and
unified/split composition, plus the existing React main menu and IncomeMenu.
The React shell now puts Income navigation (including creation, recurring and
receipt routes) in the unified sidebar, and client/service/provider links in the
client directory sidebar. Split mode keeps the global grouped menu and existing
contextual tool controls. Other modules retain their own controls; this increment
does not claim complete migration of every Flutter module-specific sidebar.

The global switcher always presents the Flutter group order. Subpages select their
owning module. Escape and selection restore trigger focus; outside pointer/focus
exit dismisses the popup. Arrow/Home/End navigation reaches all destinations.
Popup height respects the bottom workspace bar; resize dismisses stale positioning.
Compact Income navigation retains stored group-collapse state and accessible labels.
Existing route IDs, scoped tab history, draft buffers, close/business-switch guards
and backend authorization are retained.

Calendar, map and notifications now remain visible for members, matching Flutter
`group:read` navigation; owning APIs continue to enforce access. Admins can see
AI/email entries even without their Premium feature and receive the existing access
explanation. React's existing personal Telegram and settings access is preserved.
No external-account permission or document mutation permission was broadened.

Validation: build/typecheck and 66 unit tests passed. All 14 dedicated desktop/mobile
menu, Income and sidebar fixture checks passed, covering groups/order, parent
selection, both layouts, collapse retention, keyboard/outside dismissal, restored
tabs, permissions, dark styling and bottom-bar clearance. Mobile light/dark
screenshots were inspected. Browser checks use a saved
production build to avoid interference from concurrent edits in this workspace.
Live Flutter/React side-by-side acceptance remains pending; this is source-based
behavior migration with fixture-backed verification, not a full product-parity claim.

## Quick-preferences viewport and keyboard repair

The bar popup measures available visual-viewport space from the actual bar bounds
and updates on bar resizing, placement/collapse changes and viewport changes.
Open bar panels sit above the mobile sidebar/scrim. Panels expose dialog semantics
and move focus to Close on opening; existing Escape/Close focus restoration remains.
Disabled saving controls now have a visible busy treatment.

Validation: build/typecheck and 72 unit tests passed; four desktop/mobile bar and
quick-settings fixture browser tests passed against the production build. Added
568×320 containment checks for top/bottom placement and scrolling to the last action,
plus opening-focus assertions. Inspected the mobile dark Spanish screenshot.
The initial dev-server run reset at login before reaching these controls; production
build checks passed. Live account and physical-device validation remain pending.


## Document detail drawer migration

Invoice, receipt and quotation row selection now mounts a shared right-hand drawer
(full-screen on narrow viewports), following Flutter's InvoiceDetailSheet structure.
It reads each scoped document endpoint, validates document/business identity, and
loads history and PDF only on their respective tabs. History checks its document
identifier and displays the nested actor supplied by the existing API. PDF downloads
use authenticated same-origin endpoints, draft preview/template PDF routing, signature
validation, abort signals and revoked object URLs. Server totals are preserved.
Summary includes dates, delivery and invoice payment/internal-note data; lines and
existing protected editor entry points remain available. No writes were introduced.
Linking, sending and internal-note editing remain explicit current-app handoffs,
not full Flutter action parity. Existing backend invoice GET may normalize/persist
legacy totals; this pre-existing server behavior was found during source inspection.

Validation: initial build/typecheck, 72 unit tests and 26 desktop/mobile fixture
checks passed (8 drawer checks plus 18 editor regressions). After correcting the
backend's nested history actor shape, the 8 drawer checks passed again and
typecheck passed. Desktop/mobile screenshots inspected; no live accounting requests
or production changes were made. Live parity and real PDF rendering remain pending
(the browser fixtures use a minimal PDF signature to test transport and URLs).

## Split contextual navigation repair

Split now retains a separate Income/client-directory sidebar at viewport widths
of 1100px and above. Below that breakpoint, existing module dropdowns and client
toolbars remain available without consuming another content column. Global menu
selection, contextual selection and stored Income group collapse remain independent.
The main content ancestor remains mounted while switching Unified/Split.

Validation: full build/typecheck and 72 unit tests passed. Twelve desktop/mobile
sidebar, Income and quick-settings fixture browser checks passed against an isolated
production bundle, including layout switching and main-container retention. Desktop
screenshot inspected. Initial shared-output checks were affected by concurrent edits;
final typecheck passed after unrelated AI translation changes completed. Live account
and full Flutter parity validation remain pending.

Final production build/typecheck passed. Four additional desktop/mobile quotation
browsing and authenticated PDF-download regressions passed after updating their
old menu selectors and detail/PDF fixtures for the new drawer.

## Calendar layout alignment with Flutter

The React calendar now groups primary view/date controls into one compact toolbar,
with a desktop mini month navigator and separate secondary calendar tools. Week/day
views have sticky day headings, circular today markers, a shared left hour-label
column and quieter grid lines. Wide screens show an event-details empty state;
selected event actions retain the existing permission, confirmation and evidence
flows. Narrow layouts use a scrollable tools row and retain horizontal calendar
scrolling. All added copy is EN/ES and colours resolve through semantic theme tokens.

This is presentation alignment, not full Flutter parity: calendar membership/avatar
filters, the Flutter global contextual sidebar and live current-time indicator are
not added here. Existing weather, search, assigned-to-me, drafts and planning access
remain unchanged. Production is not replaced; live authorized visual acceptance is
pending.

Validation: six calendar unit tests passed and the production Vite bundle built.
Typecheck passed once during this work; a later full build was blocked by missing
invoice translation keys in concurrently edited Income files (no calendar errors).
Browser validation uses API fixtures and an isolated saved bundle, not live data.
All 24 desktop/mobile calendar browser fixture checks passed against that bundle,
covering editing, tasks, evidence, permissions, AI confirmation, draft retention,
business isolation, dark mode and navigation. Desktop light screenshot reviewed.


## Workers directory and inline profile editor

Migrated Flutter WorkerDirectoryView/WorkersFormPanel structure into the React
Workers route: worker/partner tabs and counts, linked-user membership classification
(owner/admin/co-admin, never operational title), 8-row alphabetical pagination,
search, active/archived/all filters, ascending/descending order, card/list views,
month picker/arrows, rate badges and inline create/edit/hours panels. All-status
filter combines the two supported status requests because the existing backend
defaults an omitted/empty status to active and does not implement status=all.

Worker list requests include month for current advance context. Hours fetch scoped
time entries and authoritative totals using an exclusive next-month boundary;
client formatting does not replace payroll calculations or rewrite historical rates.
Profile creation uses POST /groups/:id/time-tracking/workers; editing uses PUT
/workers/:workerId. Wire records and response identity/business are validated.
Admin roles or explicit same-company time_tracking:manage permit writes; read-only
worker accounts retain disabled fields. Saves require confirmation, retain failed
input, and lock ambiguous results against duplicate creation. Scoped in-memory
worker drafts survive inactive routes and participate in close/business/sign-out/
unload guards; changing business clears drafts after confirmation. No live writes
were performed in this task. The backend remains the authorization authority.

Partner account linking, credentials, time-entry mutations, imports/exports and
advanced analytics retain labelled current-Hexora handoffs. This is not full Workers
workflow parity. Existing backend worker profile writes have no atomic revision
precondition; concurrent edits remain a compatibility limitation.

Validation: final build/typecheck and 78 combined-tree unit tests passed; 16
desktop/mobile fixture checks passed across worker-migration.spec.ts and
workers.spec.ts. Checked role-based partner classification, monthly rollover,
profile create/edit confirmation, retained drafts, read-only permissions, uncertain
response locking, business-switch cancellation, directory search/paging, scope
isolation, API error recovery and narrow layout. Inspected desktop light and mobile
dark screenshots. Initial broader build encountered concurrent invoice translations;
subsequent full build/typecheck passed without modifying that work. Live authorized
acceptance and full Flutter parity remain pending.

## Recurring invoices workspace migration

Replaces the basic recurring-invoice status page at the existing `recurringInvoices`
route with `features/recurrences/`. Recurring receipts retain their independent
workflow. The source reference is Flutter's `recurring_invoices_screen.dart`, its
list/filter/detail/editor widgets, `recurrence_frequency.dart` and
`RecurringInvoicesApi`, plus the inspected backend `recurringInvoiceController.js`,
`recurringInvoice.js` and `recurringInvoiceRoutes.js` in the local backend snapshot.

The API's `GET /recurring-invoices?groupId=...` returns the complete collection;
search/filter/sort operates on that data and renders 25 rows at a time. Client
names/statuses resolve through business-scoped `/clients` pages of 200; editor
client search is debounced and paginated separately. The default view shows active
series and excludes known inactive clients, with no implicit row selection. Unknown
amounts remain unspecified; zero totals remain zero. Small screens use labelled
rows instead of forcing the desktop table width into the page.

Details use the existing series, generated-invoices and activity endpoints. Generated
invoice viewing reuses DocumentDetail/PDF handling. Activity remains explicit about
limited history. Permissions reuse the existing document-write capability; server
routes additionally enforce group read/update authorization. Every parsed series,
client and generated document is checked against the selected business. Query keys
include user/business scope and query requests receive cancellation signals.

Create/update supports client selection (immutable on edit), concept, currency,
notes, flat template lines, discounts, all six canonical frequencies, intervals,
local time/IANA zone, billing day, end date/count, excluded dates, invoice date
policy/clamping and optional invoice time. Start date stays immutable on edit as in
Flutter. Legacy `trimestal` is read as `trimestral`; unknown frequencies fail closed.
`POST /preview` owns schedule and money calculations; changing any form input
invalidates review. No new local accounting or recurrence engine is introduced.
Cached per-line totals are removed only when numeric inputs change; untouched line
metadata follows its line when another line is removed. Unchanged lines are omitted
from schedule-only updates. Existing issued documents are never rewritten here.

Draft forms and filters use the scoped income draft store, participate in existing
business-switch/tab-close/unload protections and survive inactive-tab unmounts.
Writes require confirmation, a synchronous duplicate lock, scope checks, and a
fresh series revision check before updates. This is preflight conflict detection,
not an atomic backend If-Match guarantee. Transport/server uncertainty locks writes
until the user explicitly checks server records; no automatic create/run retry.
Manual generation calls only `/:id/run`, never the internal bulk `/run` endpoint.
Generation responses direct users to generated invoices/activity instead of claiming
an invoice was generated solely because the request returned successfully.

Validation: full build/typecheck passed; 86 combined-tree unit tests passed, including
seven recurrence contract tests. Twenty-four desktop/mobile browser fixture checks
passed against an isolated production bundle: table/filter/details, create-preview-save,
preview invalidation/error, uncertain-save retention, conflicting edits, successful
edits, confirmations, single-series generation/cancellation, permissions, foreign
business rejection, tab retention, Spanish dark mode and existing Split/Unified
navigation. Screenshots of desktop/mobile light lists and the Spanish dark editor
were inspected. Concurrent in-progress edits caused transient unrelated typecheck
errors; the final full build passed. No live financial records were modified.

Live API acceptance, physical devices, performance with large real portfolios and
full Flutter parity remain pending. The React editor covers the flat recurring-line
API; it does not claim migration of every Flutter rich/grouped template editing
interaction. The recurrence API currently provides no server-side list pagination,
atomic revision preconditions or client-supplied idempotency key.

## Bank screenshot layout migration — 2026-12-02

The React Bank viewer now uses a compact search/date/type toolbar, a bounded
scrolling table with sticky functional headers, contact/notes/document columns,
signed amount badges, row details actions and server range/page totals. Narrow
screens wrap controls and horizontally scroll the table. All new copy is EN/ES;
canvas, selection and dark surfaces use semantic tokens. Optional contact and
reference fields are validated from existing Flutter entry fields. Missing values
remain unspecified; this increment does not infer a currency or add reconciliation,
bulk mutations or unsupported filter/sort buttons. Page size remains the existing
validated 50-entry contract. Balance remains available in transaction details.

Validation: three banking contract tests and two desktop/mobile browser fixture
checks pass, including date/type filtering, contacts/references, details, imports
and restricted-business isolation. Screenshots reviewed; no live account calls or
production changes. Final build/typecheck passed after a concurrent syntax error
in the income module was resolved. Banking runtime checks used a dedicated
current-source Vite server rather than the older preview server.

## Invoice creation step 3 layout

The invoice wizard's manual lines step now uses a compact toolbar, expandable
line cards, explicit up/down reordering, confirmed removal, a document note panel,
a read-only payment-status card and a draft-save/saved-total row. Completed steps
have check marks and Manual is nested below Lines. Wide layouts extend the bottom
bar beneath the step rail; mobile keeps that bar in document flow to avoid covering
inputs. Receipt/quotation and existing issued-document editors retain their layout.

No local totals or new payment mutations were introduced. Saved totals are hidden
when lines or currency have changed. The UI explicitly retains groups, checklists,
AI/JSON modes and payment editing in Flutter; this is not complete feature parity.
Save draft uses the existing confirmed save, canonical reload, scope guards and
ambiguous-write protections, and advances to review after a successful save.

Validation: initial full build/typecheck and 9 document contract tests passed.
All 24 desktop/mobile document fixture browser tests passed against an isolated
saved production bundle, including the new line editing/reorder/draft-save case;
light/dark screenshots were captured and desktop/mobile light screenshots reviewed.
A later build for final footer CSS refinements was blocked by concurrent syntax
errors in src/app/shell.tsx (lines 387–390); those footer refinements are not included
in the saved-bundle browser results. Live financial/visual acceptance is pending.


Follow-up footer verification: two additional desktop/mobile fixture checks passed
with the final invoice-lines.css injected into the saved production bundle.
This verifies the final CSS separately; it does not establish a successful fresh
whole-workspace build while concurrent shell syntax errors remain.

New invoice date default: new invoice forms initialize issueDate from the device's
local calendar day. Existing forms and server-loaded dates are unchanged. Full
build/typecheck, 10 document contract tests (Europe/Madrid, including the UTC/local
midnight boundary) and four isolated desktop/mobile date-flow fixture checks passed.

## Calendar layout and functionality audit — 2026-12-02

Compared React's calendar with Flutter `main_calendar_view.dart`, its permission
helper and the supplied week-view screenshot. The new default is week when no
view is selected; existing in-session view choices remain intact. The mini-calendar
and secondary tools can be toggled, and empty event details no longer consume a
column. Week/day layouts use equal-width days, a separate sticky time gutter,
sticky headers, aligned all-day bands, ISO week number and a minute-updating current
time marker. Initial scrolling targets today or 08:00 for other dates. Clicking an
hour opens a draft for that date/time, including a next-day ending at 23:00.
Assignee filters use validated business membership with initials; they do not
claim online presence. Details receive keyboard focus and Escape/close restores
the event trigger. Controls wrap on narrow screens; time grids scroll internally.

| Capability | Audit outcome |
| --- | --- |
| Day/week/month/agenda; date navigation and today | Implemented; fixture coverage including equal columns, week/year boundaries and current-time updates |
| Search, all/mine/member filters, upcoming/completed, task statuses | Implemented; statuses use existing task API, lists remain bounded by the selected month |
| Event/task creation and editing, clients/services/assignees | Implemented with review confirmation and draft retention; client options now fetch all pages (bounded at 10,000, explicit failure at cap) |
| Canonical event edits and responses | Verify business and event ID; malformed/mismatched responses are not treated as a successful edit |
| Task completion/reopen, deletion, series-wide actions | Existing routes preserved; confirmation and required-photo checks covered by fixtures |
| Forecast | Uses saved profile location, has an explicit missing-location/error state, can be disabled |
| Photo evidence | Existing upload/read SAS flow retained, upload fixture checks ensure no authorization header goes to storage |
| Business hours | GET/PATCH retained, read-only controls and submit guard enforced, save response must match requested values |
| AI event/route planning | Selected-date context, reviewed confirmation, route reordering and uncertain-result protection retained |
| Scope and permissions | Admin editing and AI gates retained; business changes clear drafts/details, denied direct links do not load events |
| Recurrence | Basic creation and series-wide edit/delete remain available; occurrence-specific exceptions/removal and advanced selectors remain in Flutter |
| Other advanced Flutter tools | Drag/resize, voice, durable AI history, sockets and full Insights analytics remain outside React parity |

Backend source inspection: `services/event/crud/updateEvent.js`,
`services/event/utils/event.recurrence.js`, `services/event/crud/createTask.js`,
`routes/scheduling/eventRoutes.js` and client list pagination. Recurrence removal
cannot safely be advertised from a frontend-only change: the inspected helper
accepts null but falls back to the existing reference via nullish coalescing after
deleting the rule. Recurrence timezone/DST expansion still needs live parity
validation. No backend changes or production writes were made.

Validation for this increment: build/typecheck passed; seven calendar unit tests,
44 calendar feature desktop/mobile checks and six existing calendar workspace
regressions passed (50 browser checks total, including targeted reruns after test
navigation fixes). Fixtures cover requests and interaction state, not actual server
acceptance or real storage. Screenshots reviewed for full-width desktop week,
mobile week/day, tablet sizing and Spanish dark mode at 320px with reduced motion.
The legacy mobile checks now dismiss the expanded navigation drawer before using
calendar controls; resize assertions wait for the responsive layout to settle.
Live validation, deployment and full Flutter parity remain pending.


## Bank transaction actions increment

Audited Flutter statement row menu, notes and invoice-link APIs, expense linking,
local not-applicable map and bank-share dialog against the backend statement,
expense, manual invoice search and financial chat routes. The React row menu now
opens native modal dialogs with keyboard focus containment, Escape handling,
EN/ES labels and semantic light/dark surfaces. Income links use issued invoices;
negative transactions use expense documents. Multi-selection replaces existing
links (empty selection unlinks), with explicit payment-reconciliation confirmation.
Linked invoices reuse the document detail/PDF drawer; linked expenses load a scoped
summary. Notes enforce the API's 1,000-character limit and blank notes clear them.

Not-applicable reasons are session-local UI markers, not persisted bank status.
Chat choices require both global and per-conversation financial capabilities plus
team type. Submission uses the existing bank-transaction message endpoint, masks
account numbers and does not imply delivery. Server permission checks remain
mandatory; notably note and expense-link endpoints may reject another importer's
rows even for an administrator. Drafts remain in the scoped in-memory workspace,
with leave protection, busy guards and no automatic write retries. Uncertain
responses require checking records/chat before a new attempt. Statement imports,
provider connection and automatic matching remain in Flutter.

Validation is fixture-only; no real bank records or chat messages were changed.

## React unified navigation tree — 2026-12-02

Audit: React `shell.tsx`, the former main menu/module switcher and IncomeMenu
repeated destinations across active-module sidebars, split context panels and
inline tools. Flutter's `dashboard/navigation/group_dashboard_left_nav.dart`,
`mobile_nav_registry.dart` and `dashboard/layout/wide_layout.dart` retain their
own compact rail, contextual sidebar, workspace-tab and independent mobile
contracts. Flutter source is unchanged by this increment.

React now defines all 31 existing destinations once in `app/navigation-tree.ts`.
Income contains invoice/receipt branches and the existing invoice-client Flutter
handoff; proposals and client management have their own branches. Clients,
services, providers and every former income action are reachable without changing
modules first. Parents disclose; leaves use the existing tab opener and route
history. The redundant context sidebar and inline duplicate navigation are gone.
Saved split/unified preferences both use this tree without overwriting shared
server preferences. Compact flyouts are keyboard reachable, dismiss on Escape,
outside pointer, resize or navigation, and return Escape focus to their trigger.
Expanded branches persist per authenticated user/business; active ancestors open
automatically; collapsed descendants unmount after a short reduced-motion-aware
exit. Semantic canvas/surface/selected-tab tokens preserve light/dark hierarchy.

Validation uses mocked APIs, not live tenant data. Build/typecheck and dedicated
navigation, permissions, workflow and scoped draft/expansion tests cover the
migration. Desktop/mobile browser coverage includes destination completeness,
compact flyouts, branch persistence, limited access, saved split preferences,
active tab visibility, keyboard switching and close/reopen history. Unrelated
feature browser fixtures that directly target the removed menu switcher require
selector migration before running the entire historical browser suite. No backend
API, Flutter implementation, production data or deployment was changed.

Validation: final build/typecheck passed; 94 combined-tree unit tests passed,
including six bank contract checks. Four dedicated desktop/mobile action scenarios
passed for both income and expense links, linked document viewing, rejected note
save with retained input, local-only reasons, eligible chat sharing, Escape and
modal horizontal bounds. Mobile dark and desktop light screenshots were inspected.
The existing bank viewer also passed two desktop/mobile fixtures before the
concurrent navigation-tree update. This increment supersedes its earlier read-only
actions boundary; live authorized banking and deployment remain pending.

Final navigation verification: production build/typecheck passed; 8 targeted unit
checks and all 10 desktop/mobile navigation browser checks passed against a fixed
build snapshot. Light/dark screenshots inspected. The snapshot runner avoids HMR
interference from concurrent work. The initial mobile display now honors an
explicit icons-and-text preference instead of overriding it with the viewport.

Navigation color correction: Claro azul now uses the same shared chrome surface
for the tree sidebar, compact flyouts and workspace bars. Inactive text, branch
fills and connectors use the corresponding chrome tokens; selected leaves retain
the functional surface and primary indicator. Other themes retain their mappings.

## Telegram reference layout — 2026-12-02

Compared the existing React Telegram view with Flutter's Telegram section and
chat-list implementation and the supplied screenshot. React now uses a compact
header with account management in a disclosure, a fixed-width chat directory,
sticky search/category controls, colored identity initials and chat-type badges,
and a full-height conversation/empty panel. Each pane owns scrolling; mobile
retains directory-to-conversation navigation and the back button. Same-day chat
timestamps show time; older ones show the localized date. Semantic theme tokens
own surfaces and identity colors.

No API or send behavior changed. Account selection and connection management
remain available in the header disclosure. History, downloads, scoped drafts,
send uncertainty guards and attachment controls remain intact. Export, forum
management and account linking still hand off to current Hexora; this layout
migration does not claim those features are native React implementations.

Validation: build/typecheck, 3 Telegram contract unit checks and 6 desktop/mobile
browser fixture checks passed. Inspected desktop/mobile screenshots. Checks cover
category filters, detail/back navigation, text and attachment sends, chat draft
isolation, uncertain-send lockout and rejection of foreign accounts. Live Telegram
integration was not exercised; no messages were sent to real users.


## Email functions increment

Audited Flutter MailApiClient, MailConsoleScreen/account/footer/template managers,
compose flow and blob uploader against mailRoutes, mailController,
mailAccountController, mailFooterController, messageTemplateController,
requireBusinessMailbox and group:update policy. This increment supersedes the
read-only boundary in the earlier Email browsing increment.

- Conversation list/search now uses GET /mail/threads (25-row opaque cursor pages),
  and GET /mail/threads/:key returns scoped messages and attachment metadata.
  All/Unread/Important counts apply to the current page; the audited backend emits
  no important flag and has no setter. No decorative importance action was added.
- Read applies to unread messages in the selected conversation; unread and
  archive/trash/spam act on the latest message, matching Flutter. Move actions
  explain their scope and require confirmation. Reading itself does not mutate.
- Compose uses /mail/send; reply and forward use their message-specific endpoints.
  Recipients/CC/BCC are validated; reply recipients remain server-owned. Template
  substitution is reviewed as editable content; unresolved placeholders block send.
  Signatures use footerId/applyDefaultFooter. Replies can include selected original
  attachments; forwards optionally include originals and uploaded files.
- Upload follows Flutter's /blob/users/me/upload-sas + Azure PUT flow, validates the
  user blob prefix and HTTPS Azure origin, and never forwards API authorization to
  storage. The UI limits each file to 10 MB. Failed uploads retain an editable draft.
  Existing document-specific PDF sending remains in Income's sending workflows;
  the email composer does not recreate its invoice editor/wizard or bulk grouping.
- Downloads use the authenticated scoped attachment API and temporary object URLs;
  the API client's explicit download mode preserves existing PDF MIME validation.
- Account GET/PUT and POST /mail/account/sync verify configured group IDs. Passwords
  stay in component memory, never draft/session/local storage, and must be re-entered
  after tab changes. Administrators remain gated by the shell and server policy.
- Templates and signatures support scoped list/create/update/delete, default flags
  and previews. Template purpose/language follow backend categories. Mutation
  preflight verifies a selected record still appears in the current business list;
  there is no invented atomic revision or conditional-write contract.
- Queries have user/business keys and abort signals. Session-memory drafts reset on
  scope changes, survive tab switches and participate in close/business/logout/unload
  guards. Writes have synchronous busy locks. Unknown/processing send outcomes retain
  the draft and block resubmission; accepted sending is never called delivery.
- Message HTML is confined to sandboxed srcdoc with restrictive CSP and no-referrer;
  scripts, forms and remote resource loads are blocked. Its white background is a
  document-preview exception, preserving incoming email styling rather than forcing
  the workspace dark palette into the source document. Ordinary conversation text
  stays on the semantic canvas. Local feature controls reuse the shared workspace
  tree; no second global/module sidebar was introduced.

Compatibility boundaries: no new importance mutation, trash restoration, permanent
mail deletion or document-creation wizard was invented. Backend partial operations
can leave some messages already marked read on error; refresh checks the actual
state. Local guarding cannot provide server-side idempotency for arbitrary mail.
Validation is entirely intercepted fixtures; no real messages, credentials, mailbox
settings or cloud files were sent, saved or uploaded.

Verification: final production build/typecheck passed; 14 focused mail/API unit
checks and all 20 desktop/mobile browser scenarios passed (16 function checks plus
four browsing/permission regressions). Coverage includes scoped cursor search,
folder/business reset, supervisor denial before mail requests, replies/forwarding,
recipient validation, confirmation cancellation, read/move actions, downloads,
blocked HTML scripts/tracking network loads, template adoption, attachment upload
and failed-upload recovery, failed/uncertain send retention, tab drafts, account
verification/sync, template CRUD, signature preview/create, Spanish dark mode and
viewport bounds. Mobile dark screenshots were inspected.

The broader unit run recorded 102 passing tests and one unrelated failing assertion
in tests/document-editor.test.ts, "keeps advanced documents out of the basic editor,
preserves revision checks". Mail/API focused checks passed again after adding the
attachment-download regression. Build blockers in concurrent invoice work were
limited to a missing JSX closing brace and missing generic save/cancel locale keys;
those syntax/translation omissions were repaired without changing invoice logic.
Live mailbox/provider validation, cross-browser parity and deployment remain pending.


## Invoice groups and contextual AI — 2026-12-02

Compared Flutter `independent_invoice_blocks_editor.dart`, `invoice_block.dart`,
`invoice_editor_controller_evidence_flow.dart` and `invoice_lines_ocr_service.dart`.
The React draft editor now uses section blocks with stable `blockId`, `groupKind`,
`groupValue` and item `parentGroupId`, persisted with `grouping.mode = explicit`.
Date/property inheritance updates followers after confirmation and preserves
individual overrides. Moving to a conflicting group confirms metadata replacement;
ungrouping preserves amounts and metadata, while deletion confirms child removal.
Group graph validation rejects duplicate identities, invalid dates and orphan members.
Composite work concepts are retained and editable as separate text lines.

Invoice AI is contextual under invoice Lines → AI Chat, using the existing multipart
`/invoices/:id/lines/ai-chat` and JSON `/lines/ai-preview` APIs. New invoices require
confirmed draft creation before chat, including empty drafts supported by Flutter's
explicit-group flow. Chat input, attachments, history and proposals live in the
existing user/business-scoped editor store; requests abort when the view unmounts.
Validated proposals preserve matched item identities, group membership, discounts
and structural blocks. A baseline check prevents overwriting subsequent manual
changes. Applying requires confirmation and only changes the local editor; saving
retains preflight conflict checks and uncertain-write lockout. Preview uses proposed
values and organization blocks. Server totals remain authoritative; no new local
money calculation or PDF artwork is introduced.

Compatibility boundaries: this increment covers draft invoices. Issued-document
audited edits retain their existing flow. JSON import, payment editing and advanced
invoice types still use Flutter. Chat history remains session-memory state, not a
new durable backend conversation. AI references must match a sent item identity or
use a new-item identity; malformed references fail closed. No general Insights
permissions are reused for contextual invoice chat. Live backend, AI/OCR and actual
PDF renderer parity remain pending; no deployment or production writes performed.

Validation for invoice groups/AI: production build/typecheck passed; 17 targeted
unit checks and all 28 desktop/mobile document browser fixture checks passed.
Coverage includes inheritance overrides, group round trips, confirmed empty AI
draft creation, multipart attachments, failed-request recovery, reviewed proposal
application, PDF request payloads, stale-proposal blocking, billing denial and
existing save/issue/audited-edit regressions. Desktop light and mobile dark chat
screenshots were inspected. Live AI/OCR, actual PDF rendering and deployment remain
pending. No production documents or announcements were written.

## Mailbox readability refinement

The React mailbox now uses compact named participants, stable date alignment,
independent list/reader scrolling, expandable original addresses and responsive
search controls. Plain-text inline base64 image payloads are replaced only for
presentation; original message data and reply recipients remain unchanged.
Formatted view suppresses duplicate plain text and retains the sandbox/CSP.
Verification: production build/typecheck, 9 mail unit tests and 22 desktop/mobile
browser fixture checks passed. Reviewed desktop/mobile reader screenshots and
included Spanish dark-mode overflow coverage. Existing dirty-draft tab tests were
updated to match the accessible “Emails Unsaved” name. Live mailbox/provider
validation and deployment remain pending; no real messages were sent or modified.

Final combined-tree build rerun was blocked by a concurrent, unrelated TypeScript
translation-key error in `src/features/income/invoice-action-help.tsx:47`
(`invoiceHelpCollapseLabel`). The earlier build passed; the final browser suite
passed all 22 checks. This task did not modify the invoice help implementation.


## Invoice action information — 2026-12-02

Migrated manual line/group action help using Flutter's capability response contract:
`GET /invoices/manual-editor/capabilities?lang=…&groupId=…`. Scoped query keys include
authenticated user, business and locale; reads abort on unmount and malformed or
foreign-scoped responses fall back to local help. Both `invoiceEditor.blockTypes`
and legacy `actions` descriptions, tips and examples are accepted. Server content
is rendered as text. Help does not change action availability or permissions.

Reused the shared Radix tooltip with a bounded multiline style; every manual line
and group action has explicit help. An expandable native details guide offers the
same information on touch devices and for disabled actions. Existing button clicks,
confirmation and save behavior are preserved. Discount copy explicitly describes
the React per-line controls, without advertising Flutter's document-wide control.

Build/typecheck, 2 new contract unit tests and all 32 desktop/mobile document fixture
checks passed; EN/ES hover, focus, Escape, touch guide and fallback descriptions were
verified. Spanish mobile dark screenshot inspected. Live service verification and
production release remain pending.


## Invoice client-name search — 2026-12-02

Step 1 already sent the Flutter-compatible `q` query, but filtered options were
hidden inside a closed select and an out-of-results selection fell back to its raw
ID. Search now trims input, resets pagination, shows selectable matching names and
billing context, and suppresses stale results during debounce/loading. Enter and
ArrowDown focus the results instead of submitting the invoice step. The selected
client uses an independently scoped detail query (shared with the client context)
so its label survives filtering and empty results. Selection remains explicit.

Build/typecheck and all 34 desktop/mobile document fixture checks passed. The new
Spanish regression reproduces Las Alondras Playa → Alqueria, confirms the old
selection keeps its name, selects by keyboard, checks no-results behavior and
verifies no invoice writes. Spanish dark desktop screenshot inspected. Live account
validation remains pending; no production invoices changed.

## Telegram loading recovery

Initial chat reads now use the existing `refresh=false` endpoint, which returns
owned cached chats without blocking on sequential TDLib loading. Directory Refresh
explicitly requests `refresh=true`, with a 20-second client timeout; cached chats
remain usable on synchronization failure. Empty directories expose Refresh.
Missing/removed saved account IDs prefer an authorized account; explicit existing
account selections and owner checks remain intact. Document downloads use the
binary download option instead of the API client's PDF-only mode.

Verification: build/typecheck, 4 Telegram unit tests and 8 desktop/mobile browser
checks passed against the rebuilt preview. The initial browser run hit a stale
preview bundle; the rebuilt run verified menu entry, connected-account preference,
cached loading and failed synchronization retention, sends and scoped drafts.
The user's unspecified live failure remains unconfirmed; no real messages sent.

### Main-bar placement correction

The main bar and workspace now have explicit grid cells. Mobile menu and scrim
bounds use the content row, keeping both top and bottom bar controls reachable
with the menu expanded. Top placement uses the top safe-area inset and a bottom
separator. The existing preference API, mounted workspace and draft state are
unchanged. Four desktop/mobile browser fixture checks cover edge geometry,
usable content height, popup bounds, saved placement after reload, expanded menu
bounds, collapsed/expanded bars and existing actions. Live validation pending.


### Main-bar preference save/load recovery

The React control previously changed placement only after PATCH success, unlike
Flutter's local-first `setGlobalHeaderPosition`. Top/bottom now applies immediately;
only the pending placement is stored under an authenticated-user-specific browser
key and overrides remote values until a confirmed retry. Other preferences retain
their existing save behavior. The notice distinguishes an applied local placement
from completed account synchronization; browser-storage failures fall back to the
current session. Only the placement control remains usable during a failed GET.

Preference PATCH now explicitly ignores successful response bodies, matching
Flutter's status-based contract, while preserving HTTP/authentication errors.
A failed shared preferences query no longer retries on each quick-settings mount,
preventing an error → remount → loading loop in the shell. Successful saves cancel
stale reads before updating the query cache. No live account settings were changed.

Main-bar recovery verification: build/typecheck, 8 API unit checks and 8 desktop/mobile
browser fixture checks passed. Checks cover movement before acknowledgement, failed
GET/PATCH, reload retention, successful empty responses, retry, both viewport edges,
collapsed/expanded bars and existing workspace controls. Missing English invoice
labels in the current workspace were completed to restore the full typecheck.
Live account synchronization and release remain pending.

## Main-bar arrow correction

Separated the first chevron from the logo's business-selector action. It now toggles
`globalHeaderPosition` through the same preference updater as Quick preferences,
with direction-specific English/Spanish labels and a save-in-progress disabled state.
Verified keyboard activation, both viewport edges, saved reload, existing preferences
failure recovery and business controls in 8 desktop/mobile browser checks against
the rebuilt Vite bundle. Full build/typecheck was blocked by the unrelated unused
`ColumnFilterStatus` import in `features/invoices/invoice-list.tsx:29`; Vite bundling
passed. No production deployment.

## Invoice line editor hierarchy — 2026-12-02

Audit references: React `document-contracts.ts`, `invoice-lines.tsx`,
`invoice-groups.ts`, action-help components and the document save/reload flow;
Flutter `models/invoice/invoice_line.dart` and
`invoices/editor/widgets/invoice_form_sheet/invoice_lines_editor.dart`;
backend `controllers/utils/blockValidation.js` (`computeTotalsFromBlocks`) and
`controllers/utils/invoiceAmounts.js` (rounding and document-discount VAT buckets).

Field mappings are deliberately independent: `conceptItems` holds work concepts,
`description` holds separate detail, `conceptTitle` is property/unit, and
`serviceDate` is the service date. The collapsed header uses the first nonempty
work concept, then existing description, then a localized empty-concept label.
Content, five financial controls and organization each use a labeled grid.
No merge or reinterpretation of stored property/concept/detail fields occurs.

The functional toolbar retains action-help tooltips and moves its full guide into
an information disclosure. Secondary item actions use a contextual menu:
edit, duplicate with fresh block identity, sibling movement, group transfer,
removal from group, include/exclude and confirmed deletion. Native drag ordering
works between siblings; accessible movement alternatives remain available.
Independent date/unit/custom groups retain inheritance confirmation, overrides,
ordering and ungrouping without data loss. Busy writes block line changes.

`invoice-draft-totals.ts` is a presentation-only port of the audited authoritative
block calculation and VAT-bucket normalization rules. It honors stored line
amounts until numeric edits, applies line and existing document discounts,
excludes nonbillable lines, and rounds VAT buckets with the backend rule rather
than summing rounded display totals. Invalid or unsupported values show no
estimate. Estimates never enter API payloads. Server subtotal/tax/total fields
are retained by the existing document parser; saved amounts are labeled server
confirmed, while unsaved values are labeled draft estimates. Both line editing
and review reuse the same summary component. All-excluded invoices fail local
validation consistently with the backend's billable-line requirement.

Payment controls remain a compact status and contextual link to current Hexora;
no unsupported payment editing is advertised. Legacy access remains available in
a compact disclosure. No backend changes, historical-document writes or PDF
changes were made. Issued-document editing retains its existing protected flow.

Validation: build/typecheck and 26 targeted unit checks passed, including amount
rounding, mixed VAT, discounts, saved overrides, wire mappings, group inheritance
and rejection of invoices with no included billable line. Six dedicated
desktop/mobile fixture checks passed for title/detail layout, totals, duplication,
exclusion, save/reload, group transfer, drag/keyboard ordering, Escape focus,
320px overflow and footer clearance. Twelve existing desktop/mobile document
checks passed for action help in EN/ES, grouping and AI proposals, reviewed saves,
billing denial and uncertain-write lockout. Light/dark and narrow screenshots
were inspected. Live accounting validation and deployment remain pending.

Sidebar header refinement: the shared React shell now uses a single 42 px toggle with menu identity on the left and collapse control on the right, or a centered expand icon in compact mode. Existing scoped Zustand state and tree destinations are unchanged. Motion is 220 ms with reduced-motion support. Initial production build and four desktop/mobile navigation-tree fixture tests passed. A subsequent build was blocked by a concurrent unrelated dashboard `groupId` type error; no live deployment validation claimed.

## Main bar default — 2026-12-02

React defaults the main bar and its quick-preferences selector to the top when no position is saved. Explicit server or pending local top/bottom preferences retain precedence. Flutter and preference API contracts are unchanged.

Utility bar refinement: shared top/bottom controls use 36 px heights, an integrated 28 px business avatar with icon fallback, a native full-area business selector and full-name tooltip, and compact weather status linking to the existing profile configuration. Logo and chevron share the existing business-selection callback; the independent placement action remains in the utility action group. Existing palette, permissions and APIs unchanged. Production build and all eight desktop/mobile bar-position/business-switching fixture checks passed; mobile screenshot inspected. Live validation pending.

Validation: build/typecheck and both existing desktop/mobile bar-position browser checks passed with fixtures, covering position changes, saved placement and keyboard controls.

## Shared Excel-style column filters — 2026-12-02

Operational tables now share header menus for ascending/descending sorting,
accent-insensitive text matching, multiple value selection (including blanks),
and inclusive date/number ranges. Coverage: invoices, clients, services,
providers, expenses, quotations, receipts, recurring invoices, notifications,
bank transactions and bank imports. Recurring-invoice headers remain available
above the card-style mobile rows. Document/template line previews and aggregate
reports intentionally retain their existing behavior: filtering those could hide
document content or misrepresent server aggregates. Card-only directories are
not converted merely to add table controls.

Criteria combine with existing search/filter controls, survive workspace tab
switches, and reset on user/business scope changes. Only criteria are retained,
not business rows. API-paginated clients, services, expenses, bank transactions
and accumulated notification pages explicitly identify loaded-page filtering;
these controls do not search unseen backend pages. Existing API queries,
permissions, document calculations and persistence remain unchanged.

Menus use native modal focus handling, Escape dismissal, focus restoration,
explicit Apply and per-column/global clear actions, localized English/Spanish
labels and existing theme tokens. Value menus show at most 200 matching options
at once with a search-refinement hint; selected values remain available across
page changes. Empty matches retain a way to clear filters.

Validation: production build/typecheck and 128 unit tests passed. Eight targeted
desktop/mobile browser fixture checks passed across the operational consumers,
including combined invoice values/date ranges, sorting, empty matches, clear,
tab retention, business isolation and recurrence mobile headers. Mobile filter
menu screenshot inspected. Broader document regression run passed 36/38 checks;
two existing invoice-editor checks failed on changed Remove line selectors.
Other older section-suite selectors also need updating for concurrent navigation
changes; a full-suite pass is not claimed. Live/deployment validation pending.
Pending bilingual announcement remains `../release-notes/react-web-preview.md`
(`react-web-preview`), in draft state.

Issued invoice header-filter verification: existing shared menus on Number,
Client, Date, Status and Total were verified in the Issued view. Added fixture
coverage for checkbox selection combined with date ranges, zero matches and
clearing criteria while retaining Issued status. Four desktop/mobile browser
checks and three filter unit tests pass; TypeScript and production build pass.
Browser validation used an isolated production bundle. No production validation
or deployment was performed. Existing release draft: `react-web-preview`.


## Home content migration (desktop and mobile)

Source comparison includes Flutter `dashboard_preview_screen.dart`,
`mobile_business_home.dart`, `mobile_home_sections.dart`, `business_home_data.dart`,
`group_dashboard_body_member.dart` and the pending-events view model. React uses
`features/dashboard/home.tsx`, `home-sections.tsx`, `home-data.ts` and semantic
workspace styles in `home.css`.

| Home content | React implementation / boundary |
| --- | --- |
| Greeting, business profile, plan and invoice/client counts | Existing scoped summaries retained, including the Flutter partial-payment counting rule. |
| Section navigation and guide | Responsive section jump links and tools guide. |
| Agenda and pending events | Week/date selection, selected-day and upcoming agenda, all unfinished group events filtered to member owner/recipients when required, calendar navigation. |
| Monthly finance | Current calendar month, exclusive next-month boundary, issued income and expenses in EUR, explicit independent failures. |
| Banking | Imported-batch yearly trends, income/expense split, volume and totals; existing AI entitlement and owner/admin/co-admin gates retained. |
| AI entry | Existing scoped editable assistant draft, optional bank snapshot; no automatic sending or data mutation. |
| Recent activity | Four recent business invoices and native invoice navigation. |
| Recent documents | Admin-only metadata, initially three with expandable full list; existing vault management is a separate workflow. |
| News | Localized announcements with pagination and expanded content. |
| Member home | Business identity/role, scoped agenda, tools, weather and business hours; financial and private-document queries retain separate permissions. |
| Shortcuts | Native existing modules and expense/client-service creation; profile/fiscal editing retains its labelled Flutter destination. |

Read endpoints: `/agenda/work`, `/events/group/:groupId`, `/invoices/group/:groupId`,
`/invoices/summary`, `/expenses/summary-totals`, `/statements`,
`/statements/:batch/summary`, group private documents, `/announcements`,
`/groups/:groupId` and `/weather/:location`. Queries are scoped and permission gated;
bank summaries use bounded concurrency and timeouts. Decimal arithmetic aggregates
amounts. Missing totals are errors rather than fabricated zeroes. Business switches
remount Home, cancel stale reads and clear selected banking context. Calendar writes
invalidate the Home unfinished-event query. The private-document backend requires
admin access even when a supervisor has financial read permissions.

Verification: production build/typecheck and all 132 unit tests passed. Ten
Home/dashboard browser fixture checks and six focused calendar regression checks
passed across desktop/mobile. Coverage includes Spanish/dark narrow screens,
member/supervisor gates, business isolation, failures, context handoff and working
hours/task mutations. Desktop/mobile screenshots inspected. A wider calendar run
was stopped after stale navigation selectors failed during setup; its fixture now
uses the actual sidebar, and only the six focused passing checks are claimed here.
No live-account writes or deployment occurred. Live parity validation remains
pending. This inventory covers Home content, not migration of every linked editor.
Pending bilingual announcement: `../release-notes/react-web-preview.md` in the
parent repository, announcement_key `react-web-preview`, status `draft`.

## Integrated PDF viewer audit (2026-12-02)

Before: native `<object>` previews in document details, sending attachments and expense uploads; invoice AI exposed a blob link. Email preview iframes render sandboxed HTML and are unrelated. After: all these PDF previews share lazy-loaded `HexoraPdfViewer` / PDF.js, including receipts and quotations through `DocumentDetail`; document-style quotations preserve their `template-pdf` route. Template creation/editing still belongs to the existing Flutter handoff where not migrated; no new generation workflow is implied.

File/access boundary: `ApiClient` permits relative `/api` requests, adds the current bearer token, refreshes expired sessions, checks session epochs and cancellation, and validates PDF content type. Document consumers additionally validate `%PDF-`; document-detail parsing checks business/document identity. Requests stay same-origin through the configured API proxy; PDF.js receives only local blob URLs and self-hosted worker/font/CMap/WASM assets. No external PDF service, public private-file URL, credential forwarding or CORS relaxation introduced. Backend source and live deployment CORS configuration were not present in this workspace; production endpoint authorization/CORS is not independently certified by this change.

The original issued `/pdf`, draft `/pdf/preview` and quotation `template-pdf` selection is preserved. Viewer rendering does not modify documents, numbering, templates, financial values or source pagination. Download uses the same blob; printing uses a temporary hidden native frame solely for original-file printing, not a native preview. Browser print-dialog behavior and actual Classic/Modern/Compact historical files still need manual/live verification.

Rendering is bounded to nearby pages with IntersectionObserver, DPR/pixel caps and cancelled obsolete canvas/text tasks. PDF loading tasks/workers are destroyed on unmount. Preview queries retain scoped files for five minutes and do not refetch merely when preview tabs reopen. Expanded mode moves the same DOM into the browser top layer rather than creating a second viewer; numeric zoom/page state survives returning. Narrow containers move secondary actions to overflow and suppress thumbnails. Password-protected or corrupt documents display an error and retain the original download option.

Verification: production build passed; 14 API/quotation-route/expense-upload unit checks and 10 desktop/mobile PDF fixture checks passed. Browser checks cover rendering, default fit without horizontal overflow, page navigation, retained zoom/page through expansion, optional thumbnails, byte-identical download, cached tab return, corrupt-file errors and foreign-business rejection. Mobile expanded screenshot reviewed. PDF.js integration follows its official local-worker/canvas examples: https://mozilla.github.io/pdf.js/examples/.

### Recurrence wizard and modal selection

Compared Flutter `recurring_create_wizard.dart`, its client step and continue/back
validation with the existing React recurrence editor. React now separates Client,
Name, Template, Schedule and Preview with a shared step header, selected-client
context, truthful draft state, searchable client rows and an inactive toggle.
The existing template fields and schedule API contract remain unchanged; this
layout migration does not establish parity for additional Flutter template-block
capabilities. Client counts come from all validated pages; inactive clients cannot
be selected for creation. Existing series retain their client and start date.
Wizard step is scoped with the retained draft but does not itself mark data dirty.
Selection opens a native modal dialog, with Escape/focus restoration and busy
protection. Generated-document details remain within the modal interaction scope.
No backend or production changes. Live authorized parity validation pending.
Validation: TypeScript and production build pass; seven recurrence contract tests
and 18 desktop/mobile browser fixture checks pass against an isolated production
bundle. Screenshots reviewed for client selection and modal details; fixture checks
also cover Spanish/dark mode, step retention, preview invalidation, uncertain writes,
edit conflicts, permissions, cancellation, generation and keyboard dismissal.


## Invoice register: linking and reference layout

The invoice list now retains the existing group-list endpoint's `isLinked`,
`linked`, `linkedEntriesCount` and `deliveryStatus` fields. Explicit link flags
take precedence over count fallback, matching Flutter `Invoice.isLinkedResolved`.
Absent flags/count produce Unknown rather than guessing from payment. The existing
bank mutations invalidate the business query scope, including the invoice list.

The reference layout is represented by date/month groups, invoice/client columns,
issue/sending/payment badges, a separate filterable bank-link column, base/VAT/total
and a row action opening the existing details/actions panel. Month headings are
suppressed when sorting non-date columns so arbitrary sort order stays meaningful.
Amounts remain server values; no recalculation or financial write was introduced.
Narrow screens scroll the table within the page; semantic colours support dark
mode. Existing guarded editing/sending/linking destinations remain unchanged.

Validation: build/typecheck and 136 unit tests passed; eight invoice-specific
desktop/mobile fixture checks passed. Includes EN/light and ES/dark, independent
link/payment, absent server fields, refresh, month groups and header filters. Two
broader cross-module filter checks failed because their fixture produced no table
rows; no full cross-module pass or live parity is claimed. Pending bilingual draft:
parent `release-notes/react-web-preview.md`, announcement_key `react-web-preview`.

## Invoice AI creation chat presentation — 2026-12-02

The existing invoice-scoped AI workflow now mirrors Flutter's focused empty state:
AI identity, three localized prompt suggestions and a compact image/PDF composer
on the workspace canvas. Suggestions populate/focus the input without sending or
overwriting existing text. The empty conversation uses the available width; a
proposal introduces the existing desktop split, stacking on narrow screens.
Attachment removal and repeat selection work, help explains keyboard controls and
the 10 MB limit, and PDF preparation has its own status instead of claiming AI is
generating a new proposal. Existing draft-scoped history, Enter/Shift+Enter/IME
behavior, abort cleanup, retry recovery, stale-proposal protection and explicit
apply confirmation remain in the owning invoice component. No new global chat,
automatic invoice save, dictation or issued-invoice path is introduced.

Reused the existing invoice AI request/validation contracts, semantic surfaces,
Lucide AI identity and integrated PDF viewer. API payloads, accounting calculations
and permissions are unchanged. A new invoice still requires explicit confirmed
draft creation before calling its invoice-ID endpoint. Applying remains an unsaved
editor change, not a persisted invoice.

Validation: production build/typecheck and 142 unit tests passed; six targeted
desktop/mobile browser fixture checks passed for welcome prompts, keyboard input,
attachments, failed-request retention, manual/AI switching, grouped proposal
round-trip, preview endpoint wiring, confirmation and stale proposal rejection.
Desktop/mobile welcome screenshots inspected. The preview fixture checks blob
wiring, not PDF fidelity; live AI responses and deployment remain unverified.
Pending bilingual notes: `../release-notes/react-web-preview.md`
(`react-web-preview`, draft).

### Flutter client-create form migration

Source reference: Flutter `add_client_sheet.dart`, `add_client_controller.dart`,
`client_contact_form.dart`, document-type/billing/location/identity widgets and
`services/clients/client_api.dart`. React now has General, Location, Classification
and Billing tabs on the existing create-client/service route. The service form is
preserved. Payloads retain `documentTypes`, `isActive`, contact, canonical customer/
property/relationship classifications, billing and optional PDF prefix/alias.
Fiscal completeness remains an issue-time requirement; creation requires a name,
valid supplied emails and at least one supported document workflow.

Photo uploads use authenticated multipart POST `/clients/:id/image` with JPG/PNG/
WebP and a 5 MB bound. The confirmed new ID is retained before secondary upload,
so explicit retries cannot issue another client POST. Draft/File state remains
user/business-scoped memory; object URLs are cleaned up. Location matches Flutter's
create restriction: only after saving, manual coordinates/radius/enable state are
PATCHed to `/clients/:id/service-location`. Browser geolocation, reverse geocoding,
postal autofill, classification-option administration and existing-client editing
are not established by this increment. A saved creation is shown as read-only;
users can explicitly start another client. No production writes or deployment.

Validation: TypeScript/production build and seven focused contract tests pass.
Ten desktop/mobile fixture checks cover tab and draft retention, payloads, location,
photo retry, validation/uncertain-create locks, permissions, keyboard tab navigation
and Spanish dark mode. Desktop General layout was visually reviewed against the
provided reference. Live authorized API validation remains pending.
Two additional desktop/mobile service-creation regression checks pass, preserving
failed drafts and uncertain-write locks. The legacy fixture now uses automatic
navigation display so the mobile menu does not cover form controls.


## Workers → View hours flow — 2026-12-02

Audited Flutter `models/time_tracking/time_entry.dart`, the time-tracking API
client, WorkerTimeTrackingController and WorkerTimeTrackingScreen; inspected the
existing backend time-tracking routes, worker permission middleware, entry model,
CRUD service, totals and Excel preview/confirm contracts. No Flutter or backend
code changed. This supersedes the earlier hours-only read/handoff boundary above.

The earlier React parser required numeric durations, ended timestamps, group IDs
and a totals worker echo; Flutter supports older start/end names, absent computed
durations and open entries. It also tolerates numeric-string totals. React now
accepts these supported records, validates explicit worker/business echoes, and
keeps entry and totals queries independent. Missing duration is a display fallback
from elapsed minutes minus breaks; supplied durations and server payroll totals
remain authoritative. Open entries show Running, never a manufactured zero total.
Monthly requests match Flutter device-local boundaries with exclusive next month.
Production responses were not inspected, so live root-cause confirmation remains
pending; contract regressions reproduce the previously rejected supported shapes.

The hours panel now expands workspace width and supports daily grouping, optional
empty days, refresh, scoped monthly advances, confirmed POST/PUT/DELETE entries,
Excel download, payroll PDF and monthly-calendar PDF via HexoraPdfViewer, and Excel
template → upload → server preview/issues → explicit confirm. Imports retain the
server default fail-on-existing strategy; no existing rows are replaced. Editing
sends timestamps, breaks and notes only, preserving historical pay snapshots and
server rounding. Locked entry edits stay disabled. No client payroll recomputation.

Scoped workerDrafts retain forms/import review across workspace tabs and participate
in existing dirty/busy/uncertain business/session guards. Ambiguous save/import
results retain input and block repeat submissions. Query keys include user,
business, worker and month. Aborted reads and response-scope validation prevent
cross-business rendering. Read-only workers cannot write; worker-account manage
permissions permit entries/advances but not reports/imports, matching backend
middleware. Reports/imports are shown only for ordinary owner/admin/co-admin users.
Blob URLs are local, authorized and revoked; PDF downloads retain original bytes.

This migrates the monthly View hours workflow, not worker account administration,
Telegram-wide imports, geofenced visits or business-wide analytics. Those are
separate existing destinations. Live payroll correctness, historical PDF fidelity
and Excel interoperability still require authorized production-like acceptance.

Validation: build/typecheck, 10 worker unit checks and 20 desktop/mobile browser checks passed with fixtures. Coverage includes legacy/open entries, local-month boundaries, separate totals errors, entry CRUD, scoped advance payloads, permissions, retained/uncertain drafts, Excel preview/confirmation/download and both PDF previews/downloads. Desktop/mobile screenshots inspected; existing worker layout, profile CRUD and read-only regressions passed. The older business-switch browser case was excluded because it targets a removed business selector; this task did not change those existing guards. Live data validation remains pending.

### Business selector refinement — 2026-12-02

The shared top/bottom workspace bar separates the localized business label from the ellipsized name, frames optional logos consistently, and uses 44px identity targets. The Hexora chooser button no longer suggests an inline dropdown. Native business selection, scoped switching callbacks, focus treatment and existing draft guards remain intact. Typecheck and isolated production build pass; eight existing desktop/mobile browser cases pass after updating prior size expectations, covering switching, placement, preference failures and keyboard focus. Mobile dark appearance inspected. Fixture validation only; no deployment. This minor presentation update does not add a separate announcement draft.

## Invoice toolbar refinement — 2026-12-02

Removed the repeated business name and visible invoice page heading; retained an accessible heading. One compact functional surface groups status/create/refresh above search/payment/date filters. Clear is a labelled tooltip icon, disabled when the toolbar has no active filters. Mobile controls wrap without horizontal page overflow. Existing filter state, document permissions, endpoints and table behavior are unchanged. No announcement draft added for this minor styling refinement.

Validation: build/typecheck and both existing desktop/mobile invoice-detail browser regressions passed, including selection, PDF preview/download and keyboard dismissal. Updated an ambiguous pre-existing invoice-number selector to use its exact accessible name.


## Invoices by client: native workspace

`/invoiceClients` now mounts `features/invoices/client-invoices.tsx` through the
existing lazy shell and navigation registry, replacing the Flutter landing page.
Source audit: Flutter `group_invoices_clients_view.dart`, `client_detail_panel.dart`,
client receipts/contracts/stats tabs, `ClientContractsApi`, and existing backend
client/receipt/quotation endpoints and contract permissions.

- Client list: paginated server search, active toggle, entity/property filters and
  `missingCurrentMonthInvoice=true`. Selected client is fetched and checked against
  both client and business IDs; similar names never combine documents.
- Invoice/receipt/quotation tabs: existing group reads, strict business checks and
  exact client ID filtering, local 50-row pagination (these document endpoints
  return full arrays), status/date/header filters and existing DocumentDetail
  previews/actions. Existing bank linking state is visible for invoices.
- New invoice/receipt: existing native editor receives the selected client and
  retains busy/dirty/uncertain-draft guards. Classification opens the existing
  native organize-client workflow with that client selected.
- Statistics: validated client-specific last-12-month server totals, explicitly
  identified as issued amounts rather than collected payments.
- Contracts: scope-validated list, upload, metadata edit, confirmed delete, guarded
  save and recoverable per-client draft/file state. Writes require billing access
  plus owner/admin/co-admin group-management role; backend group:update remains
  authoritative. Rapid duplicate writes are blocked. Uncertain saves require
  refreshing and checking the list before an explicit retry.
- Contract PDF: authenticated file-reference read, credential-free HTTPS storage
  fetch and local blob in HexoraPdfViewer; abort on unmount and revoke URLs.
  Existing shared viewer supplies original-file download.
- Responsive canvas layout, semantic surfaces, EN/ES and dark mode. Selection and
  tabs use the existing scoped store; business change clears private draft state
  through the existing shell confirmation rules.

Final production build/typecheck passed. All 145 unit tests passed at the unit
checkpoint; 18 desktop/mobile fixture checks passed for this screen, including
client/business isolation, server filters, prefill, contract confirms/errors, PDF
rendering/no credential forwarding, permissions and Spanish dark mode. Screenshots
reviewed. A transient concurrent invoice-AI type error during validation was resolved
before the final successful build. No live changes or deployment.

Remaining adjacent Flutter workflows: full client/fiscal-profile editing and bulk
ZIP export are not implemented by this screen increment. Individual document
editing, sending and PDF download continue through the existing native detail/editor
workflows with their previously documented boundaries. This is source/fixture
evidence, not a claim of full live Flutter parity. Pending release draft:
parent `release-notes/react-web-preview.md`, announcement_key `react-web-preview`.

## Native Notes actions — 2026-12-02

Supersedes the earlier read-only Notes migration boundary. Rechecked Flutter
`QuickNotesApi` and `quick_notes_board_screen.dart`: React now creates notes,
edits title/details/status, deletes with a reason, and updates advisory column
limits using the same POST/PATCH/DELETE endpoints. Completion/reopening require
an audit reason. Selecting a card retains its details and exposes native edit and
delete dialogs; supplied change reasons are available in history. Limits warn
without preventing notes. Existing client, assignee and due-date relations are
shown but never overwritten by the core editor, matching the inspected Flutter
create/edit form. Status changes use the keyboard-accessible editor; drag/drop
and socket updates are not implemented.

Draft values live in the existing user/business-scoped memory draft store;
close, unload and business-switch guards include Notes. Native dialogs trap focus,
support Escape/discard confirmation and return focus. Submissions are locked
while pending, mutation responses validate note and business identities, and
ambiguous failures keep the draft and block resubmission. Mutations do not
retry automatically. Existing member access follows successful business/board
queries; backend authorization remains authoritative. No new role grants.

Validation: typecheck and isolated production build passed, six contract tests
passed, and ten desktop/mobile browser fixtures covered CRUD, status reasons,
limits, failure retention, duplicate prevention, focus restoration, existing
filters/pagination, isolation, backend denial and Spanish dark board appearance.
Mobile editor inspected visually. No live API writes or deployment; live mutation
and full audit-history parity remain pending. Pending bilingual release copy:
`../release-notes/react-web-preview.md` (`react-web-preview`, draft).


## Recurring invoices: direct edit and removal flows

The invoice recurrence list now exposes native Edit/Remove row actions, including
mobile cards. Row editing fetches and scope-validates the current series detail,
checks its editable state and opens the existing wizard. Read failures leave the
list available. Existing reviewed-preview, immutable-field, revision preflight,
draft and duplicate-write protections are retained. The detail action uses the
same fresh-read flow.

Removal is the existing Flutter cancellation behavior, not permanent deletion:
`POST /recurring-invoices/:id/cancel` stops scheduling and preserves generated
invoices/history. The inspected router has no DELETE endpoint. Confirmation names
the series and explains preservation; success validates the acknowledgement,
refreshes scoped reads and resets pagination. Canceled records remain accessible
through the status filter. Uncertain failures retain the series and block blind
retries; stale revisions abort before mutation. Read-only users have no write
actions. No receipt recurrence behavior or backend contract changed.

Validation: build/typecheck and 147 combined-tree unit tests passed; 24 existing/new
recurrence browser checks plus two fresh-read/stale-removal checks passed across
desktop/mobile. Mobile action screenshot reviewed. Fixture coverage only; no live
mutation or deployment. Pending bilingual notes remain under parent
`release-notes/react-web-preview.md`, announcement_key `react-web-preview`.

## Invoice AI nullable excerpt fix — 2026-12-02

Inspected the backend audit snapshot's invoiceLineController normalizeOpenAiDraftLines:
`sourceText` is explicitly null when no excerpt is supplied. React previously
allowed only a string or missing property, rejecting otherwise valid responses
with the generic invoiceAiFailed message. The schema now accepts null for this
optional metadata; amount/tax, scope, identity and document validations are unchanged.
A regression reproduces garden/pool maintenance at EUR 300 plus 21% VAT using the
normalized backend response. Browser fixtures now include nullable backend fields
for unsaved and saved chats, preserving explicit apply/save and failure recovery.

Validation: 7 focused unit tests, 4 desktop/mobile browser cases and isolated Vite
production build passed. Full typecheck remains blocked by an unrelated TS2339
`isDefault` error in `features/presupuestos/proposal-workspace.tsx:97`. No live AI
request or deployment. Pending bilingual draft remains
`../release-notes/react-web-preview.md` (`react-web-preview`).
## Invoice attachments in email composition — 2026-12-02

Compared Flutter's mail composer with React's existing mail and invoice-sending
flows. React already owns SMTP/account setup, compose/reply/forward, CC/BCC,
uploads, templates, signatures and uncertainty locks. This increment migrates
customer email selection and issued-invoice attachment selection into new-message
composition. It does not claim complete Flutter composer parity: receipt/quotation
pickers, inline invoice creation, rich-text editing and automatic template-variable
resolution remain outside this increment. Existing reply/forward behavior is
unchanged.

Customer addresses use billing/contact email with top-level email fallback.
Replacing To recipients requires confirmation. The scoped picker filters issued
invoices by customer/search, excludes processing invoices, limits selection to 25,
and reuses SendingAttachment/HexoraPdfViewer for requested PDF previews. Only IDs
are retained in draft state. Confirmation identifies recipients and invoice/client
names. Before POST /mail/send, selected invoices are fetched again and checked for
business, issued status, processing state and changes to client, number, date,
currency, amount and revision timestamp. PDFs use the existing server attachment
contract; invoice links are disabled. Scope changes prevent subsequent sends.
No historical document, PDF generator or financial calculations changed.

Validation: initial production build/typecheck passed; subsequent full typecheck
was blocked by a concurrent unrelated `isDefault` TS2339 in
`features/presupuestos/proposal-workspace.tsx`. Isolated production bundle passed.
All 22 desktop/mobile mail fixture tests passed, including customer selection,
attachment payload, cancellation, stale-document blocking, business rejection,
draft retention and existing send/reply/forward/upload/template/account paths.
148 unit tests passed. No live emails were sent and delivery remains unverified.
Pending bilingual notes: `../release-notes/react-web-preview.md`
(`react-web-preview`, draft).

## Presupuestos document/template migration — 2026-12-02

Audited Flutter `presupuestos_module_screen.dart`, the module README, document
list/actions, template editor and `presupuestos_api.dart`, alongside React's existing
list, structured editor and conversion workflow. Backend sources checked: accounting
presupuesto routes; template, image-library, issue, conversion and PDF controllers.
No backend or Flutter behavior changed by this migration.

React now has central-tree destinations for document proposal creation/editing,
template management and business image assets. Existing structured quotations remain
available. Document details route document-kind edits to the correct editor.
Template fields, section order/enabled/body/list/table values, header, page layout,
watermark and owned images round-trip through the existing APIs. Automatic fields
and computed columns are read-only; advanced object configuration is preserved and
shown read-only rather than silently discarded. Advanced formula/object authoring
has not reached Flutter parity. Existing Flutter access remains available in the
workspace for those tools.

Template AI is contextual, reviewable and explicitly applied to a local draft;
saving is separate. Draft creation/edit, issued-change reasons, issue, template
create/update/delete, image upload/delete/select, PDF draft preview and all-PDF ZIP
export use existing endpoints. Details expose confirmed draft deletion, full invoice,
receipt, advance and final conversion; server calculation and duplicate guards remain
unchanged. Generated document IDs are validated before opening their editor.

Permissions and all query/draft state stay user/business scoped. Closing tabs,
leaving the business and unloading protect drafts. Unknown write results disable
retries and preserve content. Selected historical PDFs keep the existing shared
viewer and issued PDF endpoint; draft previews do not replace archived documents.

Validation: build/typecheck; 18 proposal/document contract regression tests; 12 desktop/mobile browser fixtures for
create/save/issue, template AI review/apply/save, read-only permissions, uncertain
writes, image upload/delete and advance conversion. Fixture tests are not live parity:
real historical/template PDF fidelity, image storage ownership, AI service output,
receipt/final/full conversion outcomes, ZIP delivery, default-template deletion and
business-switch race behavior still need authorized live verification. Pending
release notes: `../release-notes/react-web-preview.md` (`react-web-preview`, draft).
## Manual/selective email composer layout — 2026-12-02

The screenshot-driven mail composer migration now has a full-width Manual mode
and a desktop split Selective mode. The selection panel walks through Customer,
Documents and Review, reusing the existing invoice picker contracts and preview.
It supports customer name/email search, hiding inactive clients, missing-email
guidance, selected-row indication and backward navigation. Selected customer,
wizard step, mode and invoice IDs are stored with the scoped draft; switching modes
does not clear recipients, message or attachments. Narrow screens stack the panel
above the editor. CC/BCC fields expand on request and the duplicate mailbox heading
and toolbar are hidden while composing; Close returns to the mailbox.

Existing plain-text and HTML editing, templates, signatures, upload and send
confirmation/uncertainty protections remain. The screenshot's rich-text formatting
toolbar is not implemented in this increment; no decorative formatting actions
are shown. Manual mode still exposes the count and review action for retained
invoice attachments, and an empty recipient disables sending in both modes.

Validation: production build/typecheck, 152 unit tests and 24 desktop/mobile mail
fixture checks passed, including mode/tab retention, all wizard steps, customer
search/inactive filtering, missing email, cancelled and stale sends, reply/forward,
uploads, account settings and Spanish dark layouts. Desktop composer screenshot
inspected. No real emails sent; live delivery and complete Flutter rich-text parity
remain unverified. Pending bilingual notes: `../release-notes/react-web-preview.md`
(`react-web-preview`, draft).

## Global compact operational tables — 2026-12-02

Added shared `DataTable` presentation and centralized density tokens: 44px standard
and 40px optional compact desktop rows, 30px month headers, centered cells,
compact chips, subtle separators and narrow action columns. Table heights remain
minimums so genuine multiline content can grow. Shared numeric metadata aligns
financial headers/cells with tabular numerals and emphasizes totals. Applied to
invoice/receipt/quotation/expense/bank/client operational tables, client invoice
records, services/providers and recurrence listings. Workers and Partners use
shared record-list spacing without replacing their list/grid layouts. Generated
PDFs and editable document-content tables remain outside the density contract.

Invoices now have one three-dot trigger: permitted draft/issued editing first,
then the existing details/actions entry. The existing editor callback retains
billing permission, busy/draft protections and issued-document validation.
No backend, statuses, calculations or permissions changed. Bank linking remains
available inside its existing action dialog. Workers/Partners use the shared
keyboard menu and retain hours, editing and advanced handoff actions. The shared
menu supports arrow/Home/End navigation, Escape focus restoration, outside-click
dismissal and viewport-aware positioning. Mobile trigger targets remain 44px.
Existing destructive workflows and confirmations remain in their owning features;
no destructive invoice action was invented. AGENTS.md records these rules.

Validation: typecheck and isolated production build passed. 36 desktop/mobile
browser fixtures pass across invoices, receipts, quotations, expenses, bank,
clients and Workers/Partners, including measured 44/40px invoice rows and 30px
month headings, menu execution, permission/void exclusions, keyboard behavior,
filters, business isolation and existing bank actions. Spanish dark desktop and
mobile invoice menus were captured; desktop inspected visually. Older fixtures
were updated for the current responsive navigation/preferences/PDF controls.
No live mutation or deployment. Bilingual pending release draft:
`../release-notes/react-web-preview.md` (`react-web-preview`, draft).


## Global compact table audit — 2026-12-02

`DataTable` and `components/data-table.css` own minimum row heights (44px/40px),
36px headers, 22px status chips, 40px pagination, 48px action columns and 5px/4px
vertical padding. Natural table sizing permits multiline growth; no fixed row
clipping or stretched grid tracks. Header buttons and contextual triggers have
bounded desktop dimensions, while touch targets remain at least 44px on mobile.
The shared `data-layout="cards"` narrow layout preserves recurrence fields/actions.
Feature CSS keeps column widths, toolbar layout and semantic status meaning only;
recurrence padding/surface overrides and redundant bank header padding were removed.

| Surface audited | Shared presentation and actions |
| --- | --- |
| Issued invoices | DataTable, month groups, numeric columns, existing RowActions |
| Recurring invoices | DataTable, shared mobile layout; Edit/Remove in RowActions; original cancellation confirmation and guards |
| Receipts | DataTable; original document selection; no invented row actions |
| Recurring receipts | DataTable replaces loose articles; existing Pause/Resume and Cancel in RowActions; explicit disabled guards preserved outside fieldset via portal |
| Quotations / Expenses | DataTable; numeric totals and existing detail selection |
| Bank / imports | DataTable; compact monetary presentation, link chips; existing single three-dot action-dialog workflow retained |
| Clients / providers / services | DataTable; existing filters, selection and details |
| Workers / partners | Shared record-list row surfaces/density; View hours joins existing Edit/Advanced contextual menu; grid mode remains independent |
| Client invoices / statistics / notifications | DataTable; existing content and filtering preserved |

AI analytical result tables and quotation document-line editors remain intentional
exceptions: these are report/document content, not operational record lists. PDFs
and financial calculations are untouched. Menus use functional surfaces and a
semantic destructive alias of the existing negative-status color in both themes.
`AGENTS.md` mandates shared dimensions, semantic numeric cells and contextual actions
for future modules. No endpoint, recurrence schedule or permission changes.

Validation: build/typecheck and 152 unit tests passed. Across the targeted suites,
90 desktop/mobile fixture cases passed (including reruns after updating the bank
fixture for current navigation). Cross-module measurements verify 44px standard
rows, 40px compact rows and 36px headers for clients, services, providers, expenses,
receipts, quotations and bank; invoice/recurrence checks additionally cover chips,
multiline growth, pagination and keyboard/touch menu behavior. Recurring receipt
pause/cancellation, recurrence editing/removal, permissions and filter preservation
are fixture-tested. Bank desktop screenshot inspected. No live mutations or
deployment; live parity remains unverified. Pending bilingual draft:
`../release-notes/react-web-preview.md`, announcement_key `react-web-preview`.
## Existing recurrence rule editor — 2026-12-02

Existing recurrences now start on Rule instead of the five-step creation wizard.
The editor uses the workspace canvas, compact white scheduling and change-summary
surfaces, Rule/Template/Generated/Activity navigation, a separate review tab and
save footer. Template includes the existing name, notes, currency and line controls.
History uses the existing scoped queries and paginated read-only results; changing
tabs retains the form. Same-date/fixed-day/offset buttons preserve the wire values.
Date exclusions can be added, deduplicated and removed without comma entry.
Compared Flutter's recurring_detail_rule_tab.dart and the supplied screenshot;
existing IANA timezone, ending, clamp-policy and invoice-time fields are retained.

The save path still requires a current server preview, explicit confirmation,
conflict/permission checks and uncertainty lockout. Historical invoices are not
modified. Lifecycle actions (pause/resume, cancel and generate) remain in the
existing detail controls rather than being duplicated inside the unsaved editor.
No scheduling API or financial calculation changes. The creation wizard retains
its original steps; only the date-exclusion control is shared with the new editor.

Validation: initial production build/typecheck passed, followed by 152 passing
unit tests and 30 desktop/mobile recurrence browser checks. Both focused editor
checks passed again after correcting sticky-header contrast. Desktop screenshot
inspected. Final full typecheck and isolated production bundles pass; a temporary
concurrent bank icon import error no longer blocks verification. No live scheduler
execution or production writes. Pending bilingual
notes: `../release-notes/react-web-preview.md` (`react-web-preview`, draft).

## Document drawer content bounds — 2026-12-02

Document details now anchor to the positioned workspace body below the tab strip, with a local stacking context. Desktop uses an 8px inset and mobile fills the content region; both follow the existing top/bottom main-bar grid without viewport-offset constants. Embedded bank details retain their static layout. No document APIs or permissions changed. Typecheck and production bundle passed; all 10 mocked desktop/mobile document-detail tests passed, including invoice/receipt/quotation panel bounds for both main-bar placements, PDF navigation, Escape, foreign-document rejection and corrupt-PDF recovery. The receipt selector was updated for its current accessible client label. Build validation also replaced an unavailable bank ListPen icon import with the supported ListTodo alias. Live deployment validation remains pending.

## Invoice edit workspace migration — 2026-12-02

Audited the existing React document editor/line components and Flutter invoice edit
controller/payment editor. Issued React invoices formerly bypassed the wizard, while
payment and JSON editing handed off to Flutter. Both draft and issued invoice edits
now use Client → Dates → Lines → Preview, with correct edit heading, compact lines,
Manual/AI/JSON modes and separate confirmed payment controls. Existing line metadata,
calculations, grouping, client snapshot restrictions, reason requirement, preflight
revision check and issued PATCH endpoint remain intact. Saving an existing invoice
retains its step; a clean saved invoice can continue to preview without another reason.

JSON applies only validated invoice blocks to the local draft; it cannot change the
invoice identity, business, client or server totals. Pending JSON blocks saving until
applied or reset. Payment editing requires group-update roles and a saved clean invoice;
it uses PATCH /invoices/:id/payment with its own scoped draft and confirmation. Unknown
results block repeated writes and offer an explicit server reload. Payment responses
cannot replace another invoice's source after navigation. The shared PDF viewer reads
saved PDFs on demand using scope/id/revision keys; unsaved edits cannot masquerade as
a regenerated PDF. No backend or Flutter changes.

Validation: build/typecheck, 13 invoice contract tests and 16 desktop/mobile
fixture checks passed. Fixtures cover issued save/reason/metadata, JSON validation/apply, payment endpoint,
revision conflicts and uncertain payment recovery, plus existing invoice-line UX
regressions. Source and fixture validation do not establish live payment reconciliation,
atomic conflict safety (the API has no If-Match contract), or historical PDF fidelity.
Release draft: ../release-notes/react-web-preview.md, announcement_key react-web-preview.

## Receipt register alignment — 2026-12-02

ReceiptList reuses DataTable, RowActions, ColumnFilterHeader and the shared document-register presentation now also consumed by invoices. It retains receipt number/date/client/status/server total, status/search filters and pagination, adds chronological month groups and compact status tabs, and opens DocumentDetail by row selection or menu. Edit receipt remains guarded by canWriteDocuments and draft/issued status and uses the existing editor’s save/reason/draft protections. No invoice-only financial fields or actions were invented. Build/typecheck and 24 desktop/mobile fixture tests passed, including detail previews and navigation, edit permission denial, void receipts and invoice register regressions. Live validation and deployment pending.


## Presupuestos variable workspace and section functions — 2026-12-02

Compared Flutter module destinations, document actions, variable workspace and
PresupuestosApi with React. List, document and itemized editors, templates with AI
review/apply, image assets, previews, issue and conversions already have native
implementations. Added `proposalVariables` to the same central navigation registry,
localized destination names, scoped drafts, close/business-switch guards and route
access checks. It lists document-kind quotations and uses the existing GET/PATCH
`/:id/template-variables` endpoints. Returned document identity is validated;
ownership/status are rechecked through the existing document GET before PATCH.

Native variable functions: document selection, search, unresolved/custom/automatic
filters, current/resolved values, occurrence information, editable overrides,
null-based automatic reset, 2000-character/100-variable limits, required issued-edit
reason and confirmation. Automatic and date variables cannot be overwritten.
Read-only users can inspect values; void documents cannot be edited. Drafts survive
tab switches; API failure keeps edits and unknown write outcomes block duplicates.
Quotation row menus use the shared contextual component and dispatch document-kind
records to ProposalWorkspace and itemized records to the quotation editor. Existing
permission, issue, PDF, financial and conversion rules are unchanged.

Validation: production build/typecheck and 161 unit tests passed. 24 desktop/mobile
proposal fixtures passed across the existing six workflows and six added cases:
creation/issue, template AI, permissions, failed saves, image uploads/deletion,
advance conversion, variable review/save/reset, foreign-response rejection,
contextual editing and uncertain variable writes, plus full invoice/receipt/final
conversion confirmation and duplicate guards. No live business writes or deployment.
Advanced formula/object authoring and live historical-PDF fidelity retain the
previous documented parity boundaries. Pending bilingual notes remain in
`../release-notes/react-web-preview.md` with `announcement_key: react-web-preview`.


### Applied invoice AI proposal editing — 2026-12-02

Applied proposals expose localized Edit lines / Editar líneas, which opens Manual
with the existing draft fields expanded. Returning to AI and reopening editing
preserves the conversation and edited values without reapplying the original
proposal. Confirmation before applying and explicit Save remain separate.
Validation: build/typecheck, 18 contract unit tests and 6 desktop/mobile browser
fixture tests passed, including edits surviving mode changes and the saved request
containing the reviewed description and price. Live validation and release pending.


### Invoice final-step PDF tab — 2026-12-02

Final review has keyboard-accessible Summary/PDF tabs. Selecting PDF mounts the
shared authenticated saved preview and loads it automatically for a clean saved
invoice. Unsaved drafts remain blocked with save guidance; tab changes never
persist or issue documents. Draft and issued PDF routes remain unchanged.
Build/typecheck and desktop/mobile fixture tests passed for keyboard switching,
no writes on selection, explicit save, rendered PDF canvas and returning to summary.
The existing API requires an invoice ID; preview before first save remains unsupported.
Live API and historical PDF fidelity validation remain pending.


## Servicios add/edit and list UX — 2026-12-02

Migrated Flutter `services_clients/sheets/add_service_sheet.dart`: name, optional
whole-minute duration (including zero), work environment, weather-sensitive flag,
preset/custom color and active status. React reuses the service POST/PATCH APIs,
shared compact DataTable/RowActions, semantic surfaces and scoped incomeDrafts.
Adds primary/empty-state creation, row and detail editing, color markers, clear
status styling, successful-save feedback and a filtered view of the saved service.
No duration is invented when the field is empty. Legacy unspecified environment is
omitted from PATCH until the user chooses one. Color literals represent the existing
service palette/user data, not a second application theme.

Source authorization: serviceService delegates to groupRepo membership/ownership,
not billing permission. The native flow sits behind the existing Services read
access gate; the backend remains authoritative for POST/PATCH authorization. Edit
preflight verifies fetched record/business identity; mutation responses must confirm
identity and the submitted fields before success. Duplicate-name 409 permits a
corrected retry. Unknown outcomes preserve input and disable resubmission; users can
close the dialog to inspect the catalog and resume the retained form. Saving is one
explicit action, matching Flutter; discarding changed input requires confirmation.
Tab close, business/unload guards and the Services draft indicator cover this draft.
No backend changes, prices or deletion action were introduced.

Validation: build/typecheck, 164 unit tests and 14 targeted desktop/mobile service
fixtures passed (all fields, nullable duration, editing, duplicate/error recovery,
uncertain retry blocking, cancellation retention, denied access, Spanish dark layout,
column filtering and measured 44px standard rows). Spanish dark mobile dialog
inspected. A broader cross-module filter run hit an unrelated grouped-row count
assumption; targeted Services filters pass. Live service mutations remain unverified.
Pending bilingual draft: `../release-notes/react-web-preview.md` (`react-web-preview`).


### Itemized quotation wizard — 2026-12-02

Structured presupuestos now share the four-step Client / Dates / Lines / Review
wizard with invoices. InvoiceLines accepts the document family, hiding invoice
payment, capability requests and explicit grouping controls for quotations. Shared
manual fields retain multi-concept items, checklists, notes, prices, quantities,
discounts and taxes. Quotation payloads validate/persist currency; new drafts start
with the device-local date. Issued edit reasons, revision preflight and uncertain
write locks remain in DocumentEditor. Document-template proposals stay separate.

Summary/PDF tabs use the shared viewer with /presupuestos/:id/pdf/preview for
saved drafts and /presupuestos/:id/pdf for issued documents; selecting a tab never
saves or issues. Scope and document family are included in preview cache keys.
Quotation AI is a separate wire contract (currentLines/file, saved ID required)
and was not routed through invoice AI. Advanced explicit grouping remains guarded;
this is manual workflow parity, not a claim of complete Flutter feature parity.

Validation: isolated production build/typecheck and 26 unit tests passed. Browser
fixtures cover create, draft retention, add/remove, confirmation cancellation,
save, issue, audited edits and PDF canvas rendering on desktop/mobile. The broader
suite passed 70 checks; two stale invoice-step button selectors were corrected and
the two affected checks plus two Spanish 320px dark quotation checks passed on
rerun (74 distinct passing checks). Live API validation, customer PDF appearance
and release remain pending.


### Provider creation — 2026-12-02

Proveedores adds a native Add provider dialog using POST /providers and the existing
Flutter fields: name, taxId, email, phone, street, extra, city, province, postalCode,
country and notes. Business-scoped drafts participate in tab/business/leave guards.
The list refreshes and selects the saved record. Backend group membership remains
authoritative; creation is not incorrectly tied to billing permissions. Known
errors retain editable input; uncertain outcomes block duplicate writes. Complete
address and notes appear in details. Shared catalog editor styling preserves
semantic surfaces and responsive service/provider layouts; table density unchanged.

Build/typecheck, 165 unit tests and 24 desktop/mobile provider/service fixture checks
passed. Spanish dark mobile inspected. No production writes or deployment. Provider
edit/delete remain Flutter handoffs; this increment migrates creation only.

### Shared document review — 2026-12-02

Invoice, receipt and itemized quotation review now share compact customer/date
information, ordered concepts, financial totals, contextual editing and the existing
PDF viewer. Container queries select a 42/58 split above 960px and mounted Summary/PDF
panels below it. The shared sticky footer exposes save and issue separately. Existing
validation, revision checks, uncertain-write locks and scoped drafts remain in the
owning editor. Receipts retain their single editing form before review.

Audit: Flutter invoice_api.dart, receipt_api.dart and presupuesto APIs request saved
IDs for complete previews; React follows those same routes. Backend invoice/receipt/
presupuesto PDF routes likewise require persisted documents. Receipt AI line preview
normalizes only draftLines; quotation/invoice AI line preview is also scoped to a
saved record. These endpoints cannot faithfully preview unsaved customer, dates and
all document metadata. Consequently review offers explicit Save draft and preview,
or Save changes and preview for an authorized issued edit; opening review never
writes. Document-style quotation templates already support full POST
/presupuestos/templates/pdf/preview and retain that independent provisional flow.

Compatibility requirement before full provisional review: an authorized renderer
accepting the complete validated draft snapshot and business/client context, using
the existing financial and PDF renderer contracts without database/archive writes,
number allocation, accounting records, issuing or sending. Partial line overrides
must not be advertised as that capability. No backend changes were made.

Server-confirmed totals are shown for clean saved documents. Draft invoices and
itemized quotations reuse invoiceDraftAmounts; receipt estimates match the audited
receiptController explicit lineTotal-or-quantity-times-price rule, without IVA or
additional rounding. Existing historical PDFs and templates are untouched.

Validation: build/typecheck, 21 focused unit checks and eight desktop/mobile browser
fixtures passed across all three document families, direct editing, real PDF canvas
rendering and explicit save-before-preview. Desktop/mobile screenshots inspected.
An additional passing desktop container-width check verifies the viewer stays mounted
and retains zoom through tab changes (nine distinct browser checks total).
These are local fixtures, not live API or historical-customer-PDF verification.
Pending bilingual draft: ../release-notes/react-web-preview.md (react-web-preview).


### General AI Assistant conversational layout — 2026-12-02

Audited React `features/ai/ai-chat.tsx`, Results/contracts, Business Chat composer,
and invoice AI presentation before extracting `components/chat/hexora-chat-composer`.
The shared component owns only text sizing, keyboard submission and presentation;
Insights retains its engine, permissions, draft, query cache and guided actions.
A limited safe text renderer supports headings, emphasis and lists without HTML
or arbitrary model links. Structured table data stays in the existing Results view.

Welcome, conversation and contextual-result layouts use semantic surfaces and an
820px message column. Pending requests show the submitted question and disable
repeat submission/mode changes. Ask and Guided preserve their scoped transcripts.
New conversation confirms clearing both transcripts and pending text, and rotates
the conversation ID. A session info chip exposes the temporary-history limitation.
Existing result endpoints offer permission-gated navigation to Bank/Invoices through
the router/tab manager. No prompts, API bodies or calculations changed.

Flutter references: `insights_chat/sheet/insights_composer.dart` uses speech_to_text,
permission/startup/error handling, locale selection, interim text appended to typed
input, and manual send. React has no equivalent supported voice lifecycle yet;
no microphone is shown. `insights_chat_runtime.dart` and
`services/insights/insights_api.dart` support scoped remote conversation listing,
load/save and local fallback. React does not yet serialize/restore that richer
runtime; this presentation change retains temporary in-memory mode sessions and
does not introduce a partial persistence/history feature. Stop-generation is also
not exposed because aborting an HTTP request does not establish server cancellation.
Only supported business-analysis/bank-question suggestions are offered; calendar
proposal application and quick-note creation are not advertised here.

Validation: build/typecheck, 167 unit tests, 12 desktop/mobile fixture tests passed:
welcome, pending state, duplicate prevention, multiline growth, guided table paging
and dates, error draft recovery, workspace-tab retention, denied permissions,
mode retention and confirmed reset. Desktop conversation and Spanish dark mobile
visually inspected. No live AI/backend writes or deployment. Real mobile keyboard
and speech/history parity remain separate verification/migration work.

### Quotations list toolbar — 2026-12-02

Presupuestos uses shared ModuleHeader/Toolbar/DataTable and the existing contextual
menu with a primary creation trigger. ProposalAction and DocumentAction keep their
independent authorization, draft guards and routes. Both options have localized
icons/descriptions; refresh and export are grouped beside New. Export still calls
/presupuestos/pdf/all?groupId=... regardless of search, status or current page.
Inline status/search and reset preserve filtering; reset additionally clears shared
column filters. Existing monetary currency/locale formatting and column definitions
are unchanged. The table no longer imposes a second fixed-height vertical scroller;
workspace scrolling owns vertical overflow and table horizontal scrolling remains.
Desktop controls are 34px, rows remain the shared 44px, pagination uses the semantic
functional surface with count and navigation separated into two groups.

Validation: build/typecheck and six desktop/mobile fixtures passed for independent
creation routes, read-only authorization, keyboard menu/focus, pagination, status
reset and export scope. Desktop/mobile screenshots inspected. No backend changes,
production writes or historical PDF modifications; live export remains unverified.


### Plantillas split workspace — 2026-12-02

Template editing now uses Base template / Data / Sections / Images tabs, an
independently scrollable desktop editor, approximate live reading preview, and a
footer with dirty status, step navigation and explicit Save. Mobile retains both
views and switches editor/preview without resetting field values; its footer stays
in normal document flow to avoid covering the paper on narrow screens. Recommended
starter templates reuse the existing defaults endpoint and dirty replacement guard.
At that increment, document-proposal editing retained its prior layout; the subsequent four-step document migration below replaces it.

Shared fields accept an optional template panel and Markdown/variable controls.
Formatting stores the existing **bold**, *italic* and [VARIABLE] wire syntax; the
local preview renders text safely without HTML interpretation. Sections, tables,
computed metadata, images and automatic variable read-only rules remain in the
owning template state. Local preview pages are a reading approximation, not the
server's pagination or calculation engine. White preview paper is an intentional
PDF-artwork exception to dark workspace surfaces.

Exact preview/download sends the current template to the existing scoped
/presupuestos/templates/pdf/preview endpoint, never saving implicitly. It uses
HexoraPdfViewer with a local blob; cancellation, content snapshots and scope checks
prevent an older response replacing a newly edited/selected draft. Object URLs are
revoked. Template save/delete, uncertain write locks, permissions and reviewed AI
application remain unchanged.

Validation: isolated production build/typecheck and 4 contract unit tests passed.
30 distinct desktop/mobile browser checks passed across the broader regression run
and targeted reruns, including AI review, read-only templates, metadata retention,
formatting, variables, section edits, exact PDF canvas/download, stale preview
responses, keyboard tabs, Spanish dark mode and 320px overflow. Desktop/light and
mobile/dark screenshots inspected. Live templates, exact PDF fidelity and release
remain pending.

### Plans and Premium layout/actions — 2026-12-02

Audited Flutter premium_plans_screen.dart, premium_feature_access.dart and
premium_feature_request_screen.dart, existing React premium contracts, and backend
routes/premium/premiumRequestRoutes.js. React now separates My plan from Premium
features, with the business chip, optional-paid notice, responsive feature cards,
capabilities, real flag-derived statuses and contextual management actions. Recorded
subscription terms remain intact; unknown access is not represented as disabled/free.
The existing founding-business exception remains in the shared access resolver.

Manage checks owner/admin/co-admin and uses existing React emails/bank/aiChat/map
routes, which retain their own access guards. It does not change subscription flags.
Requests explicitly POST groupId/feature/message (max 2000 characters) to the existing
endpoint; it sends a support request, not an activation/purchase. Backend membership
checks and rate limit remain authoritative. Pending state is user/business scoped
for this client session, not a durable backend request queue. Unknown write outcomes
block repeat submission; known errors preserve editable text. Billing/support and
legacy access remain available. No backend APIs or Flutter files changed.

Validation: build/typecheck, three premium contract unit checks and eight desktop/
mobile browser fixtures passed for cards, plan tabs, management routing/permissions,
explicit request payloads, pending feedback and uncertain-send protection. Desktop
and mobile screenshots inspected. No real support requests, billing changes or
production deployment were performed; live integration verification remains pending.


### PDF proposal creation: four-step flow — 2026-12-02

`ProposalWorkspace` now shares Base template / Data / Sections / Images, quick
preview, exact PDF and download between document proposals and reusable templates.
The existing responsive editor/preview switch, accessible tabs, draft guards and
save/issue/reason controls remain. Template AI stays within reusable templates.
Document creation adds scoped, debounced/paged client lookup and manual naming;
registered selections submit clientId only at creation, as in Flutter. Existing
registered client identity is not silently rewritten by a template-content update.

Season controls write the established MESES_TEMPORADA_ALTA, DIAS_TEMPORADA_ALTA,
MESES_TEMPORADA_BAJA and FRECUENCIA_TEMPORADA_BAJA variables. High/low months are
complementary, including empty seasons; unrecognized custom period wording stays
intact until an explicit selection. Service choices use the exact Flutter values;
only exact legacy default frequency sentences are rebound, preserving custom text
and removed items. Computed/automatic controls stay disabled. Section and list-item
reordering/removal use shared contextual menus. Existing image-library workflow is
retained in Images. Name/monthly amount remain editable without local financial
recalculation. Quick preview remains approximate; exact PDF uses the existing API.

References: Flutter template editor sections/maintenance_seasons.dart,
variable_fields.dart and controller/template_editor_controller.dart; read-only
backend snapshot presupuestoTemplateController.js createDocumentDraft and
pickTemplatePatch. That snapshot accepts season variable values but does not
persist a separate seasonConfiguration field, so this migration uses its existing
variable contract rather than changing the backend. No new schedule/calculation API.
Advanced formula authoring remains the previously documented independent gap.

Validation: build/typecheck, 171 unit tests; 32 proposal browser checks plus six
final targeted checks (34 distinct desktop/mobile cases). Coverage includes scoped
client selection, manual names, month/frequency payloads, list reordering, PDF
preview/download without persistence, template AI, permissions, uncertain writes,
issue guards and conversions. Desktop/mobile screenshots inspected. No production
writes/deployment or live historical-PDF fidelity claim.

### Invoice AI proposal review refinement — 2026-12-02

Invoice AI retains its scoped runtime, attachments, proposal confirmation and explicit
save workflow. The conversation no longer reserves a large minimum-height blank
area; a compact contextual heading and nearby composer frame the messages. Proposal
review preserves block order, removes duplicate concept/description text and shows
localized quantities/prices and the existing invoice calculation estimates. Shared
DocumentFinancialSummary supplies base/VAT/total; these remain estimates and never
enter the save payload. Applied proposals link back to manual editing. For unsaved
invoices a compact expandable explanation replaces the disabled PDF button; saved
invoice line-preview requests keep their existing endpoint and viewer. The composer
shares global styling while retaining invoice-specific file-only submission and
input-during-generation behavior. No backend or financial calculation changes.

Validation: build/typecheck and six desktop/mobile browser checks passed for
attachments, failed-request retention, proposal estimates, explicit apply/save and
stale-proposal guards. Desktop proposal screenshot inspected after fixing legacy
minimum-height CSS precedence. Live model responses and PDF rendering were not
revalidated by this presentation change.

### Saved draft action — 2026-12-02

The shared editor previously disabled Save draft solely because an existing document
had no local changes, leaving a labelled primary action unavailable in the saved
review state. Valid draft-status documents now permit explicit re-saving through
the existing PATCH /:id/draft route (receipt PATCH /:id), while clean issued records
retain their edit protections. Successful review saves show the server-verification
message. Validation, confirmation, busy/uncertain locks, revision preflight and
separate issue action remain unchanged. No automatic writes were introduced.
Build/typecheck and four desktop/mobile fixture checks passed for clean draft
re-saving on the same ID and edited draft save/PDF refresh. No live business writes.

### Client document vertical space — 2026-12-02

Compacted the client-invoice identity area into details plus adjacent actions,
removed the repeated business eyebrow, and aligned status/date filters inline.
Desktop controls use 34px height without changing shared table row density. The
right table no longer has a viewport-derived maximum height; workspace scrolling
owns vertical document navigation. Mobile wraps controls and keeps all details.
Build/typecheck and 18 existing desktop/mobile browser checks passed, including
filtering, tabs, permission guards, business isolation and narrow dark layout.


### Receipt and itemized quotation edit screens — 2026-12-02

Compared Flutter receipt_editor_wizard_ui_section.dart with the shared React
DocumentEditor. Existing receipts now use mapped steps [client, lines, review]
(the internal dates step remains only for invoices/quotations). Existing receipt
edits start with populated lines; date and notes stay in that step. Source client
identity remains fixed, including historical records without a linked client ID.
Saved receipt creation transitions into the same review flow. The receipt-specific
line editor, units and historical line totals are retained, excluding invoice
line/group/payment components. Quotation editing already used the native four-step
editor; row-menu entry, populated values, retained edits, save and PDF were verified.
Document proposals retain the separate four-step PDF-proposal workspace.

No endpoint, financial normalization, permissions or API contracts changed. Review
saves disable no-op repeated writes; confirmations, issued reasons, fresh-record
revision checks, uncertain writes and unsaved guards remain. Existing unsupported
advanced structures keep their explicit Flutter fallback. Tests were updated for
current review button labels and desktop side-by-side versus mobile tabbed preview.

Build/typecheck and 171 unit tests pass. Desktop/mobile fixture coverage verifies
both list edit actions, existing document number and content, back/continue without
loss, receipt-only controls, saved PDF rendering, scoped PATCH paths, no totals in
payloads, stale rejection, and audited edits after issuing. No live writes or deploy.

Final edit validation: the full document browser run passed 47/48 checks; one mobile
client-load timeout passed on the targeted rerun. Six final targeted checks passed
after the last presentation change; 48 distinct document cases have passing
coverage across the suite and reruns. Receipt desktop edit screenshot inspected.

## Local navigation / Vite refresh investigation — 2026-12-02

Reported: changing sections required pressing Enter in the address bar on
`http://127.0.0.1:5173/hexora-react/createReceipt`. Fresh-session navigation worked.
A controlled shell hot update reproduced Vite's incompatible `useBusiness` export
invalidation, propagation into `main.tsx`, repeated refreshes and a DOM
`removeChild` error. This establishes a development refresh defect, not proof that
all navigation stalls share that cause.

Moved the unchanged business context/hook into `app/business-context.ts`; feature
consumers no longer import the shell that lazy-loads them. The shell exports only
its React component. Permissions, scope values, APIs and navigation contracts are
unchanged. Repeating the hot update retained the React root and receipt draft with
no page errors. Removed two unused invoice-AI imports encountered by typecheck.
Added click/Back/Forward draft-retention regression coverage and an opt-in hot
refresh test (touches only the shell modification time). Run the latter against an
existing dev server with `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5173/hexora-react/`
and `HEXORA_TEST_HMR=1`, selecting `development shell refresh` with one worker.
No production data was accessed or changed; no deployment. This is a local
preview fix, so no public release-note draft was created.

Follow-up production-bundle regression reproduced a separate URL/view divergence:
Back changed the URL to createQuotation while the receipt panel remained selected.
BrowserRouter deferred its state in a React transition while workspace navigation
uses a synchronous external store. Setting its supported `useTransitions={false}`
keeps routing synchronous with workspace selection; the same desktop/mobile
regressions now pass, retaining each document draft and the same browser root.
The later runtime fix is referenced in the existing bilingual `react-web-preview`
draft (superseding the development-only release-note decision above).

Final verification: production build/typecheck passed; 171 unit tests passed.
Six production-bundle desktop/mobile navigation fixtures and four Vite desktop/
mobile click/history/hot-refresh fixtures passed after the fixes. Receipt creation
was concurrently moved into a wizard; the new navigation fixtures were updated to
select its client and continue before entering line text. Verification uses mocked
API data and does not establish parity with a live business account.


## Bank summary graphs — 2026-12-02

Bank → Graphs lazy-loads calendar-period overview, yearly/monthly trends, split,
volume, average movement and top merchants. Source audit: Flutter
`statements_analytics_controller.dart`, `statements_analytics_view.dart` and
`StatementsApi.analyticsSummary`; reuse the React bank imports contract and
user/business query scope. Reads use `/statements/:batchId/summary` for validated
business-owned imports, with bounded concurrency, cancellation and timeout. All
batch reads must succeed; no partial totals or transaction-page extrapolation.
Decimal aggregation preserves backend net and uses either years or months, never
both. Merchant ranking combines the API's top 100 per batch and discloses that
limit. No currency is invented when the API supplies none. EN/ES controls and
semantic light/dark surfaces include textual values and an expandable data table.

Transaction-derived ticket sizes, linked/contact proportions and daily activity
also load all pages on demand, validate business identity and reject duplicate,
truncated or changing totals. Selected-month volume uses daily counts. Daily
activity displays the latest 84 active UTC dates with that limit disclosed.
Flutter still owns freshness and settlement-window/comparison reports. No connection/import or business-data
write behavior changed. Live authorized API and full Flutter parity are pending.

Validation: build/typecheck passed; 12 banking/analytics unit tests passed,
including decimal aggregation, scope rejection, complete pagination, date bounds
and ticket/link calculations. Two production-bundle desktop/mobile banking fixtures
passed all nine report choices, filters, tab retention, error recovery and restricted
business access; mobile dark screenshot inspected. Fixtures only, no production
bank records were read or changed. Existing bundle-size warnings remain.


## Telegram native topics and exports — 2026-12-02

Audited Flutter TelegramApiClient, TelegramExportFormWidget, topic/export models,
and backend telegramRoutes, telegramController, chatService, exportService,
normalize and TelegramExportJob in the read-only backend mirror. No backend changes.
This supersedes earlier Flutter handoff boundaries for these two actions only.

Topics use GET /telegram/chats/:id/topics with server continuation offsets,
strict chat validation, duplicate/repeated-cursor protection and a native labelled
selector. Topic history sends forumTopicId and resets message cursors when changed.
Message topic references open natively. Text and document sends reuse existing
endpoints with forumTopicId; draft keys include user/business/account/chat/topic.
Closed/hidden topics remain readable without a composer. No topic administration
or invented actions were introduced. Permission/account checks remain intact.

Export chat opens a native modal using the shared functional-dialog surfaces.
Explicit submission sends POST /telegram/exports with account/chat, inclusive local
date bounds, message limit, media/documents filters, optional files and JSON/JSONL.
Server jobs are unwrapped from {export}, accept id/_id and validate owner/account/
chat/job identity. Query owns progress and polls active jobs; cancel uses the
existing /cancel endpoint after confirmation. cancel_requested is not presented
as cancelled. Download fetches the authenticated fixed /download endpoint into a
local blob, sanitizes filenames and revokes URLs; server-supplied URLs are not used.
Network/ambiguous create failures block repeat submission and retain options.
Known job identifiers (only) are retained in scoped sessionStorage so reload can
resume status; business/account isolation is maintained. Closing the dialog does
not cancel a server export. Draft options survive closing/reopening in memory.

Compatibility boundaries: the Flutter export UI advertises HTML/CSV/JSON+media,
but the inspected server only emits JSON or JSONL archives. React offers only
those supported formats, with an independent files option. The server has no
GET /exports list route and no topic export filter: React does not invent an
export-history list or claim topic-only export. Unknown create outcomes have no
server reconciliation endpoint, so they remain locked with an explanatory error.
Account linking/reconnection, rich reply navigation and other attachment workflows
remain in the existing app. No live messages, exports or cancellations were made.

Validation: production build/typecheck and 188 unit tests passed. All 28 mocked
Telegram desktop/mobile browser checks passed, covering native topic references,
pagination, closed-topic read-only history, text/files carrying forumTopicId,
per-topic drafts, account rejection/isolation, export request filters, automatic
polling, cancel confirmation, authenticated ZIP downloads, session reload recovery,
unknown/foreign creation locks, Spanish dark mode and Escape/focus restoration.
Two focused visual checks passed after correcting checkbox label layout against
shared dialog styles; light/dark desktop/mobile screenshots were inspected.
Older Telegram fixtures were updated for the account disclosure, current navigation
and empty-state markup. No VM tests, backend writes or live integration calls.


## Business picker usability — 2026-12-02

Welcome business selection now uses compact transparent rows on the workspace
canvas, with a functional search/filter toolbar. Logos, names, descriptions and
entry actions align across rows; favorites stay independent of business entry.
Explicit accessible business names, action-specific EN/ES favorite labels,
accent-insensitive name search, clear-search focus restoration and recoverable
empty states preserve the existing user-scoped device favorites and selection
callbacks. Descriptions clamp visually to two lines with their full text retained
in the title; names wrap. No permissions, backend or navigation behavior changed.

Build/typecheck and all eight desktop/mobile welcome fixtures passed against the
production bundle, including keyboard selection, search/favorites, explicit
permission loading, return navigation, safe avatar fallbacks and Spanish/dark
empty states. Desktop light and mobile Spanish/dark picker screenshots inspected.
Fixture-only verification; no deployment or production writes.

### Contextual calendar editor — 2026-12-02

Creation (including hourly slots), canonical event editing and editable individual
AI proposals share `event-editor.tsx`. `calendar-view.tsx` keeps its calendar subtree
mounted beside the editor; narrow layouts and expansion promote the same dialog to
the browser top layer. The panel uses available container width, an independently
scrolling form and persistent header/footer. The workspace subscribes only to draft
identity; independently subscribed draft overlays update without rebuilding the
saved calendar grid on every keystroke. Catalogs reuse scoped cached queries.

The form groups general information, scheduling, clients/services, member chips
and advanced settings. Search filters do not overwrite selected IDs or manually
entered locations. Required validation expands collapsed fields. All-day editing
hides time controls while preserving underlying timestamps (existing React save
semantics); recurrence choices and canonical series scope remain unchanged. The
Flutter event base logic and backend event/photo schemas were inspected: before/
after implies required evidence; the UI now reflects that existing relationship.
Existing minimum-photo values and notification defaults remain intact.

Review is local and precedes the existing final notification confirmation. No
preview writes occur. Normal saves retain `/events`, `/events/tasks` and canonical
`PUT /events/:id`; permission and duplicate-submit checks stay in `use-calendar`.
AI single-event handoff retains the opaque validated payload, uses the existing
`/insights/chat/events/confirm` endpoint and preserves the scoped uncertain-write
lock and applied proposal index. Route batches keep their current route workflow.
No API, database, scheduling, financial or completion-rule changes were made.

Validation: build/typecheck and 188 unit tests passed. Desktop/mobile browser
fixtures exercise creation/editing, slots, review, failed saves, permissions,
series, existing AI route batches, photos, catalog paging and navigation. New
checks cover live draft updates, multi-member selection, expand/collapse, calendar
scroll/date retention, explicit cancellation without writes, advanced settings,
custom reminders, AI editor confirmation and Spanish/dark tablet/320px layouts.
Screenshots are fixture-based; live notification delivery, real device keyboards
and production deployment are not established by these checks.

Final local evidence: 54 production-bundle calendar browser checks passed, followed
by four focused checks for all-day draft placement and contextual editing. All-day
provisional blocks appear in sticky day headings, independent of the timed scroll.
Desktop/light and mobile/Spanish/dark editor screenshots were inspected. No live
business mutations, notification sends or deployment were performed for this task.

### Email workspace refinement — 2026-12-02

Inbox navigation and thread rows use compact spacing. The selected conversation
owns its sticky action toolbar, retaining existing callbacks, latest-message scope,
confirmation and permission guards. Plain-text presentation collapses surplus blank
lines without changing saved message content or HTML isolation. Templates/signatures
have readable category labels, name/purpose/subject search, explicit no-match states,
a contextual introduction and guarded return navigation on mobile. No API contracts,
mail sending behavior, attachment handling or stationery persistence changed.

Validation: build/typecheck passed; 32 desktop/mobile mail scenarios passed (28
initial passes plus four focused passes after updating the action toolbar locator).
Coverage includes sends, replies/forwards, HTML isolation, attachments, uncertainty,
account sync, template/signature CRUD, dark/mobile layouts, category search and
unsaved-return confirmation. Reader and template-library screenshots inspected.
Business actions used fixtures only; no live email was sent.

Deployment: user-authorized React script activated release
`hexora-react-20261202T223554Z-7fMj2rRa` after 189 unit tests and production health
checks. A first graceful-reload entry mismatch rolled back safely; bounded exact-byte
retries resolved the activation race without weakening rollback conditions.


### Home workflow audit — 2026-12-02

Home reuses `fetchBankAnalytics` from Bank, including scoped batch validation,
bounded concurrency and the 60-second timeout (formerly Home imposed 20 seconds).
All batches must succeed; no partial totals are presented. Errors provide a complete
retry and a distinct forbidden-access message. Monthly income/expense requests were
checked against the backend summary/filter contracts: group, EUR, issued income and
exclusive next-month boundary remain unchanged. Failed refreshes suppress cached
financial values. Assistant limit checks now use the exact composed prompt instead
of always reserving 50 unused characters. Handoff remains review-only; no automatic
AI request or business mutation is introduced.

Validation: production build/typecheck and 18 desktop/mobile fixture checks passed
(14 initial passes and four focused passes). Coverage includes full-length questions,
bank failure/retry across two imports, monthly failure/recovery and date boundaries,
Home shortcuts without document reload, permissions and business switching. The older
dashboard test now checks the current Premium tab panel instead of a removed heading.
The screenshot’s live bank failure cannot be conclusively diagnosed from fixtures;
no live authenticated data or bank provider connection was accessed.

Deployment evidence: the user-authorized update script activated
`hexora-react-20261202T224046Z-awypkrnP` at `/hexora/`; 189 unit tests and the
production build passed. Exact-byte entry/deep-link/assets checks and public browser
startup passed (HTTP 200, login rendered, no page errors). Authenticated Home data
remains fixture-verified only. Flutter remains available at `/hexora-flutter/`.


### Mobile section compatibility — 2026-12-02

Shared `mobile.css` constrains layout children/search, wraps headings/actions and
pagination, preserves safe-area gutters and supplies 44px shared touch controls and
16px editable text for narrow/coarse-pointer devices. Expenses and Providers now
reuse ModuleHeader. Shared mobile table cards hide only an explicitly marked action
header and right-align monetary values. No page-level overflow clipping is used;
wide data tables retain their internal scroller and columns. Generated PDFs and
backend/business contracts are outside this change.

The new registry-driven browser audit visits all 35 native navigation destinations
at 320px and 768px, including Spanish and dark layouts, and checks both document and
workspace overflow. It also checks computed editable text size to catch lazy-loaded
component rules that reintroduce iPhone focus zoom. Empty/error states are intentional
where the lightweight route fixture omits an endpoint; populated interaction parity
comes from the existing module suites, not this route audit alone. Provider, expense
and receipt editor screenshots inspected. AGENTS.md records the shared contract.

Baseline before this change: 258 mobile tests passed, 22 failed, two skipped.
After shared layout changes: 260 passed (including the two new route audits), the
same 22 failures, two skipped; failure identities compared with no new failures.
Existing failures concern old navigation/heading selectors, obsolete external PDF
links, grouped-row counts, clean-document save expectations, and worker-detail
fixtures. They are not represented as passing or automatically dismissed as harmless.
Relevant suites cover calendar, mail, Telegram, assistant/chat, documents/proposals,
bank, directories, services/providers, recurrences, workers/hours, settings and Home.
52 desktop checks passed across the route audit, providers/services, invoice register,
recurrences and proposals. All 189 unit tests and build/typecheck passed.

The extra editable-text audit exposed the lazy chat-composer font reset; the shared
mobile selector was corrected and targeted revalidation follows below. Native Safari,
Android/iOS keyboards and physical touch devices remain manual verification gaps.

Final targeted verification: five mobile checks passed after the composer font fix,
including every registered destination's overflow/editable-text checks at both widths
and assistant draft, mode, multiline and pending-send behavior. No live business
writes were used. The existing 22 full-suite baseline failures remain unresolved.

Deployment: user-authorized update script activated
`hexora-react-20261202T225134Z-dNyJT7gw`. Its 189 unit tests, production build and
entry/asset health checks passed. Live public startup at 320px returned HTTP 200,
rendered login without horizontal overflow and reported no page errors. This does
not substitute for authenticated live workflow or physical-device verification.

## Follow-up mobile compatibility audit — 2026-12-02

The new touch-target assertion reproduced seven undersized global-bar actions at
320px. Shared mobile CSS now gives them 44px targets while fitting all seven in
the narrow bar; safe-area padding and wrapping remain available. Portalled row
menus also receive the narrow-screen target size and long-label wrapping, without
changing desktop density. No backend or business workflow changes.

Validation: production build/typecheck passed; 122 selected mobile browser tests
and 19 desktop regression tests passed against the production preview. Coverage
includes the registry audit of all 35 destinations at 320/768px, populated invoice
and recurrence records, proposals, calendar, mail, Telegram topics/export, business
chat, notes, Home and navigation. New provider/service cases exercise 320x568 and
667x320 dialogs, internal overflow, reachable cancellation, retained input and
resizing to 390x480. Visual review included a populated calendar editor and the
320px utility bar. Fixtures do not establish live API or physical-device parity.

Evidence: /tmp/mobile-chrome-before.log (reproduced failure),
/tmp/mobile-recheck-tests.log (122 passed), /tmp/mobile-recheck-desktop.log
(19 passed), /tmp/mobile-recheck-results and /tmp/mobile-recheck-desktop. This is
a targeted rerun, not a resolution of the previous full-suite baseline failures.

Follow-up deployment: the authorized update script activated
`hexora-react-20261202T225719Z-bdMZV6BT` at https://hexora.dev/hexora/.
All 189 unit tests, production build and deployment health checks passed.
Log: /tmp/mobile-recheck-deploy.log. Announcement remains draft.

## Banking summary presentation — 2026-12-03

Home banking now uses consistent income/expense colours, aligned currency values,
annual net movement, labelled distribution percentages and a transaction-volume
table. Desktop uses a compact comparison/detail split; narrow containers stack
the sections. Existing query scope, totals, retry and assistant context remain
unchanged. Copy distinguishes movement volume from account balance.

Validation: 189 unit tests and production build passed. Targeted Home browser
run: 14 passed, four failed on the existing ambiguous Garden visit agenda locator
(two matching entries), before banking assertions. New banking layout checks pass
in both browser projects, including 320px document overflow checks, Spanish labels
and no writes. Light desktop and dark narrow screenshots were inspected. Fixtures
do not establish live-data parity. Results: /tmp/bank-overview-results.

Not deployed by this task. Bilingual notes remain draft under announcement key
react-web-preview in ../release-notes/react-web-preview.md.

## Worker hours list parity follow-up — 2026-12-03

Compared Flutter monthly overview and time-entry list/options with React's existing
WorkerHoursOverview/WorkerHours. The year/month list, dated records, empty days,
entry CRUD, monthly advances, Excel import/export and PDF reports already exist.
Closed two gaps: phones can expand all twelve months with their server hours/pay,
and Reports can download the original payroll PDF without opening a preview first.
The compact month selector now has an explicit accessible name. No calculation,
endpoint, permission or production data changes.

Validation: 10 worker unit tests and all 22 desktop/mobile hours browser fixture
tests pass, including the new 320px annual-list selection and direct scoped PDF
download, existing CRUD/advances/import, read-only restrictions, retained uncertain
drafts, overnight entries and light/dark layouts. Desktop screenshot inspected.
Initial build/typecheck passed; final Vite bundle passed, but final full typecheck
is blocked by concurrent unrelated invoice-group/document-contract errors (see
/tmp/worker-hours-typecheck.log). Browser results: /tmp/worker-hours-final.log.
No live writes or deployment. Pending bilingual notes use react-web-preview in
../release-notes/react-web-preview.md. Fixture coverage is not live-data parity.

## Receipt Dates step — 2026-12-03

Receipts now follow Client → Dates → Lines → Review. Reused the date presentation
without invoice currency/due-date fields; moved the receipt date and document note
out of manual Lines. Existing numeric step IDs and scoped editor drafts remain
compatible. Dates validates before Continue or forward navigation; review editing
can return directly to Dates. Historical receipt dates and calculations unchanged.

Validation: build/typecheck and 14 document unit checks passed. Twelve targeted
desktop/mobile receipt browser cases passed: new-date validation, save failure,
Spanish narrow layout, AI/JSON, CRUD, saved editing and review. A broader run was
stopped after identifying outdated receipt-step test expectations (updated and
rerun) plus an unrelated clean saved-draft Save-button expectation failure; no
full-suite success is claimed. Evidence: /tmp/receipt-dates-focused.log,
/tmp/receipt-dates-edit.log. No deployment or live business writes. Bilingual
release notes remain draft in ../release-notes/react-web-preview.md.

## Home workday refinement — 2026-12-03

Compact labelled week controls and bounded date input replace the stretched date
field. Workday takes a larger share of desktop width; working hours and weather
use restrained separated sections. Tasks have a count badge and only show the
expand action when more than four exist. Empty upcoming/tasks states are explicit;
upcoming events are sorted and exclude selected-day duplicates. Existing scoped
queries, calendar handoffs, task permissions and error/retry handlers are preserved.
Narrow layouts stack and use wrapping controls; all colours use existing tokens.

Validation: four Home data tests pass; changed files formatted successfully.
Added browser coverage for week navigation, selected-day deduplication and 320px
overflow, but could not verify the new bundle: the current build fails on an
unrelated mismatched details/p tag in src/features/bank/bank-view.tsx:387.
That file was left untouched. Browser/layout checks remain pending; do not infer
runtime parity. No deployment. Bilingual notes remain draft under react-web-preview.

## Invoice content grouping contract — 2026-12-03

Audited React `document-contracts`, `invoice-groups`, `invoice-lines`, AI proposal
identity merging, JSON application, draft/issued save guards and the shared saved
PDF preview; compared Flutter's independent block editor and the local backend
`invoiceExplicitGroups`, `blockValidation`, invoice controller and PDF mapper.
Invoice content grouping is not a business/workspace entity; no new model or
backend mutation flow was introduced.

New invoice drafts default to explicit organization. Headers are top-level section
blocks with stable IDs; members remain separate contiguous item/note/checklist
blocks. Group creation reuses date/unit/title matches, discards only an untouched
initial blank placeholder and permits empty-group draft saves. Custom headers omit
groupValue. Group removal always clears membership and preserves content. Moves
change only parentGroupId, with stable sibling order and contiguous serialization;
no metadata inheritance occurs on a move. New items inherit date/property. Group
metadata edits confirm before updating inherited values and retain individual
member overrides. Independent collapse, member targeting, localized dates, counts,
subtotals and contextual actions reuse the existing editor.

Every serialized invoice block receives a stable blockId; duplicate identities,
nested children, group items arrays, nonzero explicit levels, unsupported explicit
members, invalid dates/parents and noncontiguous members fail validation. Checklist
`items` are informational task records required by the existing API, not nested
invoice blocks. Notes and checklists offer no quantity/price/tax controls. Item
calculations and invoice numbering are unchanged. Existing historical worker blocks
remain intact with editable names, no creation action and no new financial controls;
unknown historical estimates defer to server totals. Saved legacy structures cannot
switch into explicit mode or vice versa, matching backend 409 protections.

None/date/unit/custom modes retain the underlying ordered block array. Derived
modes mirror the backend's adjacent-item runs; temporary empty groups live only in
frontend draft state and are disclosed as unsaved structure. Explicit mode is the
supported way to save empty groups. Derived headers and temporary membership never
enter the payload. Review displays the same derived or explicit sections and keeps
informational blocks. Complete PDF preview still requires explicit save; opening
it never saves, issues or regenerates historical PDFs. AI retains existing block
identity/membership and JSON uses the same validation. Draft re-save in review now
uses the same guard as the lines editor.

Validation: full unit suite including optional local-backend compatibility passed
(196 tests). The compatibility test runs the real validator, normalizer and PDF
mapper for EN/ES and Classic/Modern/Compact; only unused database model imports are
stubbed to prohibit database access. It verifies order, informational types,
metadata hiding, empty groups and unchanged financial totals. Run with
`HEXORA_BACKEND_CHECKOUT=/path/to/backend/hexora npm test -- tests/invoice-groups-backend.test.ts`;
without that environment variable this optional compatibility test is skipped.
Browser fixtures cover empty-group creation/reuse/save, independent collapse,
inheritance, confirmation cancel/accept, safe moves/removal, informational blocks,
standalone items, JSON, issued conflicts, draft re-save and shared PDF review.
Final production build and TypeScript checks passed. Against that isolated bundle,
the invoice editor, historical edit and document review Playwright suites passed
33 desktop/mobile tests, with one intentional mobile skip for a desktop-only case.
This verifies fixture-based UI and local PDF mapping, not deployed PDF rendering.
No live business writes, PDF regeneration, announcement publication or deployment.

### Bank tree navigation, imports and advanced analytics — 2026-12-03

Audited Flutter enable_banking_left_nav.dart, statements_tab.dart, statements_api.dart
and statements_analytics_controller.dart alongside statementRoutes.js and
statementImportController.js. React now exposes Import banks, Movements, Overview,
Income vs Expenses, Volume, Average ticket, Trends, Linking, Daily activity, Top
merchants, Comparison and Data status through the single navigation tree. Existing
Average movement also remains available. Routes own active reports, use workspace
tabs/history, and retain shared scoped filters and bank premium/admin guards.

Native Excel upload follows POST /statements/import multipart file + groupId and
query groupId, accepts .xls/.xlsx up to the backend's 5 MB limit, requires confirmation
and refreshes scoped imports after success. No forced replacement is attempted for
409 duplicates; uncertain writes block repeat submission. Automatic bank/provider
connections still use the existing explicit Flutter handoff. No new backend APIs.

Comparison mirrors Flutter's calendar vs next-month settlement windows (defaults
26 → 20), with adjustable days, year selection and month-end clamping. The backend
summary API uses exclusive date_to; React advances displayed inclusive end dates by
one UTC day to include the final date. Full per-batch summaries are aggregated with
existing decimal helpers; failed requests do not show partial totals as complete.
Status calls authorized /:batchId/status and displays latest date, elapsed days,
threshold and freshness. Statement-specific entry pagination now accepts the audited
response without totalPages, deriving it from the validated total and requested size.

Bank migration verification: 14 bank unit checks and 12 desktop/mobile Playwright
fixture checks passed, including tree/tab selection, retained filters, direct-route
access guards, import confirmation and uncertain-write duplicate protection. Vite
production bundling passed; desktop/mobile comparison screenshots reviewed. An
initial typecheck passed, but the final shared-workspace typecheck is blocked by
concurrent TelegramDraft.file errors in telegram-composer.tsx. No production import
or real bank-provider authorization was performed.

Claro navigation surface: the tree sidebar and portalled compact flyouts now use
--surface (white) only for the explicit light theme. Selection/hover roles and
Dark/Claro azul remain unchanged. Build/typecheck and four existing desktop/mobile
navigation-tree fixture checks passed. Minor styling change; no announcement draft.

## Propuestas list and document actions — 2026-12-03

Compared Flutter `presupuesto_document_actions_view.dart` (row menu, selection,
issue and duplicate flows) with React. Added the missing native functions:

- **Duplicate as draft** (detail panel, template-based proposals): reads
  GET `/presupuestos/:id/template-content`, validates document/business identity,
  copies Flutter's content keys (templateId, header, watermark, title, subtitle,
  intro, variables, variableFields, sections, images, totals, seasonConfiguration),
  appends "(copia)/(copy)" to the name, keeps clientId/clientName and POSTs
  `/presupuestos/documents`. Number/status are never copied; the created ID is
  scope-validated and offered via "Open copy".
- **Multiple selection and bulk draft deletion** (Propuestas list): Ctrl/Cmd toggle,
  Shift ranges and Ctrl/Cmd+Shift additive ranges, now sharing
  `components/row-selection.ts` with the invoice register. Only selected
  template-based drafts are eligible. One confirmation, then each record is re-read
  and skipped unless still a draft in this business before DELETE. Partial results
  refresh the list; unknown outcomes use the existing uncertainty lock.
- **Unresolved-variable warning**: issuing from ProposalWorkspace reads
  `/template-variables` first and lists `unresolvedKeys` in the confirmation; the
  detail panel shows the same warning. Read failure cancels issue without writing.

Flutter version-history snapshots (`/:id/snapshots`), advanced formula/object
authoring and live PDF fidelity remain outside this increment; React keeps the
existing `/history` tab. No backend, numbering, financial or PDF changes.

Validation: typecheck, 226 unit tests (5 new) and 40 desktop/mobile proposal browser
fixtures passed (6 new: issue warning, duplicate payload, bulk deletion with
cancel/confirm); invoice register selection fixtures (12) still pass after the
helper extraction. No live writes. Pending draft: `../release-notes/react-web-preview.md`
(`react-web-preview`, draft).

Guided assistant menu deduplication: only the latest guided reply hides a complete
numbered/bulleted list whose labels exactly match the rendered __menu__: choices.
Explanatory text, unmatched lists, unsupported actions and raw request history are
preserved. Historical messages retain their text once their menu is no longer active.
Validation: three AI contract/presentation unit tests and eight desktop/mobile
assistant browser fixtures passed against an isolated production Vite bundle.
Full build/typecheck was blocked by unrelated unused `info` parameters in
proposals.spec.ts. No live assistant or production mutations were used.


## All-section responsive audit — 2026-12-03

The navigation registry contains **48 native destinations**. The final isolated
production build passed all **57 targeted browser checks**: 15 registry sweeps
(five widths × desktop, touch-tablet and phone Chromium profiles), plus 42
populated workflow checks. Each sweep visits every destination: 720 route visits
at 320, 390, 768, 1024 and 1440px. Narrow layouts use compact navigation; wide
layouts also exercise the expanded sidebar. Spanish, light/Claro azul and dark
fixtures check document/workspace overflow and mobile editable text sizing.

| Area | Audited registry destinations |
| --- | --- |
| General | Home, AI Assistant, Premium |
| Invoices | All invoices, recurring invoices, sending, create invoice, invoices by client |
| Receipts | All receipts, recurring receipts, create receipt |
| Proposals | Listing, creation, templates, image library, variables |
| Quotations | Listing, creation, conversion |
| Expenses | Expense workspace, with separate populated upload/review checks |
| Bank | Import, movements and all 11 analytics/report destinations |
| Client management | Clients, services, providers, organization, income analysis, client/service creation |
| Operations | Workers, calendar, map, quick notes |
| Communication | Business Chat, email, Telegram, notifications |
| Workspace | Settings, navigation, shared document previews |

The lightweight registry fixture intentionally includes empty/error states where
it does not implement a module's endpoint. It establishes layout containment, not
complete populated-flow parity. The 42 final populated checks cover invoice,
receipt and quotation PDF/detail/review workflows, expense uploads/review and
uncertain saves, recurring-receipt lists/panels, template preview freshness and
manual proposal PDF input. Tablet and phone previews preserve drafts and avoid
additional writes. Download checks compare original file bytes.

Fixes and test maintenance:

- Shared document-register toolbars now use their container width. The expanded
  sidebar at 1024px previously left the invoice clear-filter button outside the
  workspace; the verified touch-tablet workspace now measures 776px content and
  776px scroll width. No clipping, removed filters or changed data behavior.
- Shared PDF toolbar/header controls meet 44px touch targets on narrow/coarse
  pointer devices, including the expanded top layer. Desktop density is retained.
- Expense tests use a valid shared three-page PDF and assert the integrated viewer,
  replacing the obsolete external-link assertion. Template and document-review
  tests follow available width/visible switches rather than treating tablets as
  desktops. Resize assertions wait for the existing transition to settle.
- AGENTS.md records all five widths and separates route/layout, workflow and
  physical-device evidence. `playwright.responsive.config.ts` builds a production
  snapshot and adds a touch-tablet project alongside desktop and mobile.

Broader exploratory run: **871 passed, 90 failed, five skipped** out of 966 checks.
Twelve failed cases subsequently passed in the isolated targeted rerun. The other
78 were not re-certified by that rerun; they remain explicit verification gaps,
not waived successes. They include old split-sidebar/menu-count/size assertions,
grouped-table counts, document-save/group/date expectations, proposal-variable
navigation, premium/settings assumptions and provider/worker details. Some tests
changed concurrently while the initial static bundle was running. Accordingly,
that exploratory result is not a clean release gate or proof that all remaining
failures are product bugs. No financial or permission behavior was changed to
make those assertions pass. Machine-readable case results and the exact 48-route
inventory are in [responsive-audit-results.json](./responsive-audit-results.json).

Final verification used an isolated source/test copy at
`/tmp/hexora-responsive-verification`; build log:
`/tmp/hexora-responsive-verified-build.log`, browser log:
`/tmp/hexora-responsive-verified.log`, JSON:
`/tmp/hexora-responsive-verified.json`. Screenshots reviewed: touch-tablet calendar
editor, dark mail composer and corrected invoice toolbar at 1024px
(`/tmp/hexora-tablet-invoice-fixed.png`). Registry screenshots cover narrow provider,
expense and receipt surfaces. The final targeted suite had zero failures/skips.

Reproduce the route audit with
`npx playwright test --config playwright.responsive.config.ts mobile-sections`.
Without the file filter this runs the broader suite, whose open failures are
recorded above. Native Safari/WebKit, physical Android/iOS keyboards and devices,
authenticated live API data and every possible populated/error state remain
outside this emulation audit. No deployment or customer announcement was made.


### Continued responsive workflow checks — 2026-12-03

Follow-up to the all-section audit: **75 distinct checks now have passing latest
results** across desktop, touch-tablet and phone Chromium. This pass covers bar
placement/reload and failed preference synchronization; all 48 tree destinations;
branch retention across compaction/navigation/reload; quick preferences in short
landscape viewports, themes and language; shared directory/document/bank/notification
filters; recurrence creation, editing, confirmation, uncertain writes and permissions;
and tab keyboard navigation, resize, closing and reopening.

The failures inspected in this pass came from obsolete test expectations: removed
split menus/layout controls, hard-coded menu counts, old business-selector dimensions,
notifications changing from a table to a grouped list, stale empty-state wording,
and desktop density assumptions on touch tablets. Updated tests preserve functional
assertions and distinguish grouped headings from data records. Mobile navigation
checks explicitly target the sidebar toggle (the dismissing scrim has the same
accessible name), and dismiss an open modal sidebar before clicking the underlying
tab strip. No runtime application, backend, permission or destination changes were
needed. This is test maintenance, so no additional customer announcement was created.

Evidence: production build/typecheck passed through the responsive Playwright config.
The 75-test run passed 73 with two test-assumption failures; corrected column-filter
checks then passed 9/9 and branch-state checks passed 3/3. Latest outcomes therefore
cover all 75, with no remaining failures in this selected set. Reports:
`/tmp/hexora-continued-75.json`, `/tmp/hexora-continued-columns.json`,
`/tmp/hexora-continued-income.json`; logs use the corresponding `.log` paths
(the 75-test log is `/tmp/hexora-continued-final.log`). Persistent results are in
`docs/responsive-audit-results.json` under `continued_workflow_audit`.

This clears 17 additional failures from the original exploratory suite.
**61 earlier workflow failures have not been recertified**, principally document
editing, proposals, other income workflows, settings/premium, sending, workers and
workspace modules. The original 871/90/5 baseline and earlier 57-check responsive
result remain historical evidence, not a clean full-suite claim. Physical devices,
WebKit/Safari and live authenticated API validation remain outstanding. Not deployed.


### Settings, Premium and sending follow-up — 2026-12-03

Latest results pass all **21 selected checks** across desktop, touch-tablet and
phone Chromium (includes three quick-preference checks repeated from the previous
pass). Production build/typecheck passed. Settings now verifies explicit business
selection, the shared preference buttons, synchronization with quick preferences,
retention across tabs/reload, EN/ES and dark mode, and business isolation. Only the
two requested preference writes are permitted; no business-data writes occur.

Premium checks use its current My plan/Features tabs and labels, preserve recorded
prices and flag-based access checks, verify isolation after business switching,
and dismiss the saved expanded sidebar before interacting with the covered mobile
workspace. Unauthorized direct access remains denied. Sending uses a valid three-page
PDF fixture and the shared viewer: canvas rendering and original download bytes
are checked, preview/download perform no send, invalid PDFs show retry, confirmation
sends exactly once, uncertain outcomes block resubmission, and denied users cannot
send. Mail writes remain mocked; no real messages were sent.

No application change was needed: the inspected failures reflected obsolete UI and
fixture assumptions. The final 21-check run passed 20 with the mobile Premium menu
interaction unresolved; the corrected Premium suite then passed 6/6. Reports:
`/tmp/hexora-next-21.json`, `/tmp/hexora-next-premium.json`; logs:
`/tmp/hexora-next-final.log`, `/tmp/hexora-next-premium.log`. Persistent latest
outcomes are in `docs/responsive-audit-results.json` under
`settings_premium_sending_audit`. An earlier overlapping runner was rejected for
port use and invalidated trace artifacts; it is not used as final evidence.

This clears 9 more original exploratory failures, leaving **52 not yet
recertified**. Those include document/proposal editing, other income workflows,
workers and workspace checks. This is not a full-suite or physical-device sign-off.
No deployment or customer announcement; existing draft verification notes updated.


### Authorized responsive release — 2026-12-03

The user's explicit deployment request was completed using the existing
`npm run deploy:web -- --yes` script from a frozen source copy. React is live at
https://hexora.dev/hexora/ as `hexora-react-20261203T094459Z-p3cCBBtz`.
Flutter remains available at https://hexora.dev/hexora-flutter/ (HTTP 200).
The source manifest matched the working source at release verification; no
source changes were omitted between the frozen copy and activation.

Release gates: 227 unit tests passed (one existing skip), production typecheck/build
passed, and 64 browser checks passed with two desktop-only cases skipped on touch
profiles. The browser build used the actual `/hexora/` production base path.
All 48 registered sections were swept at 320/390/768/1024/1440px under desktop,
touch-tablet and phone Chromium profiles; document/PDF, permissions and bar placement
checks also passed. After activation, five additional public-site sweeps passed,
covering all 48 sections at those widths in desktop Chromium. Public HTML, entry JS,
CSS and cleanup-worker bytes exactly matched the deployed artifacts. The initial
local preview attempts needed a free port and production base-path configuration;
they made no server changes and are not counted as test passes.

The live sweeps loaded production assets while mocking business API data. They
made no customer-data or messaging writes and do not certify every populated live
workflow, physical devices or Safari/WebKit. The 52 historical workflow checks
still awaiting recertification remain tracked; deployment does not clear them.
Existing users receive the new entry on reload; nginx serves that entry without
caching. Older hashed assets are retained for already-open tabs.

Artifacts: `/tmp/hexora-release-responsive-7d8hma04`,
`/tmp/hexora-release-source-manifest.json`,
`/tmp/hexora-release-responsive-results.json`,
`/tmp/hexora-live-responsive-results.json`,
`/tmp/hexora-public-release-check.json`, and
`/tmp/hexora-responsive-production-deploy.log`.
The activation script preserved the previous release and nginx backup at
`/etc/nginx/hexora.before-hexora-react-20261203T094459Z-p3cCBBtz.conf`;
the deployment log contains its rollback command. Source-level release notes
remain draft; deployment authorization did not publish an announcement.

## Production PDF worker MIME mismatch — 2026-12-03

Read-only public checks confirmed the deployed renderer references
/hexora/assets/pdf.worker.min-CIqJB0yW.mjs. Its response is HTTP 200 with
Content-Type: application/octet-stream, whereas deployed .js assets return
application/javascript. Browsers reject that MIME type for module workers; Vite's
local server supplies the correct type, masking this production-only failure.

The viewer now imports the PDF.js worker with ?worker&url so Vite bundles it as
hashed .js. Build validation requires that artifact; activation verifies both
worker bytes and JavaScript MIME type and uses the existing rollback on failure.
No nginx or production files were changed. Previously open tabs still reference
the old worker and will need a reload after deployment.

Validation: full build/typecheck with VITE_BASE_PATH=/hexora/ passed. All 16
existing desktop/mobile document-detail/PDF fixture browser checks passed against
the isolated production bundle (actual three-page PDF rendering, zoom, navigation,
expansion, downloads, errors and permissions). Both deployment scripts passed
bash syntax checks. Live customer PDF validation remains pending deployment.

## Recurring-invoice details refinement — 2026-12-03

The existing recurrence dialog now prioritizes its name, customer/status and a
compact amount/next-issue/end summary. Rule fields use a responsive information
grid, localized calendar dates and natural frequency labels. Shared row actions
keep pause/resume/removal available inside the native modal, with keyboard focus
and existing confirmations preserved. Manual generation explains its scheduling
consequence before the existing confirmation. Desktop uses a centered dialog;
phones use a full-screen sheet with scrolling tabs and content. API calls, server
amounts, permissions and recurrence mutations are unchanged.

Validation: production build/typecheck, 8 recurrence unit checks and all 36
desktop/mobile recurrence browser checks passed. The browser suite uses fixture
data; responsive checks covered 320/768/1440px, keyboard menu dismissal/focus,
manual-generation cancellation, and existing mutation/permission safeguards.
Light desktop/mobile and dark mobile screenshots were visually inspected. This
does not certify live customer workflows or physical devices. Not deployed.

Artifacts: `/tmp/hexora-recurrence-detail-results` and
`/tmp/hexora-recurrence-detail-build.log`. Pending bilingual release notes remain
in `release-notes/react-web-preview.md` under `react-web-preview`.

### Invoice compact date filters

Shared `DateRangeFilter` accepts inclusive ISO calendar-date bounds, without API or
module dependencies. Invoices reuse existing search/payment/date predicates and
scoped workspace state. Presets use local dates and Monday-based weeks. Native modal
dialog supplies focus containment/Escape and trigger focus is restored; phone layout
uses a bottom sheet. Toolbar reset includes column filters while retaining the chosen
Issued/Drafts tab. Other listing screens are unchanged. Fixture validation and live
validation are distinct; live authenticated checks remain pending.

Validation: initial build/typecheck passed; final Vite bundle, four calendar-boundary unit tests and twelve browser fixture checks passed (320, 390, 768 and 1440px; desktop/touch emulation, English/Spanish, invalid ranges). Screenshots reviewed at desktop and 320px including the Spanish sheet. Final full typecheck is blocked by concurrent unrelated client/expense listing edits. No live authenticated or real-device validation performed.

### Compact global navigation

Shared desktop chrome tokens now specify a 48px utility bar, 38px company selector
and 36px workspace tab strip. Fine-pointer desktop uses 30px rounded-square business
photos with centered cover cropping, a 28px logo and 32px circular user avatar.
Company name precedes its secondary label. Coarse-pointer and narrow-screen control
sizes are preserved. IdentityAvatar exposes explicit business/person shape roles;
no stored image or navigation route changes were made.

Validation: full build/typecheck and 10 desktop/mobile fixture checks passed;
bar-placement checks were also rerun with a wide source image to verify 30px square
cover rendering. Coverage includes sidebar expansion, top/bottom placement, persisted
preferences, keyboard access, workspace tabs, themes and popover bounds. Desktop
48px + 36px geometry is asserted. Real-device/live authenticated checks remain pending.

## Compact proposal template editor — 2026-12-03

Template and proposal editors (ProposalWorkspace / ProposalContentFields) now use
less vertical space without changing stored data, variables, preview or PDF logic:

- **Template catalogue dialog**: the always-open recommended list and the separate
  "Starter design" select were replaced by **Explorar plantillas / Browse templates**
  beside the base selector. The modal lists saved and recommended templates with
  descriptions, a quick preview and Use actions that call the same `choose` guard
  (dirty-draft confirmation, existing-proposal restriction). The heading's empty
  name now reads "Sin título / Untitled" so "Nueva plantilla" appears only once.
- **Configuration row**: name and watermark share an auto-fit grid (stacking below
  ~460px); the default-template checkbox moved into that row via `configExtra`.
- **Shared contextual toolbar**: new `components/rich-text/rich-text-editor.tsx`
  (`RichTextScope`, `RichTextToolbar`, `RichTextField`) replaces per-field toolbars
  for title, subtitle, introduction and section title/content. It formats only the
  focused field, keeps the selection (mousedown does not steal focus; the variable
  select restores the stored caret), disables unsupported actions (line break only
  for multi-line fields), adds Ctrl/⌘+B/I, marks the active field and is sticky
  within the content group. Below 600px line break moves to an overflow menu.
  Values remain the same Markdown markers in separate fields.
- **Auto-sizing fields** in one bordered group with dividers: titles start at one
  line, introduction/content at three, growing to a bounded maximum.
- **Preview**: split view and preview behaviour unchanged; on desktop the preview
  pane matches the editor pane height so its controls are no longer clipped by the
  footer. Narrow screens keep the Editor/Preview switch.

Validation: typecheck, 234 unit tests and 42 desktop/mobile proposal fixtures passed
(new: catalogue dialog/Escape/selection, disabled toolbar without focus, auto-grow,
variable insertion at caret in the active field, keyboard italic, same-row
name/watermark, no horizontal overflow). Desktop and mobile screenshots inspected.
No API, data or PDF changes; live validation pending.


### Unified compact search toolbars — 2026-12-03

Audited page-level search in React listings and contextual editors. Added
`CompactPageToolbar` with tabs/search/filters/secondary/primary slots, shared 38px
desktop controls and 44px touch targets. Narrow containers use one controlled
filter dialog with active counts and focus restoration; date ranges reuse the
existing apply/cancel control. Notes' rarely used column settings reuse RowActions.

Migrated invoice/receipt lists, both independent quotation/proposal lists, expenses,
clients, services, providers, workers/partners, bank transactions, notes, notifications,
calendar, invoices-by-client, recurring invoices/receipts, sending, mailbox/stationery,
business-chat and Telegram directories, map and business selection. Telegram's
shared page toolbar remains accessible when the mobile conversation hides its
directory, including account switching and explicit server refresh.

Contextual customer/member/document pickers retain their form/search scope. Document
save/send/review controls stay in their flows. No backend endpoint, financial
calculation, API payload, authorization guard or business isolation was changed.
Date selection now applies a range together. Existing financial date-boundary
conversion is retained. The permanent rule and adoption boundaries live in
`docs/design/compact-toolbars.md` and React/parent AGENTS.md.

Validation: 234 unit tests passed (one existing skipped test). Browser fixture
checks cover 14 page layouts at 320/390/768/1024/1440px with both sidebar states,
three theme tokens, filter-dialog keyboard cancellation/application/focus, scoped
search retention, export scope, permissions and populated actions. The final
regression batch passed 72 desktop checks and a focused mobile batch passed 10.
Additional mailbox/chat/receipt/client-document checks passed in the broader run.
Screenshots were reviewed for invoice and calendar layouts. These are
local simulated API checks, not real-device/live API or deployment validation.

### Full-height primary record workspaces

Primary invoices, receipts, budgets, proposals, expenses, clients, providers,
services, workers and recurring-document lists now opt into shared
TableWorkspaceLayout. Bank transactions opt in separately from import/analytics.
Activity/history tables remain embedded and contextual; no standalone activity-log
route currently exists. See docs/design/table-workspaces.md for the mandatory rule.

CSS bounds the hierarchy and scroller without navigation offsets. Native financial
tables retain shared column geometry and sticky headers/footers. A shared observer
only aligns a short table's existing footer within unused canvas; it does not set
page/table heights or stretch rows. Mobile/touch retains natural page scrolling.

Validation: 82 workflow/geometry fixture checks passed in the broad module run;
10 invoice-toolbar checks initially used obsolete selectors from the shared toolbar
migration and passed after updating them. Six additional registry-driven state
layout checks passed across phone/tablet/desktop, plus four short/long table geometry
checks rerun on the final layout. This is fixture evidence; live authenticated and
real-device validation remain pending.

Final toolbar checks: Telegram's consolidated toolbar stays mounted through list
loading/error states and remains above the mobile conversation. All 8 final Telegram
desktop/mobile cases passed against the production bundle. Across the task runs,
119 distinct browser fixture cases passed after updating tests to the new filter
locations. Production bundling passed. The final whole-workspace typecheck is
blocked by concurrent dashboard component prop mismatches in
`src/features/dashboard/home.tsx` (preview/loading props). The earlier concurrent
NavigationNode test error has since disappeared. No toolbar-change type errors
were reported; the unrelated dashboard files were not modified by this task.

## Home bank summary dashboard — 2026-12-03

Redesigned `HomeBanking` / `BankingOverview` (Home → Finance) without backend or
calculation changes. Data still comes from `fetchBankAnalytics` (all batches, fail
closed on any batch error). New pure module `features/dashboard/bank-dashboard-data.ts`
derives selection totals, coverage and buckets; `bank-evolution-chart.tsx` renders a
dependency-free SVG chart (no charting library is installed).

- **Toolbar** in the section header: period select (all imported years, each imported
  year, custom month range via two month inputs), refresh, **Use in assistant** (moved
  from the bottom) and an icon link to Bank. Period state is local and survives refreshes.
- **Period data**: year/range/quarterly/monthly views load `?year=` summaries per
  imported year with the same query key and function as the Bank analytics screen,
  so cache is shared. Any failed year shows an error; partial totals are never shown.
  Custom ranges are whole months (the summary API is monthly). "All years" monthly/
  quarterly views are disabled beyond 10 imported years to bound requests.
- **Accuracy**: months without a server row are gaps ("not counted as zero"), never
  zero; months after today are excluded; current/partly-selected periods carry `*`.
  Coverage line shows imported years/months; ranges beyond coverage show a note.
  Net movement copy states it is not accounting profit; volume is not a balance.
- **Chart**: grouped income/expense bars on one shared zero-based axis, net (negative
  bars below zero in the negative token) or count; tooltips with exact values; keyboard
  (focus, ←/→, Home/End, Esc); collapsible data table. Colours are dashboard-scoped
  tokens validated with the dataviz palette checker (light `#1760cf/#b9500b`, dark
  `#3b8ae6/#d06a26` vs `#192b40`); the previous blue/purple pair failed CVD separation.
- **Layout**: four KPI cards → two columns below 760px container width; 60/40 chart/
  supporting split → stacked below 900px; annual table hides volume/count columns when
  narrow; natural-height tables. Year rows set Bank's scoped `from`/`to` filters and
  open the Bank transactions view.
- The assistant snapshot now includes the selected period, totals and visible rows
  (still `source: bank_statement_analytics`) and follows period changes while active.

Validation: typecheck, 244 unit tests (6 new for periods/gaps/quarters/coverage) and
22 desktop/mobile Home browser fixtures (new: period filtering, keyboard tooltip,
missing-month gap, net copy, custom range KPIs, refresh retention, coverage note,
year → Bank). Desktop light, Spanish and mobile screenshots inspected. No live data.

Recurring receipts follow-up: the native fieldset's anonymous layout box collapsed
container-sized toolbar contents. A shared table-workspace-guard with an inner flex
body preserves disabled semantics and restores search/refresh. Build/typecheck and
eight EN/ES desktop/mobile fixture checks passed, including populated resize, sticky
header, pagination, search and pause/cancel confirmations. Live validation pending.

## Business profile, members and private documents — 2026-12-03

Settings now reuses the native Home BusinessProfile editor (identity/photo, fiscal
and contact data, document defaults and logo) rather than linking business editing
back to Flutter. Home and Settings share BusinessMembers and BusinessDocuments;
Home adds a scoped Members section and its global Members shortcut opens it.

Audited Flutter settings_members_section and its actions, RolePolicy,
GroupApiClient, InvitationApiClient, PrivateDocumentsApi and the private-document
vault/upload forms. Members use scoped member metadata/profiles and invitations,
with search, status filtering, role hierarchy, explicit invitations, resend/revoke,
role updates and member removal. Private documents use existing list and multipart
upload/replace endpoints, metadata PATCH, delete and temporary file-download URLs.
Categories, review status, expiry, tags and counterparties retain wire values.
The supported PDF/JPG/PNG/WebP types and 20 MB limit match Flutter. Blob previews
are disposed, downloads omit app credentials, writes retain confirmation and
uncertain-outcome protections, and drafts/filters are isolated by user/business.

Primary lists fill desktop available height through shared layout primitives;
opening an inline editor restores natural page scrolling. Narrow screens retain
natural scrolling and horizontally scrollable tables. Existing profile workflows
remain shared and unchanged. Flutter and production are unchanged by this increment.

Coverage is fixture-based; authenticated permissions, Azure file delivery/CORS and
actual invitation delivery require live validation. Full settings parity is not
claimed: invitation audit/share-link UI, custom role-definition descriptions,
user-directory invitation search and business deletion remain Flutter workflows.

Validation for this increment: build/typecheck, 10 contract/profile unit tests and
36 production-bundle desktop/mobile browser checks passed. New checks cover native
Settings/global shortcut entry, document search/edit/upload, preserved filters,
320/768/1440px overflow, role updates, confirmed invitations, restricted access,
delete cancellation and uncertain writes. Existing profile regressions cover
Spanish/dark layouts, business switching, fiscal drafts and uploads. Preview,
replacement, resend/revoke and actual delivery remain source-audited workflows,
not verified live actions.

## Invoice Vincular workflow — 2026-12-03

Replaces the invoice-detail Link tab's Flutter handoff. Audited Flutter's
InvoiceBankLinkPanel, invoice detail banking entitlement check, InvoicesApi
suggestPaymentLinks and StatementsApi fetchStatementEntries/linkInvoice contracts.
Receipt/quotation linking is not inferred from the invoice API and retains its
existing handoff.

Native suggestions query the same scoped invoice link-suggestions endpoint and
reuse BankMatches for authoritative transaction match review, combinations,
confidence/difference warnings and confirmation. Invoice-side match lists exclude
suggestions without the current invoice. Suggested transactions need not occur on
the first manual page; no invented transaction amount is used. Manual selection
uses the existing 50-row bank pagination/search contract and permits only positive,
unlinked entries, including legacy link aliases. Page-local eligibility is explicit.

Both entry points now share linkBankInvoices and the existing reconciliation POST.
Manual entries are rechecked before writes; invoice identity/business/issued status
are freshly validated. Owner/admin/co-admin and premium banking access remain
required. Confirmation precedes persistence; server calculations remain unchanged.
Scoped query invalidation refreshes invoice details, lists and banking. Duplicate
submissions and uncertain outcomes stay blocked; reconciliation review is explicit.
Requests cancel on unmount/scope changes; drawer navigation/tabs lock during writes.
No deployment or live business writes were performed.

Validation: build/typecheck and 9 invoice-link/bank unit tests passed. All 46
production-bundle desktop/mobile document-detail, bank and bank-action browser
checks passed, including 10 new linking checks. The final uncertain-error wording
was rechecked on desktop/mobile (2 passing checks). Coverage includes manual and
suggested writes, confirmation cancellation, stale selection rejection, entitlement
checks, unrelated suggestion exclusion and uncertain-write locking. Screenshots
were reviewed at desktop/phone widths. Live reconciliation remains unverified.


### Configurable global sidebar accordion — 2026-12-03

The shared navigation renderer now applies default-on sibling collapse to main
categories, root modules within each category and nested groups. Descendant state,
active routes, workspace tabs, permissions and business-scoped expansion remain
intact. Switching tabs reveals the active path; Calendar remains under Gestión.
Settings and quick preferences expose an English/Spanish automatic-collapse
switch. Persistence is user-scoped browser storage through the preferences hook;
no backend schema or undocumented preference field was introduced. Category
headers use neutral theme surfaces and preserve mobile touch targets.

Validation: production build and 9 navigation model checks passed; desktop/mobile
fixtures cover category/nested accordion, opt-out, reload, tab reveal and Calendar.
Live authenticated validation remains pending. No production deployment.

Final accordion verification: 21 desktop/mobile browser checks passed; the desktop-only scroll-restoration check is intentionally skipped on mobile. The mobile preference test closes the navigation drawer before interacting with Settings.

## Calendar and map contextual AI planning — 2026-12-03

Audit: Flutter `main_calendar_view.dart`, `insights_chat_runtime.dart`,
`ClientMapScreen`/`business_routes_view.dart`, `InsightsApi` and the existing React
`CalendarPlanning`/general `AiChat` were inspected. The Flutter map module owns
client locations/manual routes; event and route AI proposals use the shared
Insights event pipeline. React previously exposed only the last calendar planning
request/proposal and no map planning entry. General Insights conversations remain
separate; this increment migrates contextual event/visit/route planning, not the
map's unrelated manual-route and tracking tools.

React now shares the contextual chat between Calendar → Plan with AI and Map →
Plan with AI. The calendar date and optional selected map client label/id are
visible context; explicit instructions override contextual defaults. Follow-up
turns and the latest reviewable proposal survive view/workspace switches through
scoped cache keys including source/date. Map prompt/view/date and calendar prompt
remain independently scoped. Conversations are explicitly temporary; no claim of
server history or voice input is made.

Shared composer supports Enter/Shift+Enter, pending/disabled/error states and
retains failed text. Conversation prose uses the workspace canvas; structured
proposals use functional surfaces. Desktop chat/review columns stack on narrow
screens. Map proposals can open the same calendar editor and mark the originating
map cache applied after confirmation. Existing route map, reorder, recalculation
and confirmation flows remain intact. Aborted previews cannot replace current
state; uncertain writes retain duplicate-action locks across view switches. A new
conversation after an uncertain result asks the user to check the calendar first.

Backend audit: `routes/insights/insightsRoutes.js`,
`middleware/requireInsightsAdminAccess.js`, and `controllers/insights/eventAssistant.js`.
The same preview/confirm/route endpoints and server group isolation are retained;
owner/admin/co-admin plus AI feature checks remain in the frontend. No backend or
Flutter runtime code changed. No live business writes or deployment performed.


## Maximum available workspace utilisation — 2026-12-03

Shared `components/workspace-layout.css` extends the existing shell sizing chain.
Document, expense and proposal editors, document AI, calendar, map, communication,
recurrence, invoice sending and client-document workspaces inherit available desktop
space instead of subtracting guessed viewport offsets. Forms keep compact controls;
short pages and touch workflows preserve natural scrolling. Existing bounded table,
Telegram and assistant primitives remain in use. No APIs, calculations, permissions
or workflow transitions were changed. See `workspace-layout.md` for adoption and
intentional overlay/content-size exceptions. Parent/frontend AGENTS and the existing
surface design system now make this a permanent rule.

Validation used an isolated production build and mocked desktop/mobile browser
fixtures. TypeScript and Vite passed (existing large-chunk warnings remain). The broad
sweep passed 245 checks with 3 intentional skips; two mobile test interactions needed
updating for existing grouped navigation and filter dialogs. A final geometry/map
rerun passed all 8 checks, including resized editors, sidebar expansion, AI composer
and bottom action alignment. The invoice AI screenshot was visually inspected.

The original full sweep also exposed 14 document-workflow fixture failures across
both projects: save-draft enabled expectations, obsolete field/step assumptions and
service-date inheritance. Representative cases reproduce with the shared layout
stylesheet disabled. Those business-behavior issues are outside this layout change;
the broader sweep excluded those cases rather than claiming they pass. Filter-dialog
fixtures now close the modal before interacting with the underlying page.

Live-account integrations, physical-device keyboard behaviour and exhaustive custom
theme/zoom combinations are not certified by these fixtures. No production deployment.
Pending bilingual draft: `release-notes/maximum-workspace-utilisation.md` in the parent
repository, announcement key `maximum-workspace-utilisation`.

Validation for contextual planning: TypeScript and production bundle passed; 262
unit tests passed (one existing skip), and 24 desktop/mobile browser fixtures
passed. Coverage includes follow-ups, failed-text recovery, role/Premium denial,
selected context, confirmation cancellation/success, route reorder/confirm,
map-to-calendar editing and originating-cache completion, uncertain-write locks,
and Spanish dark mode at 320px. Desktop/mobile screenshots were reviewed locally.
Azure/provider responses and live business workflows remain unverified.

Final latest-build coverage: 33 focused checks passed for client documents, maps,
notifications, sending and the registry-driven table layouts. One desktop client
filter test needed to wait for the lazy page before deciding whether its mobile
filter dialog existed; after that fixture correction both desktop/mobile cases
passed (2/2). Thus every case in that focused set passed, across the main run and
its targeted rerun. Geometry/map confirmation also passed 8/8 against the latest
bundle. This does not resolve or conceal the separately documented document cases.


### Home dashboard density and hierarchy — 2026-12-03

Replaced the stretching Home grid with a flexible column and guarded shared internal
tablists against workspace height growth. Added semantic KPI presentation, explicit
partial-payment wording and a native count-distribution meter; preserved the
invoiceCounts calculation and existing API/query scope. Compact agenda empty state,
event status, recent document icons/status, primary creation styling and six curated
tool shortcuts reuse existing actions. No new workspace tab, saved tool preference,
backend endpoint or invented financial/usage history. Bank time-series charts remain
in Finance. Build and 6 focused unit tests passed; live validation remains pending.

Final Home redesign verification: 24 desktop/mobile browser fixture checks passed, including 38px desktop tabs, four-column KPIs, exact payment counts, internal-tab retention, permissions, business switching and narrow-screen overflow. Production build and 6 focused unit tests passed. Live authenticated validation remains pending.


### Home Agenda daily operations — 2026-12-03

The existing HomeAgenda and HomeWorkInfo retain their APIs and internal-tab mounts.
A container-responsive 65/35 layout stacks below 760px of available content width.
Natural-height date controls keep the native date picker, week movement and Today;
current/selected dates have distinct indicators. Counts use successful authorized
queries only; today is unavailable when outside the loaded range. Upcoming counts
cover loaded future events excluding the selected day's rows; the list previews
four and discloses its date range. Pending tasks precede upcoming events.

Shared newEventDraft extracts the calendar's existing initialization unchanged.
The permission-guarded Home action opens that editor for the selected date and
resumes any existing draft without replacing it. No create/save API is called.
Task startDate is not treated as a deadline, and completion remains in Calendar.
Loaded task contracts provide customer/service IDs, not display names; no guessed
names or extra directory fetches are introduced. Working hours emphasize the stored
hours with secondary timezone; weather uses existing location/forecast and a link
to the existing profile configuration when missing.

Validation: build, 11 focused unit tests and 24 desktop/mobile browser fixtures
passed; live authenticated and physical-device validation remain pending.

# Banking navigation responsiveness — pending runtime validation

Analytics statistics are memoized by the query result; scoped summary and transaction
queries have a 30-second freshness window. Explicit Refresh and banking mutations
retain cache invalidation. Reopening the already active workspace destination avoids
a redundant store update and persistence write. No browser tests or timing measurements
were run on the VM; runtime performance remains unverified.


### Global motion validation — 2026-12-03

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


### Business document design in React Preferences

Preferences now exposes the existing business billing-profile editor directly on
its Documents tab, sharing the same draft, permissions, save and PDF-preview
workflow as Business Profile. Layout, accent color, font and scale remain shared
across invoices, receipts and quotations; no personal overrides or backend changes
were added. Historical PDFs remain unchanged.

TypeScript, production build and 271 unit checks passed (one skip). Six targeted
desktop/mobile browser checks cover save/reload, failed preview without mutation,
billing access, and Spanish dark mode at 320px. Broader profile suite: 35/38 passed;
two image-upload cases passed on isolated rerun. The separate toast-injection
check still fails on desktop and mobile; this Preferences change does not modify
the notification implementation. Live authenticated validation and deployment
remain pending.


### Compact mobile shell and workflows

Shared mobile navigation now removes the reserved icon rail below 701px, uses a
52px top company row with expandable secondary controls, a native modal tree
drawer, and the existing workspace history for switching/closing/reopening. Desktop
preferences are preserved separately. Shared ResponsiveStepper adopts document,
expense and recurrence navigation while retaining original validation. Financial
forms scroll above their compact footer. Proposal editor tabs remain independent.
See `docs/design/mobile-navigation.md` for the permanent contract.

TypeScript, production build and 274 unit tests passed (one skip). Desktop tree /
document review regressions: 20 passed. Six phone widths passed shell tests; the
touch-emulation registry and shell run passed all 11 cases. Populated financial
editor checks include unsaved invoice retention, receipts/quotations and reduced
viewport height. Expense tests cover explicit saving and uncertain-write recovery.
These are local browser fixtures, not a physical keyboard, live API or deployment
verification. The registry audit covers empty/error screens, not every populated
module workflow. No backend changes or deployment performed.

### Integration of template/conversion commit 8c51a10b

Applied the four React feature-file changes from `8c51a10b` on
`codex/member-flow-completion`, plus its required shared composer/dictation dependency
from `034bab20`. This is a working-tree integration, not a merge of the entire
branch. At this initial step, member, calendar, map and document changes in that
preceding commit were excluded; the later 034bab20 integration below supersedes that boundary. Existing local mobile, motion, notification and download work
is preserved, including the composer's toast-avoid marker.

Includes cancellable template selection, source-qualified async catalogue previews,
AI edit-conflict confirmation and cancellation, shared optional dictation, scoped
conversion response validation, new/recovered draft messaging, filtered-selection
retention and uncertain-timeout guards. No backend or Flutter changes. Cross-session
conversion atomicity remains a backend concern; real microphone capture and live
conversion/save/PDF verification remain pending. Local tests recorded in the existing
react-web-preview release-note draft. Not deployed.

Local integration verification: TypeScript/build and 274 unit tests passed (one
skip); 28 targeted desktop/mobile template/conversion checks passed. Shared chat:
20 passed, two skipped, and two existing toast-injection checks fail to render a
notification. Mocked speech recognition covers preserving typed text and requiring
explicit send; this does not verify physical microphone/browser service support.

## Member administration follow-up — 2026-12-03

Members and invitations use independent business/user-scoped queries with retries.
Membership metadata must match the requested business; missing profile rows remain
visible as fallback identities. Member and invitation role editing uses an explicit
form, existing rank rules and confirmation. Actions use shared compact row menus.
Invitation creation validates email and known duplicates before submission. Confirmed
email delivery failure is a warning with query invalidation, not an uncertain write;
unknown write outcomes still block duplicates until explicit review of both lists.
Pending/expired invitations can be resent; expired invitations can also be revoked.
Search normalizes accents; state messages and dismissible toasts are EN/ES.

Validation: TypeScript and the production build passed. No VM tests or live membership/email mutations ran.
Browser layout, keyboard/focus behavior and authenticated end-to-end flows remain
pending; this is not a claim of runtime or delivery verification.

## Home Finance detail follow-up

- Reuses invoice and expense summary APIs with business-scoped queries and response validation; no financial records or backend calculations changed.
- Adds month selection, refresh, counts, taxable bases, taxes, document averages, discrepancy notices and navigation shortcuts.
- TypeScript and production build passed. No VM tests performed; browser and authenticated API validation pending. Local implementation, not deployed.

## Document AI acceptance/review follow-up

Source audit fixed pending-proposal bypass, applied-proposal preview baseline and issued-document navigation to the reason field. Shared changes cover invoice, receipt and quotation editors. TypeScript/build passed; no VM tests or live writes. Browser scenarios pending: apply → review → save/reopen; apply/edit → review → save; stale proposal → discard; issued edit → review/reason → save.

## Company documents follow-up

Audited upload/list/update/file replacement/delete contracts and owner/admin/co-admin access parity. Fixed stale preview selection/scope handling, download naming, validation before writes, date timezone stability, file selection reset/removal and notification/empty/permission states. No backend changes or live file mutations. TypeScript/build validation; authenticated browser and Azure CORS/upload/download checks remain pending.

## Calendar reliability audit follow-up

Reviewed calendar permission/data queries, pagination, event save/review, completion/evidence gating, assignment option loading and completion/reopen endpoint contracts. Fixed permission/error gating, out-of-range list pages, scope-sensitive success callbacks and uncertain event resubmission. Existing reopen uses status then done endpoints because the server stores status and isDone separately; unchanged. No live events, notifications or VM tests. Authenticated browser validation remains pending.

## Map follow-up

Reviewed location-list endpoint, coordinate contracts, map token lifecycle, marker selection and contextual planning. Fixed business selection isolation, permission recovery, accent search, date validation, failed-refresh planning context and marker/theme accessibility. No live writes or VM tests. TypeScript/build checks; browser/WebGL, Azure maps and authenticated planning remain unverified in this task.

## AI microphone follow-up

Shared browser speech-recognition hook/control added to General AI, Calendar/Map planning and invoice/receipt/quotation AI chats. Transcript-only, explicit send, scope/context cleanup, typed/external-edit protection and length limits. Unsupported browsers retain typed input. TypeScript/build checks only; no VM tests, microphone capture or live AI actions. Device/browser verification pending. Flutter microphone unchanged.

## Integration of remaining 034bab20 changes — 2026-12-03

Applied the remaining frontend changes from `034bab20` into the current working
branch, retaining the later template/conversion fixes from `8c51a10b` and local
mobile, motion, notification and download work. The upstream validation statements
above describe the source commit; the local verification below supersedes them.

Member/document feedback uses the existing global toast runtime instead of adding
another module-specific fixed toast. Persistent inline recovery messages and
uncertain-write locks remain. Mobile document forms now retain their available
height in AI mode. Removed unused inline-size containment from the invoice AI grid:
it suppressed the conversation's rendered box after the pending-proposal banner
was inserted; desktop and mobile attachment/proposal/save checks cover this case.

Backend `origin/main` was fetched and verified at `f7ee001`. Its invoice AI route
supports an unsaved, permission-checked business/client context; private team notes
have type/length validation and draft persistence. The three changed JavaScript
files passed syntax checks. No backend working-tree changes, live writes, restart
or deployment were performed.

Local TypeScript and production build checks passed, as did 274 unit tests (one
skipped). Browser checks exercised members/documents, Home Finance, calendar/map,
review/payment, template/conversion and mocked dictation on desktop/mobile.
Fixtures were aligned with business-scoped metadata, updated row menus and the
mobile workspace switcher; animated dialog assertions wait for completion.
Mocked microphone checks cover preserved typed text, explicit send, permission
denial and ignoring late speech after manual editing. Physical microphone capture,
real browser recognition services, Azure tiles/storage and authenticated live
mutations remain unverified. Local integration is uncommitted and not deployed.

Browser verification detail: the 60-case screen audit and 88-case desktop/mobile
workflow audit initially exposed stale fixtures/selectors and the invoice AI layout
conflicts described above. All failed cases subsequently passed targeted reruns:
50 screen checks (48 initially, then the two member cases), 16 workflow checks
(14 initially, then both seven-workflow cases), and four invoice AI cases across
desktop/mobile. The ten screen cases outside the 50-case rerun had already passed.
No claim is made that the entire repository browser suite is green; the earlier
unrelated dynamic toast-injection failures remain outside this integration audit.

## Invoice creation stepper — 2026-12-03

Invoice-only adoption of the presentation component `WorkflowStepper` replaces its
legacy step sidebar. Connected numbered/checkmarked steps, localized progress,
truncated client context, nested icon-based Manual/AI/JSON methods and a separated
bottom back action reuse theme/motion tokens. ResponsiveStepper accepts an optional
localized progress label; other callers retain their existing rendering. The mobile
mode toolbar remains accessible when workflow navigation is collapsed. No endpoint,
validation, step callback, draft mutation or leave-guard logic was changed. Receipts,
quotations and expenses are not restyled.

Production TypeScript/Vite build passed (existing chunk-size warnings). 21 document
editor/totals/edit unit tests and 20 desktop/mobile editor browser checks passed.
Four additional fixture checks passed for method and typed AI draft retention,
Spanish dark mode and reduced motion. Existing manual-line fixtures now select
Manual explicitly because the current editor defaults to AI. Screenshots reviewed
on desktop/mobile; no regressions found within this coverage. Physical keyboard,
screen-reader and live-account validation remain pending. No deployment/publication.
Pending draft: parent `release-notes/invoice-creation-stepper.md`, key
`invoice-creation-stepper`.

## Invoice AI conversation and proposal workspace — 2026-12-03

Invoice mode controls now live only under Lines in WorkflowStepper, including mobile.
The AI workspace uses equal desktop panels and stacked mobile panels, with a mobile
review shortcut. Pending state and confirmed discard are inside the proposal panel;
manual/JSON show only a compact link back to a pending proposal. The proposal shows
actual structured rows (table at wider panel widths, stacked cells when narrow),
preserved informational blocks/order/dates, units, prices, VAT, retained discounts
and line totals. The existing calculator exposes its own adjusted VAT buckets and
invoice discount; no second calculation implementation or save payload was added.
Proposal content scrolls independently from the bottom actions. The functional
preview explicitly stretches to avoid generic card alignment collapsing its body.

Apply and continue uses the existing confirmed application and validates the latest
editor state with documentPayload before entering Review. Apply and edit opens the
existing Manual editor. Discard confirms and leaves edited lines intact. No save,
issue or send is triggered by these actions. Receipts/quotations retain their modes
and application behavior. Voice, attachment and existing saved-draft PDF controls
remain intact; PDF rendering is inside the proposal scroller.

Validation: production typecheck/build, 26 document/calculation unit checks and 14
focused desktop/mobile browser checks passed. Additional latest-build checks cover
actual visible proposal content (not just DOM presence), mobile review shortcut,
long-content actions, cancelled confirmations, updated proposals, confirmed discard
and Review navigation without writes. Screenshots reviewed. Live-account/device
validation remains pending; no deployment. Existing unrelated document suite
limitations remain recorded in earlier audit sections.

Contract limits: new invoice AI response rows do not expose discount fields;
existing row discounts are retained by the existing proposal mapper. Withholdings
and other taxes are absent from this draft calculator. Do not invent such values
or claim broader fiscal parity. Pending release notes reuse the existing parent
`release-notes/invoice-ai-live-preview.md` draft/key; older PDF-specific claims in
that draft are not certified by this task.

## Save draft before invoice Review — 2026-12-03

Continue from Lines now intercepts entry into Review for new/dirty invoice drafts.
The native confirmation explains that the PDF requires saving, then the existing
save routine validates, saves and reloads the authoritative document before moving
to step 4. Cancel/error remains on Lines; no issue/send endpoint is invoked. The
sidebar Review entry and AI Apply and continue share the gate. This supersedes the
previous no-save behavior of AI Apply and continue: application still confirms
separately, and saving needs its own explicit preview confirmation. Clean saved
drafts enter directly. Issued-document review retains its existing change-reason
and explicit save workflow; receipt/quotation flows are unchanged.

Production build/typecheck and 4 desktop/mobile browser cases passed: manual cancel,
failed save and successful save, plus AI proposal application through the new gate.
No deployment; release draft remains `release-notes/invoice-ai-live-preview.md`.

## Invoice draft session and mobile review — 2026-12-03

The existing scoped editor store now compares editable content against its clean
snapshot, retains the original ID and lifecycle across steps, and merges form
callbacks into the latest session. Unchanged drafts navigate without another
save; updates use the existing draft endpoint. Reverting values restores saved
status. First-save, issued-document and issuance confirmations remain explicit;
busy/uncertain protections and authoritative reloads remain in place.

Review caches PDFs by scoped server revision, hides stale content while dirty,
and protects against delayed older responses. Shared mobile confirmations are
centered and scroll-safe; proposal monetary rows align without wrapping, units
are localized, the footer is contextual, and PDF controls fit one row with
secondary actions in overflow. Review panes consume available editor height.
No API, database, fiscal-calculation or Flutter runtime changes.

Verification: production build/typecheck, 50 unit checks, and 119 desktop/mobile
Chromium fixture checks passed. One desktop-only check was intentionally skipped
in the mobile project. Two additional focused runs verified PDF/footer bounds at
320/360/375/390/414/430px. Coverage includes five unchanged review round trips,
same-ID updates, reverted values, failure/uncertain-write retention, duplicate
submission guards, delayed PDF responses, AI confirmations, groups, issued edits,
permissions and shared PDF download/navigation/expansion. Light mobile review/PDF,
centered dialogs and Spanish dark proposals were visually inspected.

No live customer writes, deployment or announcement publication. Physical-device,
Safari, native printing and live template checks remain pending. Session drafts
are still in memory, not browser-reload or cross-device recovery. Detailed report:
`docs/invoice-draft-session.md`. Draft: `../release-notes/invoice-draft-session.md`
(`invoice-draft-session`). Artifacts: `/tmp/hexora-invoice-session-results` and
`/tmp/hexora-invoice-session-layout-results`.

## Client editing from the list — 2026-12-04

The Clients detail panel now opens a native React editor for name/contact, billing,
active status, document capabilities/default, PDF alias/prefix and standard
classification. The existing creator and client contract validation are reused;
unknown metadata, legacy classifications, images and locations are never sent back
by the editor. Photo/location editing remains available through the Flutter link.

Audited Flutter `services/clients/client_api.dart` and the add-client controller,
plus the deployed backend `routes/clients/clientRoutes.js` and
`services/client/clientService.js` read-only. Uses GET/PATCH `/clients/:id` with
identity/business checks; no endpoint, backend or database modifications. PATCH
sends only changed fields. Contact clearing uses empty strings (backend null
means preserve); billing clearing uses explicit null in the merged billing patch.
Fiscal completeness remains an issuance requirement. The existing React
canManageBilling write gate is retained, independently of server authorization.

Scoped `incomeDrafts` retain edits and uncertain-write locks. Shared confirmations
protect discard/reload, and the shared toast announces server-confirmed saves.
Preflight GET detects changed editable values/revisions and avoids stale updates;
this is not an atomic concurrency guarantee. Network/408/5xx or malformed write
responses lock repeat saves until explicit server reload. Known rejection preserves
input for retry. The native modal retains keyboard focus, uses shared surfaces,
scrolls content above the actions, and becomes full-screen on phones.

Verification: build/TypeScript, 284 unit passes (one optional backend test skipped),
and 30 desktop/mobile creation/editing browser passes. New edit checks capture
uncaught runtime errors and cover 320/360/375/390/414/430px, Spanish/dark theme,
identity mismatches, permissions, draft preservation, duplicates, server conflicts
and failure recovery. Two existing creation tests were updated to use the current
mobile workspace switcher and utility menu. Fixture coverage only; no live business
write, physical device or Safari verification. Pending deployment.
Release draft: `../release-notes/react-client-editing.md`.

## Issued-invoice editing completion — 2026-12-04

The existing row-menu/detail Edit action now reaches a more complete standard
issued-invoice flow. Audited Flutter's invoice editor controller/view and the
production `updateIssuedInvoice` handler read-only. No backend changes were made.
Historical invoices containing plain lines instead of blocks now load in position
order, matching Flutter's fallback. Source records remain intact; lines are sent
as blocks only when explicitly edited. Existing special-type/evidence exclusions
remain, with the current Flutter handoff rather than unsafe conversion.

Client and issuer fiscal snapshots are editable in Client/Review. The fields match
Flutter's issued billing form, preserve other snapshot fields and never PATCH a
client/business record. Client selection is enabled for issued invoices; a changed
client ID is sent through `/invoices/:id/issued`, where the server validates group
and document eligibility and rebuilds the client snapshot. Fiscal client changes
are disabled during reassignment because that same write ignores clientSnapshot;
users can correct the new invoice snapshot after saving. Numbering, appearance,
server date/order constraints, version history and payment logic stay server-owned.

The native required reason field previously prevented submitting Continue to reach
Review. It is now natively required at Review; payload validation still requires it
for every issued save, including direct line-editor saves. Existing confirmation,
conflict checks and uncertain-write recovery remain. Snapshot changes now take part
in revision checks, and asynchronous editor-switch confirmation rechecks scope and
state before replacing a draft.

Validation: production build and TypeScript passed; 287 unit tests passed (one
optional backend test skipped). 69 desktop/mobile browser cases passed (one
layout case intentionally skipped on mobile). New cases cover the row-menu entry,
historical lines, billing corrections and client reassignment; existing cases
cover payments, JSON, save failures, draft recovery and review/PDF refresh.
Initial dev-server runs double-requested PDFs due to StrictMode; production-bundle
verification passed without weakening request-count assertions. No live invoice
was modified. Release draft: `../release-notes/issued-invoice-billing-editing.md`.


## Client directory workspace — 2026-12-04

Reuses TableWorkspaceLayout, CompactPageToolbar, compact DataTable, ColumnFilters,
RowActions, ClientEditor, DocumentDetail, shared toast and theme/motion tokens.
The existing client-document read query was extracted to fetchClientDocuments;
Invoices by client continues using the same scope checks and request paths.
No backend/schema/write contract changes. Row actions expose only existing detail,
edit and Flutter handoff capabilities, respecting existing billing permissions.
Historical document tabs remain available regardless of current client preferences;
no new document creation actions are offered.

Desktop uses the full parent flex/grid chain, one table scroller, sticky headers,
40–41 px rows and a 360 px detail panel resizable from 320 to 520 px by pointer or
keyboard. The selected light-blue row is an intentional client-screen override
requested by the user; all colours still resolve through shared theme tokens.
Tablet detail is a native modal drawer; mobile is a full-screen native dialog with
back navigation. Existing editor and document detail retain their own lifecycle.
The parent list remains mounted; edit saves preserve query/filter/page/scroll state.
Motion uses the existing 180 ms collapse token and reduced-motion handling.

GET /clients returns arrays without total metadata. Its existing server-side limit
supports up to 200 rows; a cancellable, cached background read counts those pages
only when the visible page proves that more records exist. A partial count uses +
until complete. Repeated IDs or scope mismatches reject the count rather than
claiming a false total; totals are snapshots, not atomic concurrent-write counts.
No additional request is needed for a single-page result. Refresh and existing
client-save invalidation refresh the count as well as the visible list.

Validation: production build/TypeScript and 290 unit tests passed (one optional
check skipped). 58 desktop/mobile browser cases passed. Fixtures verify relationship scoping, existing edit
protections, state preservation, row heights, resize keyboard controls, clipboard
success/failure, reduced-width layouts and no uncaught browser errors. Two stale
Invoices by client mobile test selectors were updated to use the existing open-tab
switcher and selected client field. No live business records were modified.
Pending bilingual draft: ../release-notes/client-directory-workspace.md.

## Invoice save conflict reconciliation — 2026-12-04

Invoice saves now compare each submitted field with the original and freshly
fetched document. Unchanged fields are omitted, so a date edit can coexist with a
CIF correction, remote notes or other unrelated updates. Same-field conflicts,
changed document/business/client identity or status, unsupported structure and
interdependent line/currency/grouping/discount changes still fail closed with the
local draft retained. Issuing and receipt/quotation saves retain their existing
revision checks. Successful saves reload authoritative data and totals.

Compatibility boundary: this fixes React's overly broad preflight rejection; the
existing backend still has no atomic If-Match contract. A write racing after the
preflight remains outside this change. No backend or production data changes and
no deployment were performed for this fix.

Validation: build/typecheck and 17 document-editor unit tests passed; six focused
desktop/mobile browser fixtures passed (unrelated CIF correction, competing date
change, unchanged receipt conflict protection). The broader existing invoice
create/edit scenario times out before saving at its obsolete Dates-step Document
note locator; it does not validate this change. Live validation is pending.

## Migration branch integration through 4eb8813e — 2026-12-04

Merged `codex/react-web-migration` through `4eb8813e` into
`codex/member-flow-completion`, retaining the invoice save reconciliation from
`16fb7982`. Resolved overlapping implementations in favour of the incoming shared
confirmation/toast, compact document editing and draft-session flows; preserved
all current branch history and the invoice field-level PATCH reconciliation.

Updated conflict fixtures for Save changes, the automatic draft save on entering
Review, accessible Previous navigation on mobile and genuine competing issued
line edits rather than timestamp-only changes. Incoming runtime code is unchanged
except for the retained invoice reconciliation helper and its save integration.
The invoice fix now has a separate unpublished draft,
`release-notes/invoice-save-conflict-recovery.md`, because the incoming
`react-web-preview` announcement is already published.

Merged verification: production build/typecheck passed; 295 unit tests passed,
one skipped. Six desktop/mobile conflict fixtures passed against the production
preview. The broader document-editing suite initially passed 75 cases with one
skip; its four failures were the old issued-conflict expectation and two
multi-width PDF cases hitting the 30-second budget. After correcting that fixture,
all four passed with two workers and a 60-second budget (actual 5–14 seconds per
case). Total: 85 active browser cases verified. No live data mutations or deployment.

### Invoice register issuing action — 2026-12-04

The selected draft toolbar exposes single-invoice issuance using the existing
`POST /invoices/:id/issue` endpoint, document parsing/form validation and shared
confirmation/toast services. Multiple selection is preserved; issuance requires
exactly one selected draft and billing write permission. Unsaved/busy/uncertain
editor state blocks issuance. A fresh scoped read checks the reviewed revision
before POST; uncertain writes remain locked in scoped workspace state and cannot
be blindly retried. Like the editor, this preflight is not atomic server locking.
No API, numbering or financial calculation changes. Local browser fixtures cover
success, cancellation, multiple selection, read-only access, validation rejection,
revision conflicts and interrupted writes on desktop/mobile. No live invoice was
issued and deployment is pending.

Follow-up: the toolbar no longer leaves retained edits behind a disabled button
and generic message. **Review and issue / Revisar y emitir** reuses DocumentAction
to reopen the same editor without resetting its form. Busy saves stay blocked;
uncertain saves explicitly require verification. Desktop/mobile browser coverage
includes editing a saved draft, returning to the register and reopening it with
the edited concept preserved and no issuance request.

Issuance conflict follow-up: deployed backend source `getInvoiceById` normalizes
amounts and may call `Invoice.updateOne` during GET, while returning the earlier
record timestamp. Timestamp-based issuance preflight can therefore conflict with
its own reads. Both invoice editor and register now use `invoiceIssuanceRevision`,
comparing canonical reviewed identity, status, version, client/issuer data, lines,
totals, discounts, settlement and document settings. Only technical timestamp and
presentation metadata are excluded; non-invoice checks are unchanged. This source
finding does not identify a particular customer's failed request; no live invoice
was issued for verification. The existing API still has no atomic If-Match guard.

Validation/release: 57 production-build browser cases passed, 1 skipped; 297 unit
cases passed, 1 skipped. The earlier dev-server run produced preview request-count
failures; production-build review/PDF regressions passed. Deployment activated
`/var/www/hexora-react-20261204T105039Z-3gseOeJI` on 2026-12-04, with nginx and HTTP
health checks passing. Issuance tests use mocked API writes, not customer invoices.

### Worker hours month-row selection — 2026-12-04

The annual summary previously attached month selection only to the name button;
hours, amounts and cell padding had no click handler. The full row now invokes
the existing month transition, with a pointer cursor. The native month button
retains keyboard activation and current-month semantics; its click does not bubble
into a second transition. Month-scoped queries, worker scope, mobile selection and
retained monthly drafts are unchanged. Browser coverage clicks numeric cells and
padding, uses Enter, verifies matching entries/empty states, and makes no writes.


### Welcome workspace refinement — 2026-12-04

The business chooser precedes news, navigation and unique account actions are compact, the duplicate business/Home links and oversized promotional card are removed, and the shared profile label is Mi perfil / My profile. Existing search, favourites persistence, explicit business selection, group creation, profile handoff, news and help remain intact. Presentation uses existing semantic tokens, 200 ms colour transitions and reduced motion; phone safe areas and 44 px favourite targets are preserved.

Deployed revision `a12108af`. Production build and 296 unit tests passed (one existing skip); 24 welcome/group-creation browser fixtures passed locally and against the public app. Checked EN/ES, dark mode, keyboard selection, reduced motion and 320/360/375/390/414/430/768/1024/1440 px. No live business writes or physical-device checks. Scope is presentation; backend/authentication/permissions/business-selection semantics are unchanged.


## Desktop business chooser restoration — 2026-12-04

Matches the supplied Flutter business chooser screenshot with a centered 920px
outer column, natural-height greeting/business/news sections and two quick actions
below news. Removes the wide main/right-sidebar override. Existing React DOM,
handlers, queries, creation flow, profile menu and mobile navigation are retained.
This migrates the supplied desktop reference, not the separate legacy HomeOverview
promotional-card layout. Updated browser checks assert centered bounds and shortcut
placement alongside existing functionality coverage. Production build/typecheck and
all 12 desktop/mobile welcome browser fixtures passed, including 320–1440px, EN/ES,
dark mode, keyboard and reduced motion. Fixture APIs only; no live writes or deployment.


### Welcome readability and toolbar polish — 2026-12-04

The centered chooser now uses CompactPageToolbar for favourites, search and creation.
Business rows use 40px avatars, natural wrapping names and 72px minimum height;
news details use readable line spacing, bounded prose width and a labelled region.
Quick links retain their destinations with a trailing navigation affordance.
Existing state, queries, creation flow, localisation and profile controls remain.
Build/typecheck and all 26 desktop/mobile welcome and group-creation browser fixtures
passed. Checked 320–1440px, EN/ES, dark mode, keyboard and reduced motion; visually
reviewed desktop and 320px dark screenshots. Fixture APIs only, not live verification.
This is presentation polish; no new public announcement draft or deployment.


### Email workspace UX — 2026-12-04

Compact inbox, full-screen mobile composer and the Cliente → Documentos → Revisar
selective workflow reuse `RecipientInput`, `AttachmentList`, `CompactStepper`,
`DocumentList`, `RowActions` and `CompactPageToolbar`. Changes in this pass:
- Changing customer confirms before replacing To or removing the previous customer's invoices.
- Revisar summarises recipients, subject and attachments, and flags invoices for another customer.
- Mail writes report through the shared toast service, with an explicit sending state.
- A confirmed send returns to the inbox.
- Inbox scroll is restored per user/business scope.
- Mobile has a dedicated settings menu.
- Removed the guessed `100dvh` offsets. This fixes desktop clipping of the selective footer and lists at short heights.

Backend boundaries are unchanged: `/mail/send` still validates company scope
(issued, same `groupId`) but not customer ownership. The frontend now confirms
customer changes, and the backend contract does not enforce it. There is no
saved-draft or important/flag endpoint. Drafts remain scoped `incomeDrafts`, and
the important marker is display-only. Verification: typecheck/build, 298 unit
tests and 48 desktop/mobile mail fixture tests. The fixture tests cover 320/360/390/430/768/1440px,
ES dark, customer-switch confirmation and scroll restoration. Fixture APIs only:
no live mail was sent, and physical-device keyboard behaviour still needs manual validation.

### Banking analytics financial summary (2026-12-04)

`BankAnalytics` keeps `fetchBankAnalytics`/`fetchAnalyticsEntries`, their query
keys (shared with Home), complete-statement aggregation and partial-failure
rejection. Presentation moved to reusable `components/analytics` (KPI cards,
chart cards, legends, SVG grouped/diverging bars, share bar, ranked bars,
formatting, skeletons) plus `features/bank/analytics-filters.tsx` (pending vs
applied filters, chips, narrow-container bottom sheet) and `analytics-periods.ts`
(gap slots and coverage flags derived from returned months only). No chart
dependency was added. Statements carry no currency field, so amounts stay
symbol-free; the UI cannot detect mixed currencies and tells users to select a
single statement instead. The Statements tab label is shortened to fit one row.
Verification: typecheck/build, 302 unit tests, and fixture browser tests for
bank, bank-navigation and the new bank-analytics spec (320/360/390/430/768/1024/1440px,
keyboard, drill-down, dark theme). The mobile-sections audit also passed. Fixture APIs only:
live statement data and physical devices remain unvalidated. Two older mobile
bank steps that clicked the hidden sidebar header now use the drawer's Menu
button and workspace switcher.
