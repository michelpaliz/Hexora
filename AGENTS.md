# Hexora Flutter repository instructions

These instructions apply to the entire Flutter repository. Preserve narrower `AGENTS.md` instructions if they are added later.

## UX/UI rules

For new or modified interfaces, follow [UX_UI_RULES.md](UX_UI_RULES.md) and its
linked component-specific design documents. It consolidates Hexora's established
layout, selection, navigation, editing, feedback and responsive patterns. Preserve
narrower instructions and documented exceptions; this guide does not authorize a
blanket redesign or imply completed React/Flutter parity.

## Changelog and product announcements

Whenever implementing a feature, improvement, or bug fix:

- Determine whether the change has a meaningful impact on an end user.
- Update the `Unreleased` section of `CHANGELOG.md` for meaningful changes.
- Classify each entry as `Feature`, `Improvement`, or `Bug Fix`.
- Describe the user benefit rather than internal implementation details.
- Prepare bilingual English and Spanish release notes for significant user facing changes.
- Store pending release notes as drafts in `release-notes/`.
- Give each draft a stable `announcement_key`. Before creating a draft, search both the current changelog and `release-notes/` for that key or the same user benefit. Update the existing draft instead of duplicating it.
- If a task changes both Hexora repositories, keep one release note draft in the repository that owns the primary user facing behavior. Reference its `announcement_key` from the other repository's changelog when useful.
- Do not create public announcement drafts for internal refactoring, development only changes, dependency maintenance, or minor styling changes.
- Do not publish announcements or write them to the production database without the user's explicit approval.
- Do not mark a draft approved, verified, released, or ready to import unless that state is supported by the work completed in the task.
- Never present unfinished, unverified, or unreleased functionality to customers as available.
- Include pending release note paths in the final task summary.

Preserve all existing changelog entries and repository instructions.

## Release note draft states

- `draft`: prepared for internal review.
- `approved`: explicitly approved by the user.
- `published`: imported and published through the Hexora announcement administration flow.

New drafts must start as `draft`. Verification and release readiness are separate fields and must remain accurate.

## Global surface hierarchy

- Use the existing light-blue workspace canvas for page backgrounds, chat conversations and empty states. `AppColors.workspaceCanvas` is the current light-mode token; resolve colours through the host theme instead of repeating literal colours.
- Reserve white light-mode surfaces for functional elements: input containers, proposals, confirmation cards, document previews, tables and other actionable content. Do not wrap an entire conversation in a large white card or make every prose message a white card.
- Preserve equivalent contrast and hierarchy in dark mode. Never force light-blue or white colours into dark mode.
- Reuse `AppTypography`, existing colour, spacing, radius and motion tokens. Review mobile and desktop mappings before reusing a surface token: `ColorScheme.surface` and `surfaceContainerLow` do not mean the same visual surface in every Hexora theme. Use semantic chat surface roles when a shared resolver is needed.
- Keep navigation chrome distinct from conversation content. A dark sidebar must not force a dark conversation or composer in light mode.
- Apply these rules when creating or changing interfaces. Broad theme changes require reviewing affected layouts; these rules do not authorize an automatic application-wide restyle.

## Shared chat architecture and navigation

Hexora has three chat families sharing visual primitives, with independent business logic:

| Family | Experiences | Responsibility |
| --- | --- | --- |
| General AI Assistant | Insights and contextual calendar planning | Business intelligence and operational assistance |
| Document AI Chat | Invoice, receipt, quotation and quotation-template assistants | Prepare, edit and review documents or reusable templates |
| Human Communication | Business Chat and integration-specific conversations | Communication between people |

- Provide two primary native chat entry points: **Asistente IA / AI Assistant** and **Chat de empresa / Business Chat**. Use **IA / AI** and **Chat** as compact mobile labels. Preserve existing route identifiers, saved navigation preferences and access checks.
- Keep invoice, receipt and quotation assistants in their create/edit flows. Keep template AI under Presupuestos → Plantillas, separate from creating a quotation. Do not add a global navigation item for each contextual assistant.
- Calendar → **Planificar con IA / Plan with AI** opens the existing assistant with calendar context. Prefer a contextual full-screen view on narrow screens over an unusably narrow side panel.
- Keep external conversations under their integration, such as Telegram. Preserve any supported messaging, attachment and export capabilities; do not assume an integration is read-only.
- The general assistant may guide users to a module. Cross-module proposal handoff is a separate capability: implement and verify document context, permissions and draft transfer before advertising it as available.
- Global assistants help users decide what to do. Contextual assistants help users complete a specific task. Business Chat helps people communicate.

