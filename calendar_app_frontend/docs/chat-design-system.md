# Hexora chat design system

Implementation report, 2026-12-02. Source changes are not deployed. Runtime and device validation remain pending; the user prohibited tests on the VM.

## Product architecture

There are two primary native chat destinations: **Asistente IA / AI Assistant** and **Chat de empresa / Business Chat**. Mobile shortcuts remain **IA / AI** and **Chat**, with Home fixed and saved user selections preserved. Specialised assistants stay inside their modules.

| Family | Entry and existing implementation | State and permissions |
| --- | --- | --- |
| General AI | Insights; workspace module, Home question shortcut and existing assistant entry points | Existing `InsightsChatRuntime`, user/business-scoped history, owner/admin/co-admin and AI feature checks |
| Calendar planning | Calendar toolbar/menu; contextual `InsightsChatSheet` | Existing Insights runtime and event APIs; server resolves authorized workers, clients, calendars, conflicts and routes; explicit confirmation |
| Invoice AI | Invoice create/edit panel | Invoice controller and editor-local conversation/proposal; existing invoice permissions and apply/save/issue workflow |
| Receipt and quotation AI | Document create/edit panel | Shared `DocumentLinesAiChatDialog` with injected send, preview and apply callbacks; document-specific APIs and validation |
| Quotation template AI | Presupuestos → Plantillas | Template-local state, review and apply; existing template save/preview workflow |
| Business Chat | Dedicated global module and configurable mobile shortcut | Independent messages, participants, channels, notifications, delivery and drafts |
| Telegram | Telegram integration | Independent account/chat/topic histories, drafts, attachments and supported sending/export actions |

## Reused and new presentation components

`lib/presentation/shared/widgets/chat/hexora_chat_style.dart` provides:

- `HexoraChatStyle`: semantic canvas, functional, outgoing and hover surfaces; composer decoration and message typography. Light mode uses existing `AppColors.workspaceCanvas` and `AppColors.surface`; dark mode resolves host-theme surfaces.
- `HexoraChatComposerSurface`: configurable visual wrapper. Feature-owned controllers, keyboard handling, attachment selection and sending remain outside it.
- `HexoraChatHeader`: title, contextual subtitle, identity and supported actions; existing specialised headers can retain channel status, navigation and actions.
- `HexoraAIAvatar` and `HexoraChatUserAvatar`: existing sparkle identity and user profile avatar utility.
- `HexoraChatLoading`: accessible generation indicator with reduced-motion support.
- `HexoraChatContextChip`: compact contextual explanation.
- `HexoraProposalSurface`: functional surface around existing specialised proposal content.

Reuse continues for `DocumentAiWorkspace`, `DocumentContentModes`, `PdfInlinePreview`, existing Markdown/table renderers, Insights event/route previews and human-chat message actions. No replacement backend engine or document editor was introduced.

| Consumer | Adoption |
| --- | --- |
| Insights | Host-theme conversation and composer; subtle outgoing messages, neutral AI prose, shared identity and message typography; selected history/request surfaces |
| Invoice AI | Shared composer, workspace/proposal surfaces, identity and loading; existing invoice-specific messages, editing and PDF controls retained |
| Receipt/quotation AI | Shared composer, workspace/proposal surfaces, identities, loading, pending-proposal chip and dialog header |
| Template AI | Shared header, composer, identities, loading and `DocumentAiWorkspace`; proposal outline now available in narrow layouts |
| Business Chat | Shared composer decoration, outgoing/functional message surfaces, selected/hovered conversation rows and selection indicator |
| Telegram | Shared canvas, composer, outgoing/functional messages and selected conversation surface; external identity retained |

White is functional focus in light mode: inputs, selected conversations, proposals, confirmations and previews. Conversation canvas and unused workspace remain light blue. Inactive conversation rows are transparent. Warning and error semantics remain feature-specific. Do not impose white/light-blue literals on dark mode or inherit a navigation-only dark theme into chat content.

## Navigation and contextual state changes

- Existing global route IDs, tab identity deduplication, tab auto-reveal and recently used/closed behaviour are retained. The Business Chat main-menu/tab label now spells out its purpose; the compact mobile label stays Chat.
- Calendar planning opens as a right-aligned panel when its host has sufficient width, with expand/contract/close actions. Narrow screens receive a full-width contextual view. The calendar remains mounted behind the modal panel, so its selected date and filters survive returning. The panel is modal: background calendar interaction requires closing it.
- Selected calendar date is visible in the header/welcome and is supplied as contextual text to the existing event-preview API. Explicit user dates take precedence. Existing backend business/timezone/crew/location/conflict logic remains authoritative. No new calendar model or API was added.
- The calendar panel retains its typed input in the calendar view, scoped to user and business; a guard prevents opening duplicate panels. Existing Insights conversation history is reused. Typed text retention lasts for the calendar view's lifetime, not a new durable store.
- Invoice chat identity follows the owning editor controller. Receipt chat identity includes business and initial document. Quotation chat identity includes business and editor generation, reset when the editing context changes. Saving a new draft for the first time does not reset its chat.
- Receipt/quotation AI responses are discarded if the editor lines changed while generation was in progress. The user can retry with the current data. Applying a proposal clears its pending-apply state.
- Existing manual/AI `IndexedStack` retention and document preview APIs remain in use. No document is automatically issued, and no existing PDF or historical document is migrated.

