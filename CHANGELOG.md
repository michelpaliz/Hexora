# Hexora Flutter Changelog

Development changes are recorded here. Customer facing copy is prepared separately under `release-notes/` and requires review before publication.

## Unreleased

### Bug Fix

- Invoice sending reviews now display HTTPS logos and icons in business footers and templates while preserving sandbox protections, explicit send confirmation and incoming-mail image blocking. Deployed to the React web app on 2026-12-04. (`sending-preview-images`)

- Worker hours now opens the selected month when clicking anywhere in its annual-summary row, including hours and amount cells; keyboard and mobile month selection remain available. Deployed on 2026-12-04. (`worker-month-row-selection`)

- Issuing React invoice drafts no longer reports a false conflict when a backend read updates only the technical timestamp. Changes to reviewed invoice data and totals still block issuance. (`invoice-register-issue-action`)

- React invoice date and note edits can save after unrelated server corrections, preserving the latest CIF and untouched fields. Competing edits still require review. (`invoice-save-conflict-recovery`)

- React presupuesto conversion distinguishes newly created and recovered invoice drafts, validates conversion responses, preserves searched selections and allows further conversions after confirmed success. Failed loading and uncertain timeouts block unsafe submissions. (`react-web-preview`)

- React presupuesto templates recover previews after loading and keep the selector open when a change is cancelled. AI proposals warn before replacing newer edits, cancel on leaving, and use the shared dictation composer. Uncertain save timeouts block duplicate retries. (`react-web-preview`)

- React Map isolates client selection by business, waits for access, and provides clearer search/empty-state recovery. Selected markers are accessible, planning validates dates and avoids failed location-refresh context, and map styling follows system theme changes. (`react-web-preview`)

- Calendar event saves validate recurrence end dates, reminder/photo limits and local times before confirmation. Saved client/service references missing from current lists remain visibly identified instead of appearing empty. (`react-web-preview`)

- React Calendar waits for confirmed permissions, provides access-error recovery, and keeps agenda/task pagination within available results. Event saves with uncertain outcomes are locked against resubmission, and save callbacks respect business switches. (`react-web-preview`)

- Company documents cancel outdated previews when changing files or businesses, retain the correct download filename, and give clearer upload, replacement and deletion feedback. Validation, permission loading, accent-insensitive search and empty-state guidance improve recovery. (`react-web-preview`)

- Document AI requests omit the untouched initial blank row. Locked editors reject form submission, pending proposals disable manual save, and outdated PDF responses are ignored after content changes. (`react-web-preview`)

- React invoice, receipt and quotation editors require pending AI proposals to be applied or discarded before continuing. Apply-and-edit preserves the proposal, PDF previews are invalidated after edits, and issued-document edits can reach Review to enter their required change reason. (`react-web-preview`)

### Feature

- Clients in the React workspace can be edited directly from their details: contact and billing information, status, document preferences, PDF names and classification. Unsaved changes are protected and failed saves retain input. Deployed to the React web app on 2026-12-04. (`react-client-editing`)

- React AI chats support microphone dictation in compatible secure browsers: live text appears in the message draft for review, with explicit stop/send controls and permission/error guidance. Available in the general assistant, calendar/map planning, and invoice/receipt/quotation chats. (`react-web-preview`)

- React’s Downloads button now lists your generated files (invoice ZIPs and PDFs, VAT audits, bank and analysis reports) for the selected business instead of sending you to current Hexora. Each file shows its type, status and time; ready files download directly, files still being prepared refresh automatically, and the button shows how many new files are ready. Failed downloads explain the problem and offer Retry. (`react-web-preview`)

- React Calendar and Map now share contextual AI planning chats with retained follow-ups, selected-date/client context and reviewable event or route proposals. Saving still requires explicit confirmation, and map proposals can be edited in the calendar editor. Local implementation, pending deployment. (`react-web-preview`)

### Improvement

- React banking graphs open with a clearer financial summary:
  - **Navigation and filters:** Movements, Statements and Graphs stay on one row under a single Banco heading. Statement, year, month and ranking size are edited as pending changes and only load on **Apply**; applied filters appear as removable chips with a Clear action. Phones use a bottom sheet with 44px targets; the report selector stays visible.
  - **Summary:** net cash flow (“Flujo neto”, explicitly not profit) leads, with incoming, outgoing and transaction count. Amounts keep the statement’s units without a symbol, and a notice explains that statements don’t specify a currency and how to avoid mixing currencies.
  - **Charts:** grouped incoming/outgoing bars by year or month, diverging net bars around zero with signed values and icons, an incoming/outgoing share bar with exact amounts, and a monthly analysis. The running year and partially covered years are flagged, and gaps between periods show as “no data” instead of zero. Tap or use the keyboard to inspect a period. Selecting a year can drill into its months, and selecting a month can filter to it, using the existing filters. A data table remains available.
  - **Presentation:** CVD-validated blue/purple series colours with dark-mode steps; green/red only for sign. Skeleton loading, dimmed previous results while refreshing, and a toast when a manual refresh fails. Reusable KPI, chart, legend and formatting components live in `components/analytics`.
  - Endpoints, server aggregation, partial-failure protection, permissions and business isolation are unchanged. Local implementation, pending deployment. Release note draft: `release-notes/bank-financial-summary.md`. (`bank-financial-summary`)

- The React main bar is more compact and consistent on every screen:
  - **Phones:** a single ~56px row with menu, company selector, notifications and a “more” button. The company selector takes the remaining width and shows a 32px logo, the business name in semibold and its business type below. The full name stays in the selection menu.
  - **Secondary actions:** “more” turns into an upward chevron and opens one evenly spaced row with short labels: weather, downloads, team (when permitted), settings, profile and businesses. Actions that don’t fit go into an overflow menu rather than wrapping. When collapsed the row takes no space and is hidden from screen readers; the transition is about 200ms and respects reduced motion. The choice is kept while moving between modules. Escape closes an open panel before collapsing the row.
  - **Consistency:** 20px icons with one stroke width, a neutral colour and the blue accent for open actions. The company selector has no frame. The profile picture is 28–32px without a thick ring, and 44px touch targets are kept. Bar tooltips no longer block taps on neighbouring controls.
  - **Navigation:** on tablet and desktop the duplicate “Back to businesses” arrow is gone (the Hexora logo does the same); phones keep it in the secondary row.
  - Business switching, permissions, bar placement and quick preferences are unchanged. Local implementation, pending deployment. Release note draft: `release-notes/compact-global-top-bar.md`. (`compact-global-top-bar`)

- Improved the business chooser with a unified search/favourites/create toolbar, readable business names, clearer expanded news and more recognizable quick links, while retaining the centered desktop layout and mobile navigation.

- Restored the business chooser’s centered Flutter desktop layout, with quick actions below businesses and news. Existing search, favourites, creation, profile controls and mobile navigation remain available. (`react-web-preview`)

- React email is more compact and works like a native mail app on phones:
  - **Inbox:** one toolbar without the duplicated heading. Refresh is in a “more” menu; on phones Cuenta de correo, Firmas and Plantillas have their own settings menu. Desktop tabs no longer wrap. Redactar becomes a floating button on phones. Returning from the composer or settings restores the previous scroll position, search, folder, filter and selected conversation.
  - **Conversation rows:** single rows with initials, sender, message count, time or date, subject, an unread dot and blue edge, and an important marker.
  - **Filters:** Todos / No leídos / Importantes are a segmented control with a “this page” hint.
  - **Composer:** a contextual header holds close, title, attach and send, with a full-width Manual / Selectivo switch and an info hint. To/Cc/Cco use removable recipient chips with inline validation, and Cc and Cco sit behind one toggle. Subject and a large message area follow, with compact template and signature pickers. Attachments appear as chips with type and size, and duplicate files are refused.
  - **Selectivo:** a compact Cliente / Documentos / Revisar progress bar. Customer rows show a selection check and flag missing emails. Invoices use the shared document rows with a selected count. Each step takes the full width on phones without nested scrolling.
  - **Customer changes:** choosing a different customer asks before replacing the To recipients or removing invoices from the previous customer. Cancelling keeps everything. The Revisar step summarises recipients, Cc/Cco, subject and attachment count, and flags invoices that belong to another customer. Invoice rows show their status.
  - **Sending feedback:** the send button shows a distinct “Enviando…” state. Mail operations report through the shared toasts. A confirmed send returns to the inbox; failed or unconfirmed sends keep the draft open, and repeat sending stays blocked as before.
  - **Layout:** removed guessed viewport heights. On desktop the composer, selective panel and settings fill the workspace and scroll within their own pane, so the step footer is no longer cut off on short screens. Touch and narrow layouts use natural page scrolling. On phones, Cliente and Documentos take the whole screen and the message fields return on Revisar. The focused field stays visible when the on-screen keyboard opens.
  - Sending, confirmation, validation, attachment limits and company isolation are unchanged. Draft persistence uses the existing scoped workspace drafts; the backend has no saved-draft or “important” toggle endpoint, so neither was added.
  - Local implementation, pending deployment. Release note draft: `release-notes/compact-email-workspace.md`. (`compact-email-workspace`)

- The React Calendar gives the calendar itself most of the screen:
  - **Toolbar:** one compact toolbar holds the tools toggle, a clearly labelled Día / Semana / Mes / Agenda selector, search, filters, a “more actions” menu and the primary create button. The menu holds new task, refresh and advanced tools. The duplicated heading is gone. The selector no longer appears empty on phones: icons and labels were both being hidden.
  - **Date row:** a single row holds previous, a tappable locale-formatted period label (for example “diciembre de 2026” or “30 nov – 6 dic”), next and Hoy. Today is filled and the selected date is ringed.
  - **Narrow screens:** the week fits all seven days with short weekday names and a slim hour column, and its headers stay sticky. On phones the calendar fills the remaining height with a single scroller.
  - **Behaviour:** the chosen view is remembered per user, with Day as the default on phones and Week elsewhere. Navigation keeps the previous events visible instead of flashing a loading state. View changes animate subtly and respect reduced motion.
  - No API, permission, recurrence or task changes.
  - Local implementation, pending deployment. (`react-web-preview`)

- React invoices now fit phones and tablets:
  - When the register has less than 900 px of width, it shows document rows instead of a wide table: number and recurrence icon, client (long names wrap), date, payment, sending and bank-link status, and the total formatted for the locale. Rows are grouped by month, and filtered totals appear per currency.
  - Tapping a row opens the existing full-screen details. Draft rows have a checkbox so the selected-draft “Emitir factura” / “Issue invoice” action remains available on touch devices, and row actions open as a bottom sheet.
  - Desktop keeps the full table.
  - Zoomed PDF previews can be dragged with a mouse to pan.
  - Detail tabs get 44 px touch targets and subtle transitions, and the PDF uses the full width on phones.
  - Numbering, totals, PDFs, permissions and confirmations are unchanged.
  - Local implementation, pending deployment. (`react-web-preview`)