## Shared chat UX/UI contract

- Share conversation surfaces, message typography, input styling, identity presentation, loading treatment, spacing and interaction states across families. Preserve specialised layouts, message actions and capabilities.
- Use one consistent AI identity in AI conversations, and the existing user avatar utilities for people. Human messages must not acquire AI branding. Retain sender names and accessible identity labels; grouped messages may avoid repeated avatars.
- Conversation prose belongs on the light-blue canvas with restrained message differentiation. Place structured proposals, confirmation actions and previews on functional card surfaces. Show proposal title, summary and review status with clear review/apply actions.
- Reuse a common composer visual treatment, with controls supplied only when supported by that experience. Preserve keyboard submission, multiline editing, focus, validation, disabled, retry and draft behaviour. Never show a decorative microphone or attachment button with no working capability.
- Voice input is currently an Insights capability. Document and human-chat dictation require explicit implementation. Where voice is enabled, display interim recognized text, preserve existing typed text, handle asynchronous startup and permission errors, and let users review before sending. Dictation never implies confirmation of an AI proposal.
- Suggestions are contextual in AI chats; do not introduce AI prompts into human conversations. Show PDF previews and attachments only where the underlying workflow supports them.
- Distinguish generating, proposal ready, applying, saved, sending and failed states. Do not claim that a generated proposal is saved or that a sent message is delivered without supporting state. Keep user text and proposals recoverable on failure.
- Keep review and confirmation visible for actions that change business data. A visual refactor must preserve existing permission, confirmation, duplicate-action and validation protections.
- Use available container width for responsive layouts. Preserve the desktop conversation/proposal split where useful and use tabs or full-screen contextual views on smaller screens. Preserve draft state and scroll/focus behaviour when switching views; respect keyboard insets, safe areas, accessible touch targets and text scaling.
- Localize user-facing copy in English and Spanish using existing localization conventions. Include accessible labels/tooltips for icon-only actions, readable contrast and reduced-motion behaviour using existing motion utilities.

## Component reuse and boundaries

Shared presentation now lives in `calendar_app_frontend/lib/presentation/shared/widgets/chat/hexora_chat_style.dart`. Reuse its semantic surfaces, composer surface, header, AI/user identity, loading, context chip and proposal surface. See `calendar_app_frontend/docs/chat-design-system.md` for adoption, scope and validation notes. Do not introduce parallel token sets for individual chats.

Before adding a chat component, inspect the existing implementations below. Extract the smallest reusable presentation primitive with slots/callbacks. Keep API calls, document calculations, proposal application, permissions and persistence in the owning feature.

- `HexoraChatScaffold`, `HexoraChatHeader`, `HexoraChatComposer`, `HexoraMessageList`, `HexoraMessageBubble`, `HexoraAIAvatar`, `HexoraChatLoading`, `HexoraChatSuggestion`, `HexoraProposalCard`, `HexoraConfirmationCard`, `HexoraDocumentPreview` and `HexoraChatEmptyState` are proposed responsibilities, not a requirement to create twelve new classes or rename working components.
- Reuse `DocumentAiWorkspace`, `DocumentContentModes`, existing avatars and PDF viewers where suitable. Extract shared composer/bubble styling incrementally rather than duplicating a complete chat stack for each module.
- Keep Insights runtime/history, document-specific editor state and Business Chat conversation persistence separate. Preserve business/user/document isolation, unsaved drafts, session cleanup, conversation selection and manual/AI mode transitions. Shared UI does not imply shared history or a unified backend engine.
- Preserve document calculations, tax rules, numbering, historical PDFs and saved document appearance during chat UX changes.
- Do not infer access from a user's operational title. Insights currently requires owner/admin/co-admin access and the AI Chat feature; supervisor status alone does not grant access. Keep existing document, channel and external-account authorization checks intact.
- A worker-to-supervisor approval workflow is not created by adding a confirmation card. Do not present an approval queue or review status unless its persistence, permissions and transitions actually exist.

## Chat audit baseline — 2026-12-02

This is a source audit and implementation guide, not a claim that the shared design migration is complete. Frontend paths below are relative to `calendar_app_frontend/lib/`.

