# Hexora UX/UI Rules

**Scope:** all Hexora user and business modules, including React web and Flutter.
**Last reviewed:** 2026-12-04.
**Purpose:** make each screen consistent, compact, understandable and reliable.

This is the product-level UX/UI contract for new and modified screens. It consolidates
patterns from Hexora's existing design documentation and shared components. It is
not a claim that every legacy screen already follows these rules, and it does not
authorize an application-wide redesign or changes to business calculations.

Use this guide alongside [AGENTS.md](AGENTS.md), the relevant frontend instructions
and the detailed references below. Preserve documented component exceptions. If a
rule conflicts with an existing requirement, resolve and document the conflict;
do not silently introduce another design system.

## 1. Start with the user's task

Before designing a screen, identify:

- The primary task and its main action.
- The current user, business, record and date/filter scope.
- What is saved, what is local and what requires confirmation.
- The loading, empty, error, permission and recovery states.
- The existing shared pattern that already solves this kind of task.

Prefer familiar behavior across modules. Visual consistency must preserve each
module's permissions, data ownership and specialized operations.

## 2. Choose an established screen pattern

| User task | Pattern | Required behavior |
| --- | --- | --- |
| Find and compare records | Searchable register | Compact toolbar, aligned columns, filters, selection, contextual actions and pagination |
| Choose a worker, client, month or conversation | List and detail | Selection in the list determines the detail content; narrow layouts provide a clear return path |
| Create or edit a document | Step editor and review | Retained draft, visible save state, compact lines, review/preview and explicit final actions |
| Monitor the business | Overview dashboard | Short summaries and links to detail; widgets retain natural height |
| Explore a module's sections | Internal tabs | One selected panel, retained section state, no extra workspace tab per section |
| Ask AI or communicate | Conversation and composer | Flexible conversation area, accessible bottom composer, recoverable input and distinct proposal/send states |
| Make a consequential decision | Confirmation dialog | Specific action, affected scope, consequences, cancellation and pending/error feedback |

Do not invent a separate page layout for a task already served by a shared pattern.

## 3. Use available space without stretching content

- The application shell owns viewport height. Pages consume the space it supplies.
- Keep the full flex/grid parent chain shrinkable (`min-width: 0`, `min-height: 0`).
- Use compact natural-height headers, flexible working content and compact bottom
  actions. A shorter workflow step must not unnecessarily move its action bar upward.
- Keep one scroll owner per pane. Avoid competing nested scrollers.
- Allow tables, editors and useful split panes to fill available desktop space.
  Do not stretch rows, short forms, dashboard cards or decorative white containers.
- Use natural page scrolling on narrow/touch layouts where bounded panes harm usability.
- Never subtract guessed sidebar/header heights from nested viewport calculations.
- Preserve PDF/image aspect ratios and readable prose widths.

**Reuse:** React `workspace-layout.css`, `TableWorkspaceLayout` and
`MasterDetailLayout`; Flutter's existing constrained layout and surface widgets.
See [workspace layout](hexora-web-react/docs/workspace-layout.md).

## 4. Preserve the surface and theme hierarchy

| Role | Light-mode treatment | Rule |
| --- | --- | --- |
| Workspace and unused space | Light-blue canvas | Do not fill empty space with decorative cards |
| Inputs, dialogs, useful cards and editing content | Functional surface | Paint only the meaningful content area |
| Inactive data rows | Transparent | Separate with restrained dividers where needed |
| Selected data row | White surface plus accent indicator | Make selection distinct from hover |
| Hover | Subtle tint | Keep keyboard focus separately visible |
| Active navigation | Soft accent surface, accent text/icon and indicator | Stronger than expanded or hovered parents |
| Primary action | Theme primary color | Keep the important action recognizable |

Resolve every role through existing theme tokens. Preserve dark and custom theme
equivalents; never hardcode light-mode colors into a feature. Navigation chrome
must not force the conversation or workspace to use its background.

Use existing typography, spacing, radius and motion tokens. Do not create per-page
palettes or near-duplicate sizes. Reserve stronger type for hierarchy and important
values. Financial figures use tabular numerals.

See [Flutter surface roles](calendar_app_frontend/docs/design/surfaces.md) and
[React theme implementation](hexora-web-react/src/theme.css). Generated PDF artwork
has its own document appearance rules; screen styling must not change saved PDFs.

## 5. Separate navigation, expansion and selection

- Derive the active destination from the route or active workspace tab.
- Synchronize sidebar selection after tab switches, programmatic navigation,
  refresh and business changes. Never use a stale last-click state as the authority.
- Only the active destination receives the strongest navigation highlight:
  accent background, semibold text, accent icon/text and a 3–4 px edge indicator.
- Expansion is independent. Expanded inactive parents use a subtle neutral
  treatment; parents of an active child use restrained accent text/icon styling.
- Reveal the active path when appropriate, while preserving supported manual
  collapse and accordion preferences.
- Compact navigation retains the active indicator and accessible names/tooltips.
- Internal module tabs are distinct from workspace tabs. Select content internally
  without opening another workspace tab; retain the selected section on return.
