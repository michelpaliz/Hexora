# Hexora Flutter Changelog

Development changes are recorded here. Customer facing copy is prepared separately under `release-notes/` and requires review before publication.

## Unreleased

### Feature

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