- React Workers and Partners are more compact:
  - The Add button sits next to the page title, and tabs, search and filters share one compact white toolbar. On small screens Filters is an icon-only button with an active-filter count.
  - Workers appear as single-line rows showing initials, name, a green status only for active workers, account type and job title, plus a neutral hourly rate formatted for the language and currency (for example “6,00 €/h”). The whole row opens the worker; the three-dot menu stays separate.
  - Pagination appears only when there is more than one page, and Refresh moves to the list footer.
  - On phones and tablets the list is the main screen. Workers open in a full-width detail view with Back, which keeps search, filters, the active tab and scroll position. Row actions open as a bottom sheet, and an empty editing panel is never shown.
  - Desktop keeps the split view with the editor on the right.
  - Local implementation, pending deployment. (`react-web-preview`; Flutter counterpart: `responsive-workers-mobile`)

- The React welcome screen prioritizes business selection with compact navigation and actions, removes duplicate shortcuts and the oversized promotion, and uses “Mi perfil” / “My profile”. Responsive spacing, touch targets, theme-aware surfaces and reduced-motion transitions preserve the existing workflows. Deployed on 2026-12-04. (`react-web-preview`)

- The React business selection screen is more compact. A slim header with a profile menu holds profile, language, help and sign out. A short greeting and date lead into “Tus negocios” / “Your businesses”, which has a Create button, single-line business rows where the whole row opens the business, and a “Demo” label on demonstration businesses. Below it are the latest announcement with “Ver todas” / “View all” history and two-column quick actions. Mobile adds an Inicio / Negocios / Novedades / Perfil bottom bar, and the Spanish filter now reads “Todos”. Local implementation, pending deployment. (`react-web-preview`)

- React invoice sending now shows Flutter-style live progress and a lasting completion summary with history/error actions, instead of asking for a new selection after sending. Unconfirmed outcomes stay distinct from successful sends. Deployed to the React web app on 2026-12-04. (`invoice-sending-center`)

- Selected React invoice drafts now offer an **Issue invoice** action with explicit confirmation, permission checks and protection against duplicate or uncertain submissions. One invoice is issued at a time; retained edits offer Review and issue without losing changes, while saving and uncertain outcomes explain their own blocking state. Deployed on 2026-12-04. (`invoice-register-issue-action`)

- React document editing shows compact concept rows, one active editor, collapsible organisation fields and PDF notes, and one footer for draft status, saving, totals and navigation. Invoices, receipts and quotations retain their fields and validation; unchanged saved drafts stay saved when navigating backwards. Deployed on 2026-12-04. (`compact-document-editing`)

- The React Clients workspace now uses compact rows, clear status badges, row actions, a resizable desktop detail panel and full-screen mobile details. Contact and billing sections support copying email/tax IDs; linked document tabs and background client counts improve navigation while editing preserves the list state. Deployed to the React web app on 2026-12-04. (`client-directory-workspace`)

- Issued-invoice editing in React now supports historical invoices stored as lines, invoice-specific client/issuer billing corrections and client reassignment through the existing audited update. Invoice numbers and separate payment controls remain protected. Deployed to the React web app on 2026-12-04. (`issued-invoice-billing-editing`)

- Invoice creation has more compact mobile proposals and review, aligned monetary amounts, centered confirmations and a single-row PDF toolbar. Pending deployment. (`invoice-draft-session`)

- React replaces browser confirmation boxes with themed, keyboard-accessible dialogs across modules. The shared feedback host covers every React screen, including business selection outside the workspace. Continuing from invoice lines now saves the draft with visible progress before opening Review; cancellation and errors preserve entered data, and successful saves show “Borrador guardado” / “Draft saved”. Existing shared toast durations are consistent across notification types. Deployed to the React web app on 2026-12-03. (`global-confirmation-feedback`)

- Continuing from invoice Lines to Review now asks to save an unsaved draft before opening its PDF preview. Cancellation and save errors keep the current step and data; confirmation never issues or sends the invoice. (`invoice-ai-live-preview`)

- Invoice AI uses a split conversation/proposal workspace with reviewable lines, VAT breakdown and confirmed apply-and-review, edit or discard actions; duplicate mode tabs are removed. Pending deployment. (`invoice-ai-live-preview`)

- Invoice creation has a compact connected stepper, clearer progress and nested input methods, with an accessible bottom back action. Existing validation and drafts are preserved. Pending deployment. (`invoice-creation-stepper`)

- New React invoices open in AI chat mode, with manual editing still available. Invoice, receipt and quotation chats offer editable examples and attachment guidance; examples never send automatically. (`react-web-preview`)

- Invoice PDF notes now sit in the content step alongside invoice lines; Dates keeps private team notes. Document AI chat explains inputs, review/save steps and note visibility, with help available throughout the conversation. (`react-web-preview`)

- Invoice creation separates private team notes from customer-visible PDF notes, with clear visibility labels and a character counter. Team notes are saved with drafts. (`react-web-preview`)

- React Home Finance adds month navigation, invoice and expense breakdowns, document counts, averages, discrepancy notices and quick links. Missing data stays distinct from zero, and totals are clearly distinguished from cash collected or profit. Local implementation, pending deployment. (`react-web-preview`)

- React on phones now uses a compact top bar, full-width workspace, overlay menu and compact open-workspace switcher. Document, expense and recurrence steps collapse to a progress summary; document actions stay accessible below scrolling fields. Desktop navigation and saved drafts are preserved. Pending deployment. (`react-web-preview`)

- React Settings now has a dedicated Documents → Design workspace for the business’s invoice, receipt and quotation appearance, separate from fiscal details. Choose a template from visual cards, a brand colour (presets, picker or HEX with validation), typography, text size and billing logo, and see a sample invoice PDF update beside the controls before saving; nothing is saved or numbered until you select Save changes. A footer shows unsaved, saving, saved and failed states, Discard restores saved values, and leaving with unsaved changes asks first. On phones, Settings and Preview are separate views that keep your edits. The fiscal dialog keeps tax, address, contact, IBAN, VAT and region details and now opens centred, with a link to Document design; Documents also keeps the business file library under Files. Billing permissions and historical documents are unchanged. Receipts and quotations use the same design, but only an invoice sample can be previewed. (`react-web-preview`)

- React Preferences shows sync problems next to the affected setting, says which preferences are saved to your account or only in this browser, and confirms a pending main-bar position automatically once your account preferences load. (`react-web-preview`)

- React now confirms the outcome of key changes with compact notifications. Changing the business image or billing logo shows “Updating…”, then “Imagen de empresa actualizada” / “Logo de facturación actualizado” only after the server confirms, or a clear error that keeps the previous image (with Retry when it is safe, or Reload saved data when the result is uncertain). Profile saves and client creation, photo and location also confirm success. Notifications sit bottom-right on desktop and bottom-centre on phones, stay clear of bars and chat composers, and are announced to screen readers. Other modules still use their existing inline feedback; see `hexora-web-react/docs/design/feedback.md`. (`react-web-preview`)

- React now uses consistent, subtle motion for workspace and internal tabs, menus, dialogs, expandable forms and new chat messages, with immediate reduced-motion behavior and preserved drafts. Local implementation, pending deployment. (`react-web-preview`)

- React sidebar categories and nested menus expand and contract smoothly together, preserving fast switching, keyboard access and reduced-motion preferences.

- React Business Chat now fills the workspace as a dedicated messaging view: the separate title and capability rows are gone (details moved to an info popover), and the conversation list can be hidden. Conversations show their latest message, time and unread count. Consecutive messages are grouped under one name and avatar, outgoing and deleted messages are clearly distinguished, and the compact composer grows for multiline text. Refreshing no longer pulls readers away from older messages; a “Go to latest message” action returns to the end. On phones, the list and conversation are separate views. (`react-web-preview`)

- React editors and operational panels use available workspace height, keeping workflow actions and AI composers accessible while giving lists and previews more room. Compact controls and natural mobile scrolling are preserved. Pending deployment. (`maximum-workspace-utilisation`)

- Invoice details now offer native React bank linking: review suggested matches or choose an unlinked incoming transaction, confirm the reconciliation, and recover safely from uncertain saves without leaving the invoice. (`react-web-preview`)

- React client creation is now one compact form instead of General, Location, Classification and Billing tabs. Name, contact, photo (with initials), active status and an Invoices / Receipts / Both choice stay visible; billing details and classification expand only when needed. Billing separates essential fiscal and address fields from additional options, and copying general details never overwrites different billing data. A review step summarises the client with per-section Edit links, opens and focuses any invalid field, and service location setup is offered after creation and can be skipped. (`react-web-preview`)

- React navigation automatically closes sibling categories and groups by default, with a saved “Automatically collapse” preference for users who want multiple sections open. Clearer category headers and denser spacing reduce sidebar scrolling. Active pages remain marked and reopen when switching workspace tabs. (`react-web-preview`)

### Improvement

- React invoice lists identify invoices created by recurrence rules with a compact repeat icon and an accessible tooltip beside the invoice number.

### Improvement

- React Home and Settings now share native business profile, member and private-document screens, with role-managed invitations, document upload/editing and scoped filters and drafts. Live validation is pending. (`react-web-preview`)

- React navigation has denser rows, independently saved collapsible categories and a compact Premium/Settings footer. Active pages remain identifiable when categories close, and navigation reveals them when switching workspace tabs. (`react-web-preview`)

### Bug Fix

- The issued-invoice editor no longer blocks Continue before Review because the change reason is empty. Saving still requires a reason and explicit confirmation. (`issued-invoice-billing-editing`)

- Invoice creation retains its saved draft and PDF between Lines and Review. Unchanged drafts skip additional saves; changes update the same draft, reverted edits restore the saved indicator, and failed saves preserve input without displaying an outdated PDF as current. Pending deployment. (`invoice-draft-session`)

- React invoice AI follow-ups now use the backend chat contract, accept clarification replies and compatible proposal identifiers, and preserve text/files with a single error and Retry action. The shared composer grows without clipping on narrow screens; valid manual lines remain usable after an AI failure. (`invoice-ai-generation-recovery`)

- Long AI document proposals keep their apply and edit actions visible in the desktop review panel, so suggested lines can be accepted and edited without being hidden below the editor footer.

