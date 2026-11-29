# Hexora Flutter Changelog

Development changes are recorded here. Customer facing copy is prepared separately under `release-notes/` and requires review before publication.

## Unreleased

### Feature

- Added a bilingual invoice sending center under Invoices, grouping issued invoices by customer with issue-date filtering, customer selection, pending, history, and needs-attention views for failed sends, missing emails, template readiness, safe retries, and manually confirmed PDF email sending. (`invoice-sending-center`)
- Select draft invoices with Shift-click or Ctrl/Cmd-click and issue only the selected drafts with a counted confirmation. (`selected-draft-invoice-issuance`)

- Added categorized predefined messages for individual or multiple invoices, receipts, and budgets, including category-specific defaults and filtering while composing email. (`purpose-specific-message-templates`)
- Added compact News & Updates panels to authentication and Home, plus a complete bilingual news history with category filters and pagination. (`hexora-news-updates`)
- Added a protected platform administrator interface for preparing, previewing, publishing, and archiving announcements. (`hexora-news-updates`)
- Added business level invoice language selection and applied it to invoice editing and preview flows. (`multilingual-invoices`)

### Improvement

- Invoices created from a recurrence now show a small blue repeat icon with an explanatory tooltip instead of a recurrence month warning.
- Recurrence tables now provide Excel-style header menus for sorting and filtering clients, concepts, frequencies, next issue dates, amounts, and statuses.
- Recurring invoice and receipt drawers now let authorized users generate the selected active recurrence immediately.
- Recurring invoices combine search, filters, sorting, refresh and creation in one compact desktop toolbar, leaving more room for the list and wrapping controls on smaller screens.
- Expanded main navigation now uses the available safe viewport height, keeps compact section spacing, and only scrolls when all destinations cannot fit at once.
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
- Event creation now opens a compact editor from calendar time slots, expands without losing entered information, and adapts between a side panel, dialog, and full-screen layout. (`responsive-calendar-event-editor`)
- Email verification now uses the same responsive, branded experience as login and registration, with clearer status feedback and actions on desktop and mobile. (`consistent-email-verification`)
- Business onboarding now adapts to each setup step, with clearer progress, compact forms, and accessible actions on every screen size. (`compact-business-onboarding`)
- Expanded unified navigation now labels the module selector clearly while retaining its compact icon-only control when collapsed.
- Simplified the Gastos navigation by temporarily hiding unfinished tax-form tools.
- Supplier-invoice totals now remain visible in a sticky footer aligned with their table columns while reviewing expenses.

### Bug Fix

- Banking and Email keep their module menus and workspace state visible when premium access is required, with the access request shown in the content panel.
- The premium banking access dialog now opens only after an intentional restricted-feature action, never from Home background loading, restored tabs, stale business responses, or inactive workspace tabs. (`premium-banking-dialog-navigation`)
- Business creation now prevents owners from inviting their own email address and shows the specific server, account-limit, session, or connection reason when creation fails. (`business-creation-error-guidance`)
- Closing the client search in Invoices no longer causes the app to fail during the dialog transition.
- Receipt creation now lists every active client, including clients beyond the first 80.
- Recurring invoices and receipts can now be created from every supported layout, and the recurring invoice wizard opens without a client-picker layout error. (`recurring-creation-reliability`)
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