- Home opens on Resumen initially. Full company/fiscal information belongs in
  Empresa; Resumen provides compact operational previews and links.

**Reuse:** the canonical React navigation tree, workspace store and tab components.
See [sidebar navigation](hexora-web-react/docs/design/sidebar-navigation.md) and
[mobile navigation](hexora-web-react/docs/design/mobile-navigation.md).

## 6. Make interactive rows behave like interactive rows

- If a row visually represents a selectable item, its non-interactive area must
  perform the advertised selection—not just its text or a small chevron.
- Selection updates the corresponding detail pane, header and data scope together.
  During loading, do not present the old record's content as the newly selected one.
- Retain a native button/link or an established accessible table/grid interaction
  for keyboard users. A pointer handler alone is insufficient.
- Row menus, checkboxes, links and embedded controls keep their own behavior;
  prevent a nested action from triggering selection or navigation twice.
- Where multiple selection is supported: plain click selects one; Ctrl/Cmd toggles;
  Shift selects a range in displayed order; Ctrl/Cmd+Shift adds that range.
- Expose selection count, clear selection and permitted actions. Follow the owning
  table's hidden-row/page policy; never silently act on unexpected hidden records.
- Provide an accessible touch alternative when a workflow needs multiple selection.
- Changing the selected item or month must preserve scoped drafts and respect
  pending/uncertain operations. Late responses must not replace the current detail.

**Regression example:** clicking the hours or amount in a worker's month row must
select that month and show its records, just as clicking the month name does.

**Reuse:** [row selection](hexora-web-react/src/components/row-selection.ts),
`RowActions`, `MasterDetailLayout` and the feature's existing selection state.

## 7. Keep registers compact and financially aligned

- Compose controls as **tabs → search → filters → secondary actions → primary action**.
- Let search use remaining width. Use shared date-range controls and conditional
  filter reset. On small containers, expose filters through the shared dialog with
  an active count; do not duplicate live form controls for desktop and mobile.
- Keep headers, body and totals in one native table or the same grid definition.
  Horizontal scrolling and column resizing must remain synchronized.
- Put financial totals in an integrated footer, under their matching numeric
  columns. Account for the actions column and scrollbar through layout—not offsets.
- Show “Totales filtrados / Filtered totals” once; omit repeated amount labels
  when headers already identify them. Use a subtle separator and emphasize final total.
- Keep totals approximately 40–44 px high on desktop when content fits. Pagination
  follows totals. Preserve sticky totals where the architecture supports them.
- Totals describe all filtered records when the complete dataset is available.
  Disclose loaded-page scope when it is not. Never silently substitute page totals.
- Format money consistently by locale and currency. Keep different currencies
  separate; never add them into an unlabeled total or invent missing amounts.

**Reuse:** `CompactPageToolbar`, `DataTable`, `ColumnFilterHeader`,
`FinancialTableFooter` and existing formatting/calculation helpers.
See [compact toolbars](hexora-web-react/docs/design/compact-toolbars.md) and
[table workspaces](hexora-web-react/docs/design/table-workspaces.md).

## 8. Make editing and document status explicit

- Preserve input across steps, workspace tabs, manual/AI modes and responsive views.
  Scope it to the correct user, business and document.
- Distinguish unchanged/saved, unsaved, saving, failed, uncertain and issued states.
  Navigation alone must not mark an unchanged saved form dirty.
- Keep optional details collapsible. In compact line editors, prefer one expanded
  item at a time without discarding other items' values.
- Keep saving, totals and step navigation together in the existing action footer.
  Do not duplicate competing save buttons or summaries within the same flow.
- Continue depends on valid content and workflow requirements, not on whether AI
  was used successfully. Manual creation remains a supported path.
- If PDF preview requires persistence, explain and confirm that requirement before
  entering the review step. Saving a draft must not silently issue or send it.
- A preview must not modify saved business data. Issuance must validate the reviewed
  business content; technical refreshes must not create false edit conflicts.
- When an action is blocked, explain the actual reason and provide a safe next
  step where possible. Unsaved changes offer review/save; busy work says to wait;
  uncertain writes require verification, not a blind retry.
- Reload/discard must clearly explain potential loss of local edits and preserve
  existing confirmation protections.

See [document editing](hexora-web-react/docs/design/document-editing.md).

## 9. Communicate outcomes and provide recovery

| State or event | Feedback | Required recovery/behavior |
| --- | --- | --- |
| Loading content | Local loading state | Distinguish from empty and unavailable data |
| No records | Specific empty state | Offer creation or filter reset only when relevant and permitted |
| Invalid input | Inline field guidance | Preserve values and identify what needs correction |
| Operation pending | Visible progress/busy state | Prevent duplicate submission |
| Confirmed success | Shared toast or existing inline save state | Announce only after backend confirmation |
| Known failure | One clear error | Preserve input; offer retry when repeating is safe |
| Uncertain write | Persistent explanation | Verify server state before repeating; retain duplicate-write lock |
| Significant/destructive action | Shared confirmation | Name the operation, scope and consequences before execution |