- React invoice AI keeps its conversation visible after generating a proposal and its send controls accessible on mobile, including attachment-only requests. (`react-web-preview`)

- React Map isolates client selection by business, waits for access, and provides clearer search/empty-state recovery. Selected markers are accessible, planning validates dates and avoids failed location-refresh context, and map styling follows system theme changes. (`react-web-preview`)

- Calendar event saves validate recurrence end dates, reminder/photo limits and local times before confirmation. Saved client/service references missing from current lists remain visibly identified instead of appearing empty. (`react-web-preview`)

- React Calendar waits for confirmed permissions, provides access-error recovery, and keeps agenda/task pagination within available results. Event saves with uncertain outcomes are locked against resubmission, and save callbacks respect business switches. (`react-web-preview`)

- Company documents cancel outdated previews when changing files or businesses, retain the correct download filename, and give clearer upload, replacement and deletion feedback. Validation, permission loading, accent-insensitive search and empty-state guidance improve recovery. (`react-web-preview`)

- Document AI requests omit the untouched initial blank row. Locked editors reject form submission, pending proposals disable manual save, and outdated PDF responses are ignored after content changes. (`react-web-preview`)

- React invoice, receipt and quotation editors require pending AI proposals to be applied or discarded before continuing. Apply-and-edit preserves the proposal, PDF previews are invalidated after edits, and issued-document edits can reach Review to enter their required change reason. (`react-web-preview`)

- React member management separates member and invitation load errors, adds reviewed role editing, compact actions, searchable fallback profiles and action feedback. Saved invitations with failed email delivery remain available for resend; expired invitations can be resent or revoked. (`react-web-preview`)

- React quotation conversion distinguishes newly created and recovered invoice drafts, validates returned documents and blocks unsafe retries after timeouts. (`react-web-preview`)

- React template previews recover after loading; cancelled selections stay open and AI proposals warn before replacing newer edits. Template AI includes optional dictation in supported browsers. (`react-web-preview`)

- Banking navigation avoids repeated selection updates and transaction grouping in React and Flutter. React briefly reuses scoped analytics queries; Flutter starts activity data alongside summaries. (`bank-navigation-responsiveness`)

- React’s left menu and compact navigation flyouts now match the workspace tab bar in dark mode, retaining the existing selection highlights.

- Recurring receipts retain visible search and refresh controls while their table fills the desktop workspace; pagination and confirmation-gated actions remain accessible. (`react-web-preview`)

- PDF previews bundle their rendering worker as JavaScript so production hosts do not reject it as binary data. Deployment checks now verify the worker content type as well as its bytes. Pending deployment. (`react-web-preview`)

- Recurring Invoices in the React preview loads the complete client directory without unsupported pagination, avoiding repeated-page errors for large businesses. Load failures now distinguish HTTP errors from incompatible response fields. The reported live series failure still requires response verification. (`react-web-preview`)

- Receipts list: each row now shows the issue date it is grouped by, totals use the euro sign like the taxable base, issued receipts read "Emitido" instead of "Emitida", and the footer no longer shows an empty VAT column for receipts. Compact table footers keep their labels on one line so the amounts no longer overflow on narrow screens or with large text. (`receipt-register-parity`)
- React Recibos shows receipt amounts in euros instead of "—" when the receipt has no currency, uses "Emitido"/"Borrador" wording, and groups drafts by their registration date. (`react-web-preview`)
- Guided AI menus no longer repeat the same choices as both a numbered message list and clickable options; explanatory text and conversation history are preserved. (`react-web-preview`)

- Home accepts the full assistant question limit, shares Bank’s complete-statement loading and retry behavior, and avoids showing stale monthly totals after a failed refresh. Desktop/mobile checks cover assistant handoff, financial retries and shortcut navigation. (`react-web-preview`)

- React screen changes and browser Back/Forward now keep the displayed section aligned with the address, without requiring an address-bar reload; open document drafts are retained. (`react-web-preview`)

- The local React preview preserves the active screen and document draft when the workspace shell updates during development, avoiding invalid hot reloads and rendering errors.

- React’s Save draft action remains available for an existing valid draft and confirms the refreshed server result, instead of appearing unresponsive once saved. It updates the same document without creating or issuing another invoice. (`react-web-preview`)

- Applied invoice AI proposals now offer **Edit lines**, opening populated fields directly while preserving the conversation and local edits. Saving remains explicit. (`react-web-preview`)

- React document detail panels stay below the workspace tabs and within the available content area, preserving navigation access with either top or bottom main-bar placement.

- React calendar saves prevent duplicate submissions and keep event fields stable while saving. Failed saves retain the draft and display server validation feedback; create, edit and confirmed delete flows have desktop/mobile fixture coverage. (`react-web-preview`)

- React invoice AI chat accepts valid proposals when the server omits the source excerpt, avoiding an incorrect “Could not prepare a valid proposal” error while retaining financial validation. (`react-web-preview`)

- React invoice AI generates proposed lines for a selected client without creating an empty invoice first. Review and edit locally, then explicitly save a draft; validation errors preserve the proposal and conversation. (`react-web-preview`)

- React’s Workers → View hours accepts supported legacy time records and numeric totals, and keeps hours visible when the payment summary fails. (`react-web-preview`)

- React bank transactions now show linked/unlinked document status even when invoice numbers are missing, with direct link/change-link controls and warnings for already-linked expenses. (`react-web-preview`)

- The React workspace bar position control moves the main bar between top and bottom and saves the position. (`react-web-preview`)

- React now displays available user profile photos and business logos in welcome and workspace identity controls, plus member photos in Business Chat. Missing or failed images retain readable fallbacks. (`react-web-preview`)

- React’s main bar moves immediately to the selected top or bottom edge, including when settings cannot load or save. Unsynced placement survives reloads for the same user and can be retried; the page and preferences panel remain within the viewport. (`react-web-preview`)

- React Telegram opens saved conversations without waiting for a full provider sync, keeps them available if refresh fails, and defaults to an authorized account when no valid selection remains. Non-PDF document downloads now use their original file type. (`react-web-preview`)

- Invoice client-name search now shows selectable matches immediately and preserves the selected client’s name when it is outside the results. Enter in the search field no longer advances the invoice unexpectedly. (`react-web-preview`)

- React’s map accepts the nested client-location responses already supported by Flutter, preventing valid business locations from blocking map loading. (`react-web-preview`)

- React’s tree menu now matches the workspace bars in Claro azul, with readable navigation labels and compact flyouts. (`react-web-preview`)

- React calendar editing now includes clients beyond the first page, rejects invalid edited task dates and mismatched event responses, and prevents read-only business-hours submissions. (`react-web-preview`)

- New React invoices default the invoice date in step 2 to today in the device’s local time zone, preserving existing draft and saved dates. (`react-web-preview`)

- React Split navigation keeps Income and client-directory destinations in a separate sidebar on wide screens, with compact controls on smaller screens and the current page preserved when switching layouts. (`react-web-preview`)

- React quick preferences stay within the available screen space when the main bar wraps, moves or collapses, remain above mobile navigation, and receive keyboard focus when opened. (`react-web-preview`)

### Improvement

- React’s Home → What’s new tab is now a product-updates centre: each update shows a category icon and label (New feature, Improvement, Fix, Security or Notice, when the announcement has one), its date, title and a two-line summary. On wider screens the list and a reading pane sit side by side using the full workspace, so selecting an update shows its full content, image and video link immediately, without a dialog; on phones the update opens as its own view with a Back action that returns to the same place in the list. The selected update, category and page are kept when switching Home sections. A category filter and compact pagination sit beside the title, with a clear empty state and “Show all updates” when a category has none. Opening an unread update marks it as read, as in the app; the first update shown automatically is not marked as read. Pending deployment. (`react-web-preview`)

- Bank starts directly with its toolbar, removing repeated business/module headings and the banking-connections text to leave more room for transactions. (`react-web-preview`)

- React Home Agenda now combines compact date navigation, real daily/upcoming/task counts, clearer event and task rows, and a responsive working-hours/weather column. New events open the existing editor; an open draft is preserved. (`react-web-preview`)
- React Home now has non-stretching 38px desktop tabs, clearer invoice/customer KPIs, an accessible payment distribution including partial payments, compact agenda/activity previews and curated tool shortcuts. (`react-web-preview`)
- Home in the React preview now uses compact internal tabs, with a focused overview and on-demand business, agenda, assistant, financial, activity, document and news sections. The selected Home section survives workspace-tab switches without opening extra tabs. Local, not deployed. (`react-web-preview`)

- The React Home bank summary (Finance tab) is now an interactive dashboard: one compact toolbar holds the period (all imported years, a single year or a custom month range), refresh and **Use in assistant**; four compact KPI cards; an annual/quarterly/monthly chart of income and expenses, net movement or transaction count with exact-value tooltips; an aligned income/expense split; and an annual table with net movement, volume and a link to that year's transactions in Bank. Months without imported statements appear as gaps, never as zero, and incomplete periods are marked. Net movement is not presented as profit, nor volume as a balance. (`react-web-preview`)

- Primary React data listings fill available desktop workspace height, keeping compact rows, column headers, totals and pagination accessible as navigation and toolbars resize. Mobile retains natural page scrolling. (`react-web-preview`)

- React desktop navigation uses a compact 48px global bar and 36px workspace tabs, giving documents more vertical space. Company photos are consistent rounded squares, with circular personal avatars and larger mobile touch targets preserved. (`react-web-preview`)

- React sidebar makes the current page easier to identify with an accent row and indicator, quieter expanded parents and matching compact-menu selection. Selection follows workspace tabs and browser navigation. Local, not deployed. (`react-web-preview`)

- React search screens group tabs, filters and actions into compact shared toolbars, leaving more room for content. Narrow layouts use an accessible filter dialog and retain existing workflows. (`react-web-preview`)

- React invoice and receipt totals now sit in compact, sticky table footer rows directly beneath their amount columns, with pagination below. Totals retain all filtered records across pages and separate currencies. (`aligned-financial-table-summaries`)

- React invoice filters use one compact desktop row, date presets and custom ranges, with an accessible mobile filter sheet and visible active-filter reset. Filters remain selected on refresh. (`react-web-preview`)

- Recurring-invoice details now highlight the series name, customer, status, amount and next issue in a compact responsive dialog. Rule information uses readable dates and frequency labels; pause/resume/delete are grouped in an accessible menu, and manual generation explains its scheduling impact before confirmation. (`react-web-preview`)