## Templates and backend boundaries

The audited `presupuestoTemplate` schema contains both reusable content (sections, tables, variables, text) and presentation metadata (page layout, images, header/logo, watermark). It is distinct from business-wide Classic/Modern/Compact appearance. This change only modifies the frontend conversation/review surface; template persistence and historical quotations are untouched.

The backend boundaries remain `routes/insights/insightsRoutes.js`, Insights conversation/event controllers, document `lines/ai-chat` and `lines/ai-preview`, quotation `templates/ai-chat`, Business Chat routes and the Telegram integration. No backend code, endpoint, MongoDB model, delivery mechanism or financial calculation was changed.

## Cross-chat handoff limitation

The general assistant currently has navigation guidance and an optional invoice-editor action, but no complete typed document-proposal transfer contract. Do not show a new “Create document” action promising transfer of a generated invoice/receipt/quotation proposal.

A future handoff must define a validated envelope containing business, actor, document type, existing document/draft identifier, customer, proposal, language and source conversation. The target must activate the existing editor tab and validate identity/permissions before importing for review, with a deduplication identifier to prevent repeated draft creation. Audit whether existing document APIs can accept the proposal before proposing any backend endpoint. Durable recovery would require an explicit persistence decision. No new handoff endpoint or persistence model is required for the presentation changes in this report.

## Validation and release limitations

- Source audit covered navigation, shared/duplicated UI, theme differences, editor state, existing tab reuse, permissions and backend boundaries.
- Targeted Dart static analysis passed with no issues across changed chat consumers, calendar and navigation. Formatting and `git diff --check` passed. Static analysis cannot establish correct rendering, microphone permission behaviour or delivery.
- No tests, screenshots, runtime browser checks, Android/iOS builds or device checks were run on the VM. No deployment was performed. The earlier microphone fix remains in the same working tree.

| Required runtime check | Expected result | Status |
| --- | --- | --- |
| Desktop/tablet/phone container widths, including large text | Conversation and proposals remain usable without overflow | Pending |
| Light, neutral-light, dark and mobile themes | Light-blue workspace and functional focus; readable dark equivalents | Pending |
| Mobile keyboard and safe areas | Composer remains reachable; returning retains context | Pending |
| Calendar selected date, explicit override, crew, conflicts and confirm | Correct proposal, no event created before confirmation | Pending |
| Document switch, manual edits during generation, apply/preview/save | No stale proposal or cross-document leakage; one draft | Pending |
| Template mobile review | Outline accessible before applying, normal template save unchanged | Pending |
| Different users/businesses/roles/features | Existing restrictions and history isolation enforced | Pending |
| Business Chat and Telegram | Attachments, replies, delivery, unread and drafts behave as before | Pending |
| Dictation start/stop/error and late results | Speech visible for review without automatic sending | Pending |

## Modified file map

Paths below are relative to `lib/presentation/` unless stated otherwise.

- Shared: `shared/widgets/chat/hexora_chat_style.dart`, `shared/widgets/documents/document_ai_workspace.dart`, `shared/widgets/documents/document_lines_ai_chat_dialog.dart`.
- Insights: `shared/widgets/insights_chat/insights_chat_sheet.dart`, `insights_chat_runtime.dart`, `sheet/insights_chat_sheet_shell.dart`, `sheet/insights_composer.dart`, `sheet/insights_send_actions.dart`, `sheet/insights_starter_menu_ui.dart`, `widgets/insights_chat_bubble.dart` (the latter paths relative to `shared/widgets/insights_chat/`).
- Calendar: `screens/calendar/screens/calendar/screen/main_calendar_view.dart`.
- Navigation: `screens/workspace/dashboard/layout/wide_layout.dart`, `state/group_dashboard_state.dart`, `tabs/workspace_tab_bar.dart` (latter paths relative to `screens/workspace/dashboard/`).
- Invoice: `screens/workspace/sections/invoices/editor/widgets/form/invoice_content_section/invoice_ai_chat_dialog.dart`, `photo_extract_panel.dart` in the same directory.
- Receipt: `screens/workspace/sections/receipts/editor/sections/receipt_editor_wizard_import_extract_section.dart`.
- Quotation: `screens/workspace/sections/presupuestos/views/presupuestos_view.dart` and its `sections/presupuestos_view_import_extract_section.dart`, `sections/presupuestos_view_payload_section.dart`.
- Template: `screens/workspace/sections/presupuestos/templates/presupuesto_template_editor_screen.dart`, `editor/widgets/template_ai_chat_dialog.dart`.
- Business Chat: `screens/workspace/sections/business_chat/compact_conversation_tile.dart`, `widgets/chat_composer.dart`, `widgets/compact_chat_bubble.dart`.
- Telegram: `screens/workspace/sections/telegram/components/telegram_chat_list.dart`, `telegram_chat_view.dart`.
- Repository documentation: `AGENTS.md`, `CHANGELOG.md`, `release-notes/global-chat-design-system.md`, and this report. Existing microphone draft: `release-notes/chat-live-dictation.md`.