Do not toast navigation, search or background refresh. Do not duplicate the same
error in several places. Do not expose raw stack traces, credentials or sensitive
payloads; retain useful technical diagnostics internally.

React uses the single toast service and `confirmation.tsx`. Await confirmation,
keep async confirmation work busy, restore focus and retain scope checks. Browser
alert/confirm/prompt are not application UI. Flutter must preserve its supported
feedback flow; shared React toast adoption is not a claim of Flutter parity.

See [feedback and confirmations](hexora-web-react/docs/design/feedback.md).

## 10. Keep chat and AI understandable

- Share presentation across general AI, document AI and human chat; keep their
  permissions, history, persistence and business logic independent.
- Conversation prose belongs on the canvas. Structured proposals, confirmation
  actions and document previews use functional surfaces.
- Keep the composer near the bottom of its conversation. Auto-grow textareas to
  a reasonable maximum, then scroll internally. Never clip typed text or the cursor.
- Keep information, attachment, voice and send controls clear of the text area.
  Show controls only when the experience actually supports their capability.
- Preserve text, attachments and proposals after failure. Prevent duplicate requests.
- Distinguish idle, generating/retrying, proposal ready, applying, saved and failed.
  A generated proposal is not a saved document; a sent message is not necessarily delivered.
- Proposals provide review/edit/apply actions. AI output never implies confirmation.
- Do not display a large empty proposal panel before there is useful content.
- Respect IME input, multiline editing and existing submission shortcuts.

**Reuse:** `HexoraChatComposer`, the autosizing textarea hook and existing document
workspaces. See [chat architecture](calendar_app_frontend/docs/chat-design-system.md)
and [invoice AI recovery](hexora-web-react/docs/design/invoice-ai-recovery.md).

## 11. Make compact layouts accessible and responsive

- Design for the container width, including an open sidebar or detail pane.
- Preserve the shared component's compact desktop dimensions. Touch controls use
  the existing minimum 44 px target treatment; compactness must not shrink usability.
- Internal section tabs stay on one horizontally scrollable row and reveal the
  selected tab. Adapt other toolbars using their shared responsive behavior.
- Support 320, 360, 390 and 430 px phones, tablet and desktop layouts. Avoid page-wide
  horizontal overflow; a deliberately scrollable table or tab bar is an exception.
- Account for safe areas, browser viewport changes and the virtual keyboard.
  Fixed/sticky actions must not obscure content, focus, errors or the composer.
- Use native semantics, meaningful labels, visible focus, logical tab order and
  keyboard activation. Modal dialogs trap and restore focus and support dismissal
  unless an in-progress operation requires protection.
- Ensure text and controls remain readable in light, dark and custom themes,
  at increased text sizes and zoom. Never communicate status by color alone.
- Localize user-facing copy in English and Spanish. Use existing date, time,
  currency and timezone conventions; never reinterpret financial data for appearance.
- Use established motion utilities. Respect reduced motion, keep collapsed content
  inert, and never delay a business operation until an animation completes.

See [motion](hexora-web-react/docs/design/motion.md) and
[Flutter mobile guidance](calendar_app_frontend/docs/design/mobile.md).

## 12. Reuse and maintain the rules

Before adding a component, search the shared library and the owning feature. Extract
only the smallest reusable presentation primitive. Keep APIs, calculations, access
checks and persistence in the responsible feature.

Do not introduce a new UI dependency, local color palette, toast system, navigation
registry or business-state store just to implement a visual adjustment. Improve
shared components when the problem is shared, then verify their affected consumers.

Keep this guide concise enough to use. Put implementation details in the linked
design documents. New exceptions must name the affected component, explain the
user need and record their verification limits. Update the relevant rule when a
recurring defect reveals a missing expectation.

## 13. Review checklist for a changed screen

- [ ] The primary task/action and current business/record scope are clear.
- [ ] Existing shared layout, theme and interaction patterns are reused.
- [ ] Selection, hover, expansion and focus are distinguishable.
- [ ] Clicking row text, numeric cells and padding performs the expected action.
- [ ] Nested controls and keyboard/touch alternatives work without double actions.
- [ ] Loading, empty, denied, error and recovery states are meaningful.
- [ ] Drafts survive relevant navigation, resizing and recoverable failures.
- [ ] Writes require the existing permissions/confirmation and prevent duplicates.
- [ ] Success is confirmed by the backend; uncertain writes cannot be blindly retried.
- [ ] Totals, currency, scope and historical documents remain correct.
- [ ] Small screens, expanded/collapsed sidebar, themes and text scaling are checked.
- [ ] Focus, scroll, keyboard, reduced motion and safe-area behavior are checked.
- [ ] Relevant tests and production build checks pass; limitations are recorded.
- [ ] Meaningful user-facing changes update the changelog and appropriate bilingual
      release draft. Documentation-only work does not need a customer announcement.

Record what was actually tested: fixture APIs versus live accounts, browser emulation
versus physical keyboards/devices, and implemented versus deployed behavior. A passing
build alone does not establish usability or migration parity.