- The React invoice list now offers only Emitidas and Borradores, opening on issued invoices and returning there when filters are cleared. Search sits beside the tabs on desktop, with responsive wrapping on smaller screens.

- React Telegram conversations now match the Flutter group view: a compact header with chat avatar and More actions (Refresh, Export chat), forum topics as tabs that always open on a topic, “Load older” history, Today/Yesterday/date separators, grouped bubbles with your own messages on the right, “edited” times, replies, forwarded labels and PDF cards that preview inside Hexora. The composer can send several files at once, attach client invoice/receipt/budget PDFs, worker hours PDFs and budgets, reply to a message, and shows new messages automatically. Opening the attachment menu on phones no longer sends pending files. (`react-web-preview`)

- Document-list filters wrap to the space available beside the sidebar, avoiding tablet overflow. PDF preview controls meet the 44px touch-target minimum on phones and tablets, including expanded previews. The React responsive audit covers every registered section at five screen widths. (`react-web-preview`)

- The receipts list now works like the invoice list: date next to the number, optional Concept and Notes columns, search across concepts, notes and amounts, removable filter chips, Excel export of the visible receipts, "Emitir todos" for the visible drafts after confirmation, and selecting a receipt opens the preview panel. (`receipt-register-parity`)
- React Recibos now matches the receipt register: tab counts, Sending and Taxable base columns with filters, sending error hints, search by concept and notes, icon refresh and clear, record count and filtered totals. (`react-web-preview`)
- React document history now uses a compact timeline with authors, dates, version transitions and expandable recorded changes, making edits easier to review across invoices, receipts, proposals and quotations. (`react-web-preview`)

- The React proposal/template PDF editor is more compact: templates open from an **Explorar plantillas** dialog with descriptions and preview, name and watermark share a row, and title, subtitle and introduction sit in one auto-sizing editor with a single sticky formatting toolbar (bold, italic, line break, insert variable) that applies to the focused field. The PDF preview stays visible beside the editor. Stored content and PDFs are unchanged. (`react-web-preview`)

- React Propuestas now offers **Duplicate as draft** (a new unnumbered draft with the same content and client), multiple selection with Ctrl/Cmd and Shift plus confirmed deletion of the selected drafts, and a warning about variables that still have no value before issuing or in the details panel. Issued proposals are never deleted in bulk. (`react-web-preview`)

- React now separates Propuestas (flexible commercial documents) and Presupuestos (structured financial quotations) into independent Operations branches, listings, filters and workspace tabs. Each listing opens its own editor; existing proposal resources and confirmed quotation-to-invoice conversion remain in their corresponding modules. (`react-web-preview`)

- Home’s business profile now edits name and contact details directly in React, with separate business-photo and invoice-logo uploads, saved-data setup warnings, and native fiscal settings with document design previews. Drafts survive navigation and failed saves; permissions and explicit saving remain enforced. (`react-web-preview`)

- The React Facturas menu now labels its invoice list “Todas” (“All”) instead of “Emitidas”, making its scope clearer without changing navigation.

- The React left navigation and compact submenus use white surfaces in Claro, keeping blue selection highlights and the existing dark and Claro azul themes.

- React invoice content groups can be created and saved empty, reused, collapsed independently and filled with items, notes or checklists. Moving a member preserves its date, property and amounts; removing a group always keeps its contents. Historical invoice structures are preserved. (`invoice-flat-grouping`)

- Home’s workday is easier to scan with compact week navigation, task counts, distinct working conditions and clear empty states. Upcoming events no longer repeat the selected day’s events. (`react-web-preview`; local, not deployed)

- Recurring receipts gains touch-friendly mobile rows, collapsible filtering and a full-screen selected-series summary with back navigation. Search and filters remain in place while reviewing a series or confirming pause/resume/cancel. (`react-web-preview`)

- Receipt creation now has a dedicated Dates step before Lines, with date validation and retained notes, matching the four-step document workflow. (`react-web-preview`; not deployed)

- Recurring receipts are easier to scan with localized statuses and frequencies, readable next-run dates, series/client search, column filters, clear result counts and responsive rows. Empty searches offer a reset; pause/cancel confirmations remain unchanged. (`react-web-preview`)

- React worker hours keeps the full annual hours/pay list accessible on phones and adds direct payroll PDF download from Reports, preserving the existing scoped entries, reports and permissions. (`react-web-preview`; local, not deployed)

- The React home banking summary makes yearly income, expenses and net movement easier to compare, with consistent chart colours, aligned amounts and a labelled transaction-volume table that adapts to narrow screens. Financial scope and calculations are unchanged. (`react-web-preview`)

- React sections adapt to narrow phones and touch tablets with wrapping headers/actions, contained search and pagination, larger touch controls and readable form text. Expenses and Providers no longer push their actions off-screen; mobile table filters and monetary alignment are retained. (`react-web-preview`) A second mobile audit extends 44px touch targets to global navigation and contextual menus, with narrow and landscape form checks that preserve unsaved input.

- React email now has compact inbox navigation and contextual message actions, more readable message spacing, and a template/signature library with readable document categories, search feedback and protected mobile return navigation. (`react-web-preview`)

- React calendar creation and editing use a contextual panel with a live unsaved preview, compact participant selection, persistent actions and review before confirmation; narrow screens use a full-screen editor without losing the calendar position. (`react-web-preview`)

- React View hours presents saved shifts in compact dated rows with completed/running states, durations, overnight time ranges and contextual edit/delete actions. Monthly summary chips and a record-count footer keep totals and recording hours easy to reach. (`react-web-preview`)

- The React business picker is easier to scan with compact rows, aligned logos and clear entry/favorite actions. Search ignores accents, includes a clear action, and empty search/favorite views offer a way back to all businesses. (`react-web-preview`)

- React Workers → View hours opens a yearly month overview beside the selected worker’s entries, with server-provided hours/pay totals, year navigation, a compact mobile month picker and a direct action to record an empty month’s hours. Existing editing, advances, imports and reports remain available. (`react-web-preview`)

- React business notifications now use a grouped inbox with a responsive detail pane, document metadata and recurrence/document shortcuts. Users explicitly mark their own notifications read or unread; opening details alone does not change read state. (`react-web-preview`)

- React Settings separates navigation from appearance and language, places account/business details alongside preferences on desktop, and stacks compact sections on phones. Theme selections and pending-sync retry feedback are easier to identify. (`react-web-preview`)

- React now serves the main Hexora web address after an explicitly approved early cutover. Flutter remains available at a fallback address for unmigrated workflows, with a retained rollback deployment. Full live workflow parity remains pending. (`react-web-preview`)

- React receipts and itemized quotations reuse the document creation workflow with Manual, AI Chat and JSON modes. Review proposals before applying, retain drafts across modes, and explicitly prepare a saved draft when their AI endpoints require one; receipt and quotation financial rules remain separate. (`react-web-preview`)

- React document review presents the PDF in a framed preview with a draft badge, refresh/expand header and grouped viewing controls. Fit-to-width accounts for the scrollbar to avoid unnecessary horizontal scrolling; document contents and save/issue actions are unchanged.

- React invoice rows support Ctrl/Cmd-click toggling and Shift-click ranges, with visible selection counts and a clear action. Filters remove hidden rows from selection; normal clicks retain document details. (`react-web-preview`)

- Existing receipts now open in a native React client → lines → review/PDF editor with populated values, preserved drafts and confirmed saves. Receipt and itemized-quotation edit menus retain issued-change reasons and reject stale records. (`react-web-preview`)

- Invoices by client gives document rows more vertical room with compact client details, actions and inline filters, and removes the redundant capped table scroller. (`react-web-preview`)

- React invoice AI proposals show clearer line details and localized estimated totals, remove repeated concepts and keep the composer closer to the conversation. PDF availability is explained without a disabled action. (`react-web-preview`)

- React PDF proposals now share the four-step Base template, Data, Sections and Images workflow with live/exact previews. Select a registered client or manual name, configure seasonal visits and edit individual scope items before explicitly saving or issuing. (`react-web-preview`)

- React Plans and Premium separates plan details from feature cards, adds direct management links and explicit business-scoped access requests with pending/error feedback. (`react-web-preview`)

- React quotations group both creation workflows under Nuevo, with compact refresh/export actions, inline filters and clearer pagination while retaining existing export scope and permissions. (`react-web-preview`)

- React AI Assistant now offers a conversational welcome screen, compact expanding composer with Ask/Guided modes, readable messages and contextual financial results. Temporary-session information and confirmed reset make conversation state clearer. (`react-web-preview`)

- Plantillas now has Base template, Data, Sections and Images tabs beside a live quick preview, with text formatting, variable insertion, exact-PDF preview/download and persistent draft actions. Mobile switches between editor and preview without losing edits. (`react-web-preview`)

- React invoices, receipts and itemized quotations share a compact Review workspace with contextual editing, responsive PDF previews and separate save/issue actions. Unsaved changes offer explicit save-and-preview when required by the existing API. (`react-web-preview`)

- Itemized presupuestos now use the invoice-style Client → Dates → Lines → Summary/PDF flow, with the shared line editor, currency selection and saved PDF preview. Draft retention, quotation numbering and explicit save/issue confirmation are preserved. (`react-web-preview`)

- React Servicios now offers native add/edit dialogs with optional duration, work environment, weather sensitivity, preset/custom colors and active status. Compact rows have contextual editing, and failed saves retain input with duplicate protection. (`react-web-preview`)

- Invoice creation’s final step now separates Summary and PDF tabs. The PDF loads on selection after an explicit save; unsaved changes show save guidance instead of an outdated PDF. (`react-web-preview`)

- React Recibos now matches the compact invoice register with status tabs, chronological month groups, aligned totals and a single contextual menu for permitted editing and the detail panel. (`react-web-preview`)

- React invoice editing now keeps issued invoices in the four-step workspace, with native payment controls, validated JSON line editing and saved-PDF preview. Confirmed edits retain change reasons, conflict checks and draft recovery. (`react-web-preview`)

- React bank linking opens a right-side review panel with ranked document matches, combinations, explanations, sorting and manual linking. Existing-link warnings and explicit confirmation help users review reconciliation changes before saving. (`react-web-preview`)

- The React workspace business selector has a clearer logo, more readable business name, and a distinct dropdown affordance with visible keyboard focus.

- Existing React recurrences now open directly in a dedicated rule editor with a change summary, invoice-date controls, date-exclusion picker and template/history tabs. Schedule preview and confirmation remain required before saving future changes. (`react-web-preview`)