| Area | Existing implementation to reuse | Findings / migration boundary |
| --- | --- | --- |
| Insights and calendar | `presentation/shared/widgets/insights_chat/`, `presentation/shared/widgets/insights_chat_fab.dart` | Shared runtime, shell, composer, event previews and routes already exist. Shell uses the host canvas and a separate navigation theme; bubbles and identity widgets remain feature-specific. Preserve scoped history and voice lifecycle. |
| Document layout | `presentation/shared/widgets/documents/document_ai_workspace.dart`, `document_content_modes.dart` | Invoice, receipt and quotation chats already reuse responsive conversation/draft layout and creation-mode controls. Extend these before introducing another scaffold. |
| Invoice AI | `presentation/screens/workspace/sections/invoices/editor/widgets/form/invoice_content_section/invoice_ai_chat_dialog.dart` | Separate invoice composer, message widgets and proposal state; shares the document workspace. Preserve invoice-specific editing, references and PDF preview behaviour. |
| Receipt and quotation AI | `presentation/shared/widgets/documents/document_lines_ai_chat_dialog.dart` | Both use the same chat with injected send/apply/preview callbacks. Message history lives in widget state; preserve editor retention and document scope rather than assuming durable global history. |
| Template AI | `presentation/screens/workspace/sections/presupuestos/templates/editor/widgets/template_ai_chat_dialog.dart` | Own conversation and template-outline UI. Share presentation while retaining template semantics and review/apply flow. |
| Business Chat | `presentation/screens/workspace/sections/business_chat/widgets/` | Existing `ChatComposer`, `CompactChatBubble`, `ChatUserAvatar`, header, inbox and action components. Surface mappings differ from document composers; keep delivery, replies, channel membership and draft behaviour. |
| External conversations | `presentation/screens/workspace/sections/telegram/components/telegram_chat_view.dart` | Includes a composer, scoped drafts, sending and attachments as well as viewing. Preserve integration identity and capabilities while aligning Hexora-owned surfaces. |
| Theme and identity | `theme/colors/app_colors.dart`, `theme/components/card_surface.dart`, `theme/components/hexora_ai_output_tokens.dart`, `theme/typography/`, `presentation/shared/widgets/avatars/` | Workspace canvas and reusable avatars already exist. AI output tokens contain specialised panel/table styling; they are not a complete global chat token set. Audit mobile and dark mappings before extraction. |
| Mobile navigation | `presentation/screens/workspace/dashboard/navigation/mobile_nav_registry.dart` | AI and Business Chat already have distinct selectable entries and permission/feature filtering. Preserve saved selections. |

Backend boundaries inspected: `routes/insights/insightsRoutes.js`, `middleware/requireInsightsAdminAccess.js`, `controllers/insights/conversations.js`, document `lines/ai-chat` and `lines/ai-preview` routes, quotation `templates/ai-chat`, and `routes/communication/chatRoutes.js`. Insights history is scoped by user/business; document APIs and human conversations have independent workflows. Recheck these guards before changing entry points or persistence.

Shared surfaces and presentation primitives have been adopted across the existing families; calendar planning now has a responsive contextual panel and selected-date input, and template proposals are accessible through the compact document workspace. This source implementation does not establish runtime parity. Verify each migrated consumer's desktop, tablet and mobile layout, light/dark theme, keyboard, errors, permissions and draft retention. Respect session-specific verification restrictions; do not run VM tests when the user has prohibited them.

## Product rule: every data modification communicates its outcome

Users must always know whether a meaningful change is processing, succeeded or
failed. Confirm success only after the backend does; report failures clearly,
preserve input and saved state, and offer retry only when repeating is safe.
Use toasts for completed operations, inline validation for input problems, and
the notification centre for persistent events; do not toast navigation, search
or background refreshes. React implementation, rules and migration audit:
`hexora-web-react/docs/design/feedback.md`. Flutter has not adopted this shared
toast system yet; do not claim parity.

## Product rule: compact search and action toolbars

Search screens must prioritize usable content height: tabs → flexible search →
inline filters → grouped secondary actions → primary creation. Consolidate related
page controls when width allows; use a date-range control, accessible icon actions,
conditional filter reset and responsive filter dialogs with active counts. Preserve
permissions, business state, themes and touch targets. React implementation and
future-screen contract: `hexora-web-react/docs/design/compact-toolbars.md`. Reuse
that frontend's shared components; this task does not migrate Flutter runtime UI.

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

## Shared confirmation and feedback contract

React application decisions must use `components/confirmation.tsx` and await the
result, including navigation guards. Use descriptive localized actions; destructive
colour is reserved for deletion. Pass async work through `onConfirm` when the modal
should remain busy. Preserve scope checks, validation and uncertain-write locks;
never blindly retry a possibly completed write. Reuse the sole toast service and
announce success only after backend confirmation. Browser alert/confirm/prompt are
prohibited for application flows; retain beforeunload for browser tab-close protection.
See `hexora-web-react/docs/design/feedback.md` from the parent repository.