- React record tables share compact rows, headers, status chips and pagination. Recurring invoices expose Edit and confirmed Remove through “More actions”; worker/partner and recurring receipt actions use the same accessible menu. Financial values stay right-aligned, with multiline and mobile layouts preserved. (`react-web-preview`)

- React operational tables show more records with shared compact desktop spacing, smaller month headings and aligned financial totals. Invoice editing moves into the three-dot menu; bank and worker controls retain their existing actions with accessible menus. Mobile touch targets and document permissions are preserved. (`react-web-preview`)

- React Presupuestos adds document proposals, reusable templates, reviewed template AI suggestions and a business image library. Save, issue, preview, export and conversion actions keep drafts and permission checks in the React workspace. Live parity validation remains pending. (`react-web-preview`)
- React Presupuestos now includes a native variable workspace with unresolved/custom/automatic filters, override reset and required reasons for issued changes. Contextual row actions open the correct document or itemized editor. (`react-web-preview`)

- React mail now provides full-width Manual composition and a Selective customer → invoices → review panel, with searchable customers, inactive-customer filtering and expandable CC/BCC fields. Switching modes preserves the message and attachments. (`react-web-preview`)

- React email composition now lets users choose a customer's email, search issued invoices and review their PDF attachments before sending. Selected invoices stay with the draft and are checked again before sending to prevent using changed or unavailable documents. (`react-web-preview`)

- Recurring invoices now expose Edit and Remove actions directly in the React list on desktop and mobile. Editing loads the latest saved series; confirmed removal stops future invoices while preserving issued invoices and history, with protection against stale changes and uncertain retries. (`react-web-preview`)

- React recurrence lists now match invoice-table density, search controls, headers and amount alignment, while retaining mobile rows and recurrence-specific filters and actions. (`react-web-preview`)

- React issued invoices now reuse the richer manual line editor and contextual AI proposals, with a direct Edit action in the invoice list. Saving retains the required change reason, confirmation and revision checks. (`react-web-preview`)

- React’s invoice list uses a compact toolbar without repeated business/page headings, keeping status, search, filters and create/refresh actions together.

- React’s business switcher now separates the business label from its name, gives logos a consistent frame, and offers larger identity controls with clearer keyboard focus.

- Workers can review monthly hours, add/edit/delete entries, manage advances, preview/download payroll and calendar PDFs, and review Excel imports directly in React with scoped permissions and retained drafts. (`react-web-preview`)

- React client creation now follows the Flutter General, Location, Classification and Billing tabs, with document-workflow selection, active status, optional fiscal/PDF naming details and client photos. Location is configured after the first save, and photo retries reuse the saved client to prevent duplicates. (`react-web-preview`)

- React invoice AI now has the Flutter-style welcome prompts and compact image/PDF composer, with recoverable failed requests, proposal review and separate PDF-generation feedback. Applying a proposal still requires confirmation and leaves the invoice unsaved. (`react-web-preview`)

- React notifications are easier to scan with message excerpts, clearer unread indicators, compact filters and a mobile-friendly list. Viewing still preserves read status and business scope. (`react-web-preview`)

- React invoice lists now show bank linking and transaction counts separately from payment, alongside sending status, taxable base, VAT and total. Month grouping and row actions make the register easier to review; missing link information is explicit. (`react-web-preview`)

- React recurring invoices now use the Flutter-style Client, Name, Template, Schedule and Preview wizard for adding and editing. Selecting a recurrence opens a keyboard-accessible dialog while preserving the list; client selection, draft steps and save protections remain available. (`react-web-preview`)

- The React utility bar uses compact, consistently sized Hexora/business controls with matching chevrons, subtle hover/open feedback and reduced-motion-aware dropdown animation at either bar position.

- React Home now includes agenda and unfinished events, monthly finances, banking charts, recent invoices and private-document summaries, news, weather, working hours and contextual AI draft handoff. Member and administrator views preserve their access boundaries on desktop and mobile. (`react-web-preview`)

- React’s utility bar combines the logo control and business identity into compact clickable controls, shows full business names in tooltips, and keeps missing-location weather text out of the bar. Top and bottom placements share the same layout. (`react-web-preview`)

- React’s main bar defaults to the top for users without a saved position; existing placement preferences remain respected. (`react-web-preview`)

- React’s sidebar uses one compact menu header to collapse or expand navigation, with clear tooltips and preserved open branches. (`react-web-preview`)

- React invoice lines now show concept titles and totals in compact headers, with clear content, financial and organization fields, contextual actions and a draft summary that distinguishes estimates from server-confirmed amounts. Independent groups and document field mappings are preserved. (`react-web-preview`)

- React invoice line and group actions now explain their purpose through localized hover/focus help and a touch-friendly action guide, reusing existing editor descriptions and examples. (`react-web-preview`)

- React Email offers a clearer sender list, more reading space, independently scrolling panes and compact mobile controls. Inline image data no longer overwhelms plain-text messages; full addresses remain available in message details. (`react-web-preview`)

- React navigation uses consistent destination icons, compact tree labels, clearer business controls and visible unsaved-tab markers. Active tabs stay fully visible when switching or resizing, without changing the existing palette or destinations. (`react-web-preview`)

- React Telegram now uses the reference two-pane layout with a compact header, colored chat avatars, persistent search/category controls and a full-height conversation panel. (`react-web-preview`)

- The React workspace’s Chrome-style tabs use smaller labels and icons with tighter horizontal spacing, fitting more tabs without shrinking their click targets.

- React invoice lines now expose property/unit, work concept and service date using the existing document format, with a clearly editable description and native checklist blocks. These details survive draft saving and appear in review; explicit grouping, payment editing and unsaved monetary totals remain outside this migration. (`react-web-preview`)

- React now keeps all navigation destinations in one expandable tree, with compact flyouts and remembered branches, giving the workspace the width previously used by a second sidebar. (`react-web-preview`)

- React bank movements now offer document linking, linked-document viewing, saved notes, local “not applicable” reasons, authorized finance-chat sharing and details. Link changes require confirmation; failed requests retain input. (`react-web-preview`)

- React invoice sending now lets users open each attachment’s PDF from the send review before confirming, with loading, retry and close controls. (`react-web-preview`)

- The React Business Chat preview now supports text messaging with a searchable conversation sidebar, date separators, distinct sender identities, mobile conversation navigation and protected per-conversation drafts. Uncertain sends are locked against duplicate retries; attachments and advanced management remain in Flutter. (`react-web-preview`)

- React’s Claro azul appearance now matches Flutter’s dark-blue sidebar, tab bar and workspace bar while retaining light-blue content and readable light controls and popovers.

- React invoice creation step 3 now uses compact expandable line cards, a focused toolbar, reorder controls and draft saving beside the saved-total summary, with responsive navigation closer to Flutter. Advanced line modes and payment editing remain in current Hexora. (`react-web-preview`)

- The React invoice sending preview groups pending invoices by customer, flags recipient problems, filters by date, and reviews recommended messages and attachments before a confirmed batch send. Pending or uncertain responses are not counted as successful sends. (`react-web-preview`)

- Invoice client selection in the React preview has clearer guidance, a compact selection panel, a recognizable selected-client summary, expandable contact details and a direct history action when this month is empty. Pagination appears only when needed. (`react-web-preview`)

- The React Bank preview now uses a compact search/date toolbar, scrolling transaction table with contact, notes and document references, signed amount badges and range pagination. Existing scoped filters and transaction details remain available. (`react-web-preview`)

- The local React Trabajadores section follows Flutter’s worker/partner directory layout with counts, monthly navigation, hourly-rate badges, filters, list/card views and an inline worker editor. Authorized users can create/edit worker profiles and inspect monthly hours while drafts survive tab changes. Partner linking and advanced time-entry workflows remain in current Hexora. (`react-web-preview`)

- React invoice creation now presents a responsive Dates & terms step with currency, invoice date and an optional local due date, including date-order validation. The due-date control explicitly states that server/PDF persistence is not yet supported. (`react-web-preview`)

- The React calendar now opens in a full-width week view with a compact toolbar, equal day columns, a dedicated time gutter, current-time marker and assignee filters. Calendar tools are collapsible, details appear on selection, and selecting a time slot prepares an event draft. (`react-web-preview`)

- The React Telegram preview now has a Flutter-style chat directory with type filters, unread counts, responsive conversations and recoverable per-chat text/document sending. Connection management, forum workflows and advanced exports still open the existing Flutter experience. (`react-web-preview`)

- The local React invoice creator guides users through client selection with issued-invoice history, dates, manual lines and a review step, retaining scoped drafts and separate save/issue confirmations. Advanced invoice tools remain in Flutter. (`react-web-preview`)

- The React notes preview now displays a responsive To do / In progress / Done board with compact cards, audit details, search, filters and column counts. Editing and board-management actions remain in current Hexora. (`react-web-preview`)

- Selecting an invoice, receipt or quotation in the local React preview opens a Flutter-style right drawer with summary, lines, authenticated PDF preview/download, revision history and previous/next navigation. Mobile uses the full screen; linking and advanced actions retain an explicit current-app handoff. (`react-web-preview`)

- The React preview login now follows Flutter’s welcoming two-column design, with responsive mobile layout, English/Spanish controls, password visibility and public news. Registration, recovery and mobile downloads retain the existing Flutter destinations. (`react-web-preview`)

- The local React workspace uses Flutter-style tabs with a folder menu for open/recently closed sections, overflow arrows, larger labels and a seamless active tab surface. (`react-web-preview`)

- The React preview migrates quick preferences into the workspace bar: navigation layout, item display, top/bottom placement, visibility, four appearance choices and English/Spanish now use the existing user-preferences API, with recoverable save failures. (`react-web-preview`)

- The React invoice list uses a compact header with Income tools beside the title and actions, leaving more vertical room for invoices while retaining a wrapping mobile layout.

- The React left menu follows Flutter’s grouped module switcher and unified/split layouts: Income tools and client directories appear contextually, subpages retain parent selection, and compact mode preserves collapsed sections. Keyboard/outside-click dismissal and mobile popup sizing keep destinations reachable; calendar, map and notifications remain available to business members. (`react-web-preview`)

### Feature

- Create Group in React now guides users through existing business fields one question at a time, with editable answers, optional form mode, session drafts and explicit final confirmation. The layout adapts to desktop and phone; uncertain saves and logo retries are protected against duplicate groups. Local implementation; live validation and deployment pending. (`react-web-preview`)

- React Bank adds tree navigation for import and analytics, native confirmed Excel statement uploads, calendar/settlement comparisons and per-statement data freshness. Existing permissions and workspace tabs are preserved. (`react-web-preview`)

- React Telegram now opens forum topics with separate message/attachment drafts and exports chats as JSON/JSONL ZIP archives with filters, progress, confirmed cancellation and authenticated downloads. These actions no longer require Flutter; earlier Telegram migration boundaries below are superseded for topics and exports. (`react-web-preview`)

- React Bank → Graphs adds yearly/monthly trends, income and expense split, movement volume, average movement, top merchants, ticket sizes, linked proportions and daily activity, with retained statement/period filters and readable data tables. Available in the local preview; live banking validation remains pending. (`react-web-preview`)

- React Proveedores now includes an Add provider form with contact, tax, full address and notes fields, protected drafts and list refresh after saving. (`react-web-preview`)

- React Notes now supports creating, editing, changing status, deleting with an audit reason, and configuring advisory column limits, with protected drafts and native dialogs. (`react-web-preview`)

- “Facturas por cliente” now opens natively in React with server-filtered client search, invoices, receipts, quotations, monthly statistics and contract PDF management. Document creation carries the selected client into the editor; client and business data stay isolated. (`react-web-preview`)

- React document previews share an integrated PDF viewer with fit-to-width pages, zoom, optional thumbnails, expanded viewing and original-file download/print controls. Invoice, receipt, quotation/template, sending, AI and expense previews preserve their existing PDF files and access rules. (`react-web-preview`)

- React operational tables now offer Excel-style header menus for sorting, value selection, text matching and date/number ranges. Column filters survive tab switches and reset when changing business; server-paginated sections clearly label loaded-page filtering. (`react-web-preview`)

- React invoice drafts now support date, property/unit and custom groups with inherited values, individual overrides and ungrouping, plus contextual AI chat with attachments, reviewed proposals and PDF preview. Changes remain in the local preview pending live validation. (`react-web-preview`)

- React Email now supports conversation reading, compose/reply/forward with attachments, read/unread and folder actions, mailbox verification/sync, and reusable signatures and templates. Drafts survive tab changes and uncertain sends block accidental duplicates. (`react-web-preview`)

- The React preview supports manual expense creation with document upload, a persistent PDF/image preview, data entry, financial summary and explicit review before saving. Advanced expense workflows remain in Flutter. (`react-web-preview`)

- The local React recurring-invoices screen now includes client/concept search, filters, sorting, responsive rows, recurrence details, generated invoices and activity. Authorized users can preview server-calculated dates and amounts, create/edit schedules and lines, pause/resume/cancel series and explicitly generate the next invoice, with draft retention and protection against uncertain or duplicate writes. (`react-web-preview`)

- The local React assistant preview supports guided choices alongside structured results, with server-provided totals, pagination and date filters for banking and invoice breakdowns. Confirmation/export workflows remain in current Hexora. (`react-web-preview`)

- The local React Income preview now opens native screens for client classification, basic client/service creation, per-client invoice statistics, existing recurring-series management, single-invoice sending and quotation conversion. Changes require confirmation; advanced recurrence creation, bulk classification/sending and complete analytics remain in current Hexora. (`react-web-preview`)

- The local React business Home now brings together invoice/client statistics, creation shortcuts, fiscal profile, plan information and the AI assistant entry point. Missing or failed data stays explicit instead of appearing as zero or an active plan. (`react-web-preview`)

- The local React Calendar now offers month/week/day views, tasks, event editing, reminders and assignees, business hours, completion photos, and reviewed AI event/route planning. Full Flutter parity and authenticated validation remain pending. (`react-web-preview`)

- The local React income preview now supports creating and saving standard invoices, receipts and itemized quotations, adding/removing lines, explicit issuance and reason-required edits to issued documents. Draft retention, save confirmation and uncertain-result protection help prevent lost work and duplicate submissions; advanced workflows remain in the current app. (`react-web-preview`)

- Bank in the local React preview now displays business-scoped transactions and statement history, with date/type/search filters and transaction details. Premium and administrator checks remain in place; connections, importing and reconciliation still use current Hexora. (`react-web-preview`)

- The local React workspace adds a shared bottom bar for business switching, quick preferences, profile and notification access, plus forecast data from the existing weather API. Downloads and member management remain explicitly linked to current Hexora. (`react-web-preview`)

- Funciones Premium in the local React preview now shows the selected business’s recorded plan, billing terms and access to email, banking, AI and route optimization. Missing terms remain unspecified; activation and billing changes stay in the current app. (`react-web-preview`)

- The local React preview opens with a bilingual welcome page, published updates and searchable, locally favorited businesses. Users explicitly choose their business before entering its workspace and can return to the chooser. Profile and business creation remain in the current app. (`react-web-preview`)

- The local React preview includes Notas / Notes for business members, with searchable notes, status filters, pagination, client/assignee details and due dates. Creation and board editing remain in the current app. (`react-web-preview`)

- The local React preview now groups all 14 Income submenu entries under Clients, Invoices, Itemized quotations and Receipts. Migrated lists open in React; unmigrated workflows are explicitly labeled with a handoff to the current app. Section collapse preferences survive compact mode. (`react-web-preview`)

- The local React preview includes Telegram account selection, chat search, paged history and authenticated document downloads, clearly identifying accounts as personal rather than business-owned. Sending, uploads, topics and exports remain in the current app. (`react-web-preview`)

- The local React preview includes Settings with synchronized workspace language, theme and compact-menu controls, plus account and current-business information. Advanced business settings remain in the current app. (`react-web-preview`)

- The local React preview includes Gastos / Expenses with server-side search, date filters, pagination and expense details, preserving server-reported amounts and business isolation. Uploads, OCR, editing and reconciliation remain in the current app. (`react-web-preview`)

- The local React preview adds AI Assistant questions and follow-ups for authorized businesses, with retained drafts and recoverable errors. Proposals require review in the current app. (`react-web-preview`)

- The local React preview includes business-scoped notifications with message details, unread/important filters and older-message loading. Viewing preserves read status; notification actions remain in the current app. (`react-web-preview`)

- The React preview includes a business Email section with folders, search, paginated messages and a message reader, respecting administrator and Premium email access. Sending and mailbox management remain in the current app. (`react-web-preview`)

- The local React preview includes an interactive client-location map, searchable saved locations and a usable location list if map authentication fails. Editing and routes remain in the current app. (`react-web-preview`)

- The local React preview includes Business Chat conversation browsing, message history and older messages for authorized business members. Sending and conversation management remain in the current app. (`react-web-preview`)

- An isolated React web preview is under development alongside Flutter, with a familiar workspace plus read-only invoices, quotations with search/status filters and PDF downloads, clients, services, provider and worker directories and a monthly calendar agenda against the existing API. It is local-only and does not replace the current application. (`react-web-preview`)

- Businesses can choose Inter, Lato or DejaVu Serif and adjust document text size from 90% to 120%, with previews and saved typography for newly issued standard documents. (`unified-commercial-document-design`; draft in backend `release-notes/unified-commercial-document-design.md`)

- New invoices can mix standalone concepts with independent date, property and custom groups; groups and concepts can be reordered, moved and ungrouped while preserving their values. Organization, including empty groups, is saved and reflected in the PDF. (`invoice-flat-grouping`)

- Receipt and quotation editors now offer a visible AI creation chat with PDF/image attachments, editable line proposals and an unsaved PDF preview before applying changes. (`document-creation-ai-chat`)

- New invoices can organize items by service date, property/unit or named groups in the editor and PDF, while keeping item order and totals; existing Demo invoices can opt in through an explicit edit. (`invoice-flat-grouping`)

- Business members can choose and reorder the four shortcuts beside Home in the mobile bottom menu for each business, with their choices synced across devices. (`custom-mobile-bottom-navigation`)
- Calendar administrators can open the existing AI visit planner directly from the calendar, dictate a request when speech recognition is available, and review multi-visit route proposals with numbered map stops, road-based travel estimates, manual ordering, conflict checks, and explicit confirmation in the current application language. (`calendar-ai-assistant-entry`)
- Registration now preserves a validated sales referral code so the backend can attribute the user's first business to the responsible commercial agent. (`sales-management-platform`)

- Business users can create or refine reusable presupuesto PDF templates with a guided AI chat, review the proposed structure, apply it to the editor, preview it and save it through the existing template flow; unrelated requests leave the draft unchanged. (`presupuesto-template-ai-builder`)
- Authorized users can edit issued invoices, receipts, and presupuestos with AI chat, review the complete proposed line set, and save changes through each document's audited version flow. (`issued-invoice-ai-editing`)
- Customers can be configured for invoices, receipts, or both; customer details show the enabled workflows while retaining access to existing documents. (`customer-document-types`)
- Team Chat is included in the standard Hexora plan for every business and opens directly for authorized business members. (`team-chat-standard-plan`)
- Time & Pay is included in the standard Hexora plan for every business, with direct access, useful empty states, and localized permission or loading errors. (`time-pay-standard-plan`)
- Every business can use customer maps, today's scheduled visits, directions and saved manual routes, while route optimization and visit analytics are clearly offered as Premium actions. (`free-business-maps`)
- Businesses can choose an invoice accent color and one of three document formats, with the selected appearance preserved on issued invoices. (`custom-invoice-appearance`)
- Added a bilingual invoice sending center under Invoices, grouping issued invoices by customer with issue-date filtering, customer selection, pending, history, and needs-attention views for failed sends, missing emails, template readiness, safe retries, and manually confirmed PDF email sending. (`invoice-sending-center`)
- Select draft invoices with Shift-click or Ctrl/Cmd-click and issue only the selected drafts with a counted confirmation. (`selected-draft-invoice-issuance`)

- Added categorized predefined messages for individual or multiple invoices, receipts, and budgets, including category-specific defaults and filtering while composing email. (`purpose-specific-message-templates`)
- Added compact News & Updates panels to authentication and Home, plus a complete bilingual news history with category filters and pagination. (`hexora-news-updates`)
- Added a protected platform administrator interface for preparing, previewing, publishing, and archiving announcements. (`hexora-news-updates`)
- Added business level invoice language selection and applied it to invoice editing and preview flows. (`multilingual-invoices`)

### Improvement

- Propuesta detail panels now match invoice and receipt navigation and responsive workspace surfaces, keeping shared document actions in the header menu. (`workspace-surface-hierarchy`)

- Banking transaction lists now use transparent inactive rows, white selected/active rows with blue indicators and compact white headers, with equivalent dark-mode surfaces. (`workspace-surface-hierarchy`)

- Worker monthly hours now keep unused space blue, with compact white year/detail controls and white selected months instead of a full-height white panel. (`workspace-surface-hierarchy`)

- Propuestas now keeps its list on the blue workspace, with a compact white toolbar, transparent inactive rows and consistent selection colors across desktop and mobile. (`workspace-surface-hierarchy`)

- Invoice, receipt and quotation rows, client search selections and service rows now share consistent selection surfaces; services retain clear selection in dark mode without hover shadows. (`workspace-surface-hierarchy`)

- Business-document and review selections now use consistent white surfaces, invoice and expense review rows stay transparent when inactive, and client rows and Telegram filters follow the shared light/dark selection colors. (`workspace-surface-hierarchy`)

- Shared navigation, lists, cards, search and table controls now use a consistent light-blue workspace with compact white functional surfaces and clearer selection states, including dark-mode equivalents. (`workspace-surface-hierarchy`)

- Worker and partner directories use the blue workspace canvas with a compact white tabs-and-filters toolbar, white selected rows and content-sized editing forms, keeping unused space light while preserving compact details and responsive save/remove actions. (`workers-directory-detail-layout`)

- Business document design settings use the available workspace width, keeping controls compact and giving the preview more room on wide screens.

- AI, document and team conversations share clearer chat surfaces and inputs. Calendar planning retains selected-date context in an adaptable panel, and quotation-template proposals can be reviewed on narrow screens. (`global-chat-design-system`)

- Receipt and quotation creation menus now match invoice navigation sizing, with expand/collapse above the steps and independent menu state.

- Document design samples show a distinct Compact arrangement and a refined Modern header with readable business names across invoices, receipts and quotations. (`unified-commercial-document-design`; draft in backend `release-notes/unified-commercial-document-design.md`)

- Invoices, receipts and quotations share creation-mode controls and responsive chat/draft navigation. Receipt conversations survive mode switches, and receipt/quotation editors fit the available workspace while keeping document-specific actions. (`document-creation-ai-chat`)

- Receipt and quotation creation now use the invoice editor's Manual / AI chat / JSON menu and an inline conversation and draft workspace, so users can review proposals without leaving the document step. (`document-creation-ai-chat`)
- Converting a quotation into an invoice now shows clearer invoice-type choices, advance presets, estimated financial totals, billing progress and linked invoice history before the draft is created, while retaining backend-controlled availability and final calculations. (`quotation-invoice-conversion-review`)

- Invoice AI now creates standard items within the selected grouping, keeps existing custom groups and informational blocks when applying suggestions, and previews proposals with the selected grouping. (`invoice-flat-grouping`)

- Invoice editors can add multiple independent date or unit groups, including empty groups, and add items that inherit the selected group value. (`invoice-flat-grouping`)

- Invoice blocks now use readable labels above compact inputs, clearer unit selection, and contextual header chips for unit codes, dates, discounts and non-billable status across desktop and mobile layouts. (`invoice-block-input-clarity`)

- Invoice creation now starts with Ítem for labour and other charges; Checklist, Nota and Estructura show only informational controls, while existing Trabajador data is preserved. (`invoice-block-action-simplification`)

- In the invoice sending center, an invoice sent outside Hexora can be marked as sent manually after confirmation, so it leaves the pending list without claiming that Hexora sent another email. (`invoice-sending-center`)

- Invoice sending now shows the business email footer, lets users create or edit it in place, and provides an explicit control to attach or omit it from the emails being reviewed. (`invoice-sending-center`)

- Invoice-wide notes now have a consistent editable field in the invoice form and AI review, with customer visibility guidance, removal with undo, and an unsaved-change indicator. (`invoice-global-notes`)
- Invoice AI now offers an unsaved PDF preview beside the line editor, using the current invoice template and proposed lines, totals, discounts, and invoice-wide note. (`invoice-ai-live-preview`)
- Invoice AI chat now displays its written reply beside each proposed draft and flags units left unresolved when users ask for a unit review. (`invoice-global-notes`, `invoice-line-measurement-units`)
- Invoice measurement units remain editable in the compact invoice line editor when integrating the unit workflow. (`invoice-line-measurement-units`)
- Invoice, receipt, quotation and expense tables now keep document counts on the left while aligning taxable base, VAT and final totals with the monetary columns on the right, with a compact responsive layout on narrower workspaces. (`aligned-financial-table-summaries`)
- Invoice AI now proposes a separate invoice-wide note and shows it for review before saving, so shared context does not repeat under individual concepts. (`invoice-global-notes`)
- Invoice lines now preserve explicit measurement units such as hours, items and metres through AI review, manual editing, saving and PDF output; ambiguous units remain unset for user confirmation. (`invoice-line-measurement-units`)
- Invoice design settings now show the actual sample PDF for the selected format and colour, with a retry option when the preview cannot load. (`unified-commercial-document-design`)
- Open workspace tabs can now be searched and managed from one compact panel, grouped by recent use and tab order, with keyboard navigation plus permission-safe restoration of recently closed tabs per user and business. (`workspace-tab-search-management`)
- Premium features can be opened directly below the AI assistant in the main navigation and Home, including when the Plans workspace tab is already open. The duplicate Settings shortcut has been removed. (`workspace-premium-plan-management`)
- Invoice design settings now render the actual sample PDF for the selected format and colour, with clear loading, permission and retry states when the preview cannot be loaded. (`custom-invoice-appearance`)

- Document design settings now show logo, style and colour beside a realistic A4 sample of an invoice, receipt or quotation on wide screens and stack on phones, with a compact logo block, clearer selected style, checked preset colours, a full-screen preview and the settings tab renamed to Documents. The preview uses sample data and never creates or numbers documents. (`custom-invoice-appearance`)
- Calendar AI planning now has a clearly labelled action beneath New event in the expanded calendar menu, while retaining the compact toolbar shortcut. (`calendar-ai-assistant-entry`)
- Selecting a receipt or proposal opens a summary-first right-side panel matching the invoice workflow, with data and line sections, separate PDF preview and history access where supported, while keeping the document list visible and editing actions explicit. (`unified-document-detail-panel`)
- Telegram now provides a visible section refresh action with loading feedback and retryable errors, keeping the current workspace data when a reload fails.
- The main module selector and its compact/expand action now share one aligned navy navigation header across unified and contextual sidebars, with independent hover and click areas; 52 px compact rails release space to the workspace and preserve saved section preferences. Opening and closing the selector now synchronizes a subtle four-square rotation, chevron turn, fade and vertical reveal, including smooth reversal and reduced-motion support. (`independent-compact-navigation`)

- Business creation and settings now let owners optionally set a primary sector and add multiple activities, which Hexora AI uses to tailor examples and suggestions. (`business-profile-ai-context`)
- Document settings now apply one Classic, Modern, or Compact design and business colour to invoices, receipts, and quotations, with document-specific previews, a clear historical preservation notice, and localized save and connection fallbacks. (`unified-commercial-document-design`)
- AI generated invoice lines can now be moved up or down during review, with their descriptions, prices, tax, source references, and stable draft identities preserved when the reordered invoice is saved. (`invoice-chat-line-reordering`)
- Business maps now keep Azure Maps, location editing, address search, scheduled visits, manual routes, and Google Maps directions in the selected English or Spanish language, with actionable fallbacks for permissions, connectivity, provider failures, and missing customer locations. (`free-business-maps`)
- Calendar planning and issued document AI now provide localized English and Spanish guidance for missing locations, expired sessions, permission failures, invalid proposals, connectivity problems, and unavailable services instead of exposing technical exceptions. (`calendar-ai-assistant-entry`, `issued-invoice-ai-editing`)
- Receipt and presupuesto line chats now keep proposed edits unchanged after unrelated questions, and only enable Apply after a relevant revision. (`issued-invoice-ai-editing`)
- Compact navigation now shows every authorized destination as a centered icon with localized tooltips and group separators, while expanded navigation restores each section's saved collapse state. (`independent-compact-navigation`)
- Plans and Premium now opens as a business-scoped workspace tab from the selected business's Home section, Settings and premium prompts, with a compact plan summary, localized backend-provided free-period dates and responsive Premium feature management. (`workspace-premium-plan-management`)
- Mi plan now provides a responsive subscription dashboard with actual plan periods, trial progress, financial terms, dynamic Premium counts, associated entitlements, standard feature descriptions and direct billing support. Unknown dates and costs remain clearly unavailable instead of being estimated. (`workspace-premium-plan-management`)
- Mi plan now shows the current plan, subscription status, free-period end date and remaining days side by side with a Premium overview, followed by a lightweight "Included in your plan" list. When no end date is recorded, a subtle note explains it instead of headlining the missing date. (`workspace-premium-plan-management`)
- Premium features now appear in a responsive one-, two- or three-column grid with concrete capabilities, subtle lock icons, blue outlined Request access, Request pending and Manage actions, and a clear note that Premium features are optional paid add-ons. Pending requests stay with the business they were sent for. (`workspace-premium-plan-management`)
- Invoices created from a recurrence now show a small blue repeat icon with an explanatory tooltip instead of a recurrence month warning.
- Recurrence tables now provide Excel-style header menus for sorting and filtering clients, concepts, frequencies, next issue dates, amounts, and statuses.
- Recurring invoice and receipt drawers now let authorized users generate the selected active recurrence immediately.
- Recurring invoices combine search, filters, sorting, refresh and creation in one compact desktop toolbar, leaving more room for the list and wrapping controls on smaller screens.
- Expanded main navigation now uses the available safe viewport height, keeps compact section spacing, and only scrolls when all destinations cannot fit at once.
- Each business Home now shows its current Hexora plan and free-period status inside the Business section, and opens the full plan screen directly without requiring users to search Settings.
- Invoice sending now uses the server's recommended predefined message for the number and language of each customer's invoices, including a suitable category message when no default was selected. (`invoice-sending-center`)
- Invoice sending now lets customers with valid email addresses be selected independently, shows the business sender, and previews the chosen predefined or standard message before confirmation. (`invoice-sending-center`)
- The sending confirmation now uses a responsive outbox-style customer list and email preview, with review search, filters, per-customer exclusion, live totals, business signatures, and individual PDF preview actions. (`invoice-sending-center`)
- Bulk invoice sending now shows determinate per-email progress, live queued/sending/sent/error customer states, success and failure totals, and a completion summary that remains available after in-app navigation. (`invoice-sending-center`)

- Invoice sending now uses a compact responsive table with horizontal statistics, unified search and date filters, page-aware bulk selection, expandable email details, clearer status colors, and an anchored review bar. (`invoice-sending-center`)

- Message language remains available in the redesigned template editor, with unsaved-change tracking for language changes. (`invoice-sending-center`)

- Email template management is now a compact, searchable workspace with document filters, an email preview, clearer default settings, and safeguards for unsaved changes. (`purpose-specific-message-templates`)
- Ask mode offers editable Spanish and English question suggestions for income, expenses, unpaid invoices and income by client. Structured answer tables and summaries format monetary values using the interface language and currency. (`insights-question-suggestions`)

- Manual expense creation now shows expandable progress steps, explains unavailable steps, and reuses save validation before review while preserving the draft and document preview. (`expense-creation-stepper`)

- Desktop chat now follows the shared workspace menu layout: white sidebar, compact conversation rows with blue selection and unread badges, and tabs beside the sidebar.

- Chat exposes new team conversations, incidents and member access directly in the workspace sidebar, including icon-only navigation, according to the user's permissions.

- Workspace utility buttons use evenly spaced standalone icons with individual interaction states, and the member icon opens the Members area while showing live online presence. The bottom navigation has a clean upper edge without a divider above the Hexora logo.

- Home opens the complete news history in a responsive dialog, preserving the current workspace instead of navigating to a separate legacy screen.

- Recurring invoice details use a continuous pale background with distinct white cards and a separate save bar, removing the large white outer frame.

- Home now groups business search and news in a responsive overview with a pale blue surface, profile completion, useful shortcuts and an accessible quick guide. Its workspace dashboard now also provides a collapsible, in-page sidebar for quickly reaching business details, financial information, activity, tasks, documents and news. (`home-workspace-overview`)

- Web sign-in and registration use a pale blue background, clear Hexora branding, a business introduction with feature tiles, and news alongside the authentication form.

- Announcement loading failures remain isolated from authentication and Home so users can continue working normally. (`hexora-news-updates`)
- Business profile loading now uses a subtle pulsing skeleton and animated status instead of legacy spinners.
- The Add event dialog now fits its content on desktop (about 800px wide, up to 90% of the screen height), orders fields as title, client and main service, schedule, and assigned member, shows the event duration, explains why client or service cannot be chosen when the business has none, and keeps validation and actions in one footer row. (`responsive-calendar-event-editor`)
- Event creation now opens a compact editor from calendar time slots, expands without losing entered information, and adapts between a side panel, dialog, and full-screen layout. (`responsive-calendar-event-editor`)
- Email verification now uses the same responsive, branded experience as login and registration, with clearer status feedback and actions on desktop and mobile. (`consistent-email-verification`)
- Business onboarding now adapts to each setup step, with clearer progress, compact forms, and accessible actions on every screen size. (`compact-business-onboarding`)
- Expanded unified navigation now labels the module selector clearly while retaining its compact icon-only control when collapsed.
- Simplified the Gastos navigation by temporarily hiding unfinished tax-form tools.
- Supplier-invoice totals now remain visible in a sticky footer aligned with their table columns while reviewing expenses.

### Bug Fix

- Business document categories no longer repeat the main Menu header; the category sidebar keeps its own collapse control without duplicating workspace navigation.
- Chat dictation waits for the microphone to start asynchronously and displays recognized speech in the message field without discarding the session prematurely. (`chat-live-dictation`)

- Font and text-size controls are available in the main document settings screen as well as the billing-profile dialog, with saved values restored when reopening settings. (`unified-commercial-document-design`)

- AI proposals for independent invoice groups reject repeated or invalid existing-item references before changing the editor, preventing silent loss of concepts. (`invoice-flat-grouping`)

- Date group and item calendars now open safely for older or future service dates, and temporary empty groups no longer carry over when switching invoices. (`invoice-flat-grouping`)

- Pressing Enter in an invoice work concept now adds another concept line instead of moving into Detail; reopening a multi-concept item no longer repeats its first concept as Detail. (`invoice-block-action-simplification`)

- Previously recorded invoice emails no longer produce a new-send success message when the server skips a duplicate request; an English or Spanish message explains that no new email was sent. (`invoice-sending-center`)

- Invoice email sending now shows preparation feedback while loading the optional signature preview, prevents duplicate review dialogs, and displays composer errors next to Send. Attachment uploads explain why sending is temporarily unavailable, and refreshing invoice counts no longer delays send confirmation. (`invoice-sending-center`)
- Invoice list controls now adapt to the available toolbar width without clipping or showing an overflow warning, and the redundant pending-sends shortcut has been removed from the list header.

- Invoice AI displays a localized explanation when historical-design protection prevents saving, while retaining the user's edits for retry. (`invoice-global-notes`)
- Invoice date fields now distinguish an unchanged value from an explicit removal when copying, saving and reopening blocks. (`invoice-global-notes`)
- Removing service dates in invoice AI revisions no longer leaves old date headings that reapply the removed date. Empty date fields are saved explicitly as cleared. (`invoice-global-notes`)
- Invoice AI can save a global note by itself, keeps existing draft lines during chat, and replaces reviewed line changes without duplicating invoice concepts. (`invoice-global-notes`, `invoice-line-measurement-units`)
- Opening the invoice AI preview safely initializes preview state in an already-open editor. (`invoice-ai-live-preview`)
- Invoice AI chat stays editable after saving, and further line edits or reordering enable saving the updated invoice again. (`ai-invoice-line-workspace`)
- Active workspace tabs now scroll fully into view after activation or viewport resizing, with smooth motion and preserved manual scrolling. (`workspace-tab-search-management`)
- The expanded main menu stays aligned beneath its Menu button during animation, and longer destination labels fit within the panel without horizontal overflow.
- Switching workspace tabs to sections outside the main menu no longer recreates open editors or loses unsaved invoice changes. (`workspace-editor-state-retention`)
- Reopening an existing section from the main menu preserves its navigation state, while changing workspaces clears old cached forms to keep business data separate. (`workspace-editor-state-retention`)

- The expanded main navigation dropdown now matches the width of its dark-blue Menu button instead of extending past the sidebar.

- The document design preview no longer shows a bottom overflow error; it scales with the available space while keeping A4 proportions. (`custom-invoice-appearance`)
- The left navigation remains available when opening Plans and Premium or waiting for the billing profile to load, so users can switch sections without returning Home.

- Restored the visible Menu selector in Telegram and ensured contextual menu actions keep a readable background across workspace sections.
- The main Menu icon and label remain visible in the light theme, with the combined menu and collapse control retaining its navy background. (`independent-compact-navigation`)
- AI revisions made in the line editor now persist correctly when an issued presupuesto is saved, and invoice, receipt, and presupuesto chats require a relevant AI revision before Apply is enabled. (`issued-invoice-ai-editing`)
- Invoice chat shows arithmetic corrections as warnings for review and keeps separately priced text lines from appearing as details of another invoice item. (`invoice-chat-calculation-review`)
- Saving business details no longer hides that business's plan, free-period date or enabled Premium features until the app is reloaded. (`workspace-premium-plan-management`)
- Banking, Email and cooperative Chat keep their module menus and workspace state visible when premium access is required, with the access request shown in the content panel.
- Recurring invoice and receipt screens clear customer and series state when switching businesses and ignore late responses from the previous business. (`customer-document-types`)
- Invoice workspaces discard receipt results and delayed draft lookups from a previously selected business. (`customer-document-types`)
- New proposals now open with the selected business's saved default template, and saved templates can be selected without exposing templates from another business. (`generic-proposal-starter-template`)
- The premium banking access dialog now opens only after an intentional restricted-feature action, never from Home background loading, restored tabs, stale business responses, or inactive workspace tabs. (`premium-banking-dialog-navigation`)
- Business creation now prevents owners from inviting their own email address and shows the specific server, account-limit, session, or connection reason when creation fails. (`business-creation-error-guidance`)
- Closing the client search in Invoices no longer causes the app to fail during the dialog transition.
- Receipt creation now lists every active client, including clients beyond the first 80.
- Recurring invoices and receipts can now be created from every supported layout, and the recurring invoice wizard opens without a client-picker layout error. (`recurring-creation-reliability`)
- Quote editors and mobile quote details now reject documents that do not belong to the selected business. (`selected-business-state-isolation`)
- Banking callback status and live calendar deletions now stay within the selected business, preventing connection or event state from another business appearing in the current workspace. (`selected-business-state-isolation`)
- Telegram worker-hour imports clear the previous business's source, workers and preview rows when the selected business changes, and show the current business name in the source hint. (`selected-business-state-isolation`)
- Client, service and VAT summary screens clear cached records when the selected business changes and ignore late responses from the previous business. (`selected-business-state-isolation`)
- Quick Notes, business Insights and Map views now clear notes, labels, pins and worker locations when switching businesses and reject stale background responses. (`selected-business-state-isolation`)
- Worker directories, monthly summaries, time history, geofenced visits and account setup now reset for the selected business and ignore responses started in the previous workspace. (`selected-business-state-isolation`)
- Workspace modules, notifications and pending or completed event panels now receive a business scoped lifecycle, preventing cached tab and provider state from carrying into another business. (`selected-business-state-isolation`)
- Home no longer displays example activity, tasks, documents, summary totals or a sample user name. It reloads with a clean state when the selected business changes, limits upcoming events to that business, and clears the selected business when the user changes or loses access. (`home-workspace-overview`)

- Invoice sending keeps the reviewed recipient, message, and invoice attachments fixed through confirmation, prevents sending when predefined messages fail to load, and lets Select available clear the selection. (`invoice-sending-center`)
- Date filtered invoice sending now groups invoices under their customers, keeps unlinked invoices visible, and highlights customers without a usable email in red so blocked sends are easy to spot. (`invoice-sending-center`)
- The invoice sending center now shows every issued, unsent invoice in Pending, with customer and invoice details visible even when email or template setup still needs attention. (`invoice-sending-center`)
- Invoice sending keeps in-progress messages out of the sent count and recovers the screen if the list cannot refresh after sending. (`invoice-sending-center`)
- Inicio aligns its menu beside a single workspace tab row instead of placing the menu beneath the tabs.

- Map client panels, dialogs and dropdowns receive clicks instead of passing them to the map underneath; map interaction resumes when popups close.

- Chat keeps a single workspace tab row beside its menu, including after layout changes during hot reload.

- The workspace Members shortcut now opens the existing member-management section with its sidebar, instead of the legacy full-page card. Members uses a single workspace menu without a duplicated tab row.
- Prevented invoice creation from retaining another business's issuer or customer context after switching businesses.
- Kept the authentication news area visible when no announcement has been published and placed it beside the form on wide screens. (`hexora-news-updates`)
- Prevented Flutter Web text fields from losing their active editing element when expanding, saving, or closing the calendar event editor. (`responsive-calendar-event-editor`)
