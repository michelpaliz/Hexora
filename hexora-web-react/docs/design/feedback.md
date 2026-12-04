# User feedback and toast notifications

Every meaningful, user-initiated data modification must communicate its outcome:
processing, succeeded or failed. Users should never have to guess.

## Which mechanism to use

| Mechanism | Use it for |
| --- | --- |
| Toast | Confirming a completed operation, or reporting its failure |
| Inline validation | Explaining incorrect input beside the field |
| Loading indicator / loading toast | An operation that is still running |
| Confirmation dialog | Destructive or significant actions, before they run |
| Inline saved status | Frequent automatic saves (no toast per keystroke) |
| Notification centre | Persistent business events (not toasts) |
| Error state | Content or data that failed to load |

Tabs, menus, search, filtering and background refreshes do **not** produce toasts.

## Shared implementation

- `src/components/toast/toast.ts` — the only toast store and API.
  `ToastViewport` is mounted once in the shell. Do not build per-screen toasts.
- `toast.success | error | warning | info | loading(title, { description, action, key, duration })`
  returns an id; `toast.update(id, …)` and `toast.dismiss(id)` manage it.
- `key` deduplicates: a second toast with the same key updates the first in
  place (use one key per operation, e.g. `business-image:logo`).
- `trackOperation(fn, { key, loading, success, error, retry, retryLabel })`
  shows one toast that goes loading → success **only after `fn` resolves**, or
  → error. It re-throws, so the owning feature keeps its own error handling.
- Toasts carry the current user:business scope and are cleared when it changes;
  they never show one business's outcome in another.

## Rules

- **Never show success before the server confirms it.** Fire the success toast
  at the exact point the confirmed result is applied.
- **Retry only when repeating is safe.** After an uncertain write (the request
  may have succeeded), do not offer Retry; offer the existing recovery path
  (e.g. "Reload saved data") and keep duplicate-write locks intact.
- On failure, keep or restore the previously saved state and the user's input.
- One toast per operation; update it rather than stacking.
- Keep field-level guidance inline; do not duplicate it in a toast.
- Long-running operations must also prevent duplicate submissions.

## Design

| Property | Value |
| --- | --- |
| Desktop position | Bottom-right, 16 px from the edges |
| Mobile position (≤700 px) | Bottom-centre, above bottom chrome and safe areas |
| Width | 300–352 px (≤ viewport − 24 px on phones) |
| Radius | 10 px, 3 px semantic left accent, theme surface background |
| Durations | success 3 s · info 4 s · warning 5 s · error 6 s (or explicit persistent) · loading until resolved/dismissed |
| Motion | `[data-motion="toast"]`: fade + 8 px, 200 ms in; 150 ms out; none with reduced motion |
| Visible maximum | 3 (oldest non-loading toast retires first) |

Semantic tones reuse theme tokens: success `--status-done`, error
`--bank-negative`, warning `--status-progress`, info/loading `--primary`. Status
is never conveyed by colour alone: every toast has an icon and a text title.

The viewport measures and stays above the bottom workspace bar, the on-screen
keyboard (`visualViewport`) and any element marked `data-toast-avoid` (chat
composers, sticky form action bars). Add `data-toast-avoid` to new bottom-anchored
controls. Timers pause while the pointer or focus is inside the stack.

## Accessibility

- Two persistent live regions: success/info/loading are announced politely,
  errors assertively. Toast markup itself is not a live region, so nothing is
  announced twice.
- Focus never moves to a toast. Actions and the dismiss button are native,
  keyboard-operable buttons with accessible names; 44 px targets on touch.

## Adoption audit (2026-12-03)

Migrated and covered by browser tests:

| Module | Operations |
| --- | --- |
| Business profile (`use-business-profile.ts`) | Business image, billing logo (loading → success/error, safe retry or reload), profile/fiscal save, reload |
| Client creation (`client-creator.tsx`) | Create client, client photo, service location |
| Document editor (`income/document-editor.tsx`) | Draft save and issue, including the invoice save-before-Review flow |
| Email (`emails/use-mail.ts` `run`) | Send/reply/forward (loading → accepted for sending; failed and uncertain outcomes keep the draft and the existing duplicate-send lock), attachment upload, message actions, account and signature/template saves. Inline status is kept for recovery guidance. Success means the backend accepted the send, not delivery. |

Not yet migrated. These modules write data and currently report outcomes inline
or through their own status text; each needs an owner review of its success
points and retry safety before adopting toasts:

`bank/bank-actions`, `bank/bank-import`, `bank/bank-matches` (link transaction),
`calendar/*` (events, tasks, evidence, business hours, planning),
`dashboard/business-documents`, `dashboard/business-members` (invitations,
permissions), `expenses/expense-editor`,
`groups/create-group`, `income/income-workflows`, `income/invoice-payment`,
`income/invoice-sending`, `invoices/client-contracts`,
`premium/premium-view`, `presupuestos/*`, `providers/provider-editor`,
`recurrences/recurrence-editor`, `services/service-editor`,
`telegram/telegram-export`, `workers/hours-import`, `workers/worker-hours`.

Business Chat sends intentionally have no toast: the sent message appearing in
the conversation is the confirmation, and failures stay beside the composer.

## Shared asynchronous confirmations (2026-12-03)

`components/confirmation.tsx` provides `confirmAction(options): Promise<boolean>`
and one `ConfirmationViewport` mounted beside ToastViewport at the application root. Use
localized title, description, optional information/icon, descriptive confirm/cancel
labels and destructive styling only for actual deletion. `dismissible: false`
blocks cancel/Escape. Native modal semantics contain focus; the cancel action gets
initial focus, and focus returns to the opener when it remains mounted. Never use
browser alert/confirm/prompt for application decisions. The browser-owned
beforeunload warning is the necessary exception for tab-close protection.

For async operations pass `onConfirm`: the dialog disables actions and Escape until
it resolves. Throw to keep the dialog and show an inline error. Errors with
`retryable: false` disable confirmation until the user closes the dialog and follows
the owning feature's recovery flow. Uncertain writes must never offer blind Retry.
The service rejects overlapping requests and cancels pending questions when the
user/business scope changes. It never issues a business request itself.

`confirmMessage(question, action)` is the migration adapter for existing localized
questions. Prefer full options for new flows. **Await every decision**, including
boolean-returning navigation guards and template-selection callbacks. Existing
validation, stale-version checks and mutation locks remain in their owners.

Invoice Lines → Review uses the requested Save draft dialog with separate PDF
explanation and no-issue/no-send notice. Its existing save/reload runs while the
modal is busy. Success updates the single operation toast and enters Review;
failures retain the draft and dialog. Safe validation failures can retry; uncertain
writes keep the existing lock and recovery instructions. Document editor saves and
issues now use loading/success/error toasts after authoritative reload.

### Native/custom dialog audit

All 103 remaining native confirmation call sites were migrated across the shell,
invoice/receipt/quotation editors, AI, calendar, clients, workers, recurrence,
banking, email, Telegram, business management, settings-related profiles, providers,
services, notes and proposal/template workflows. Three native alerts became shared
informational toasts. No prompt call sites were present. Source audit finds no
application alert/confirm/prompt calls remaining.

Existing custom dialogs were inspected: entity editors, attachment/template pickers,
filters, navigation drawers, recurrence forms and invoice sending review contain
specialized forms/review content. They retain their owning validation and accessible
modal semantics; they are not competing yes/no confirmation services. ToastViewport
remains the only transient notification stack. Inline validation, query loading/error
states and persistent notifications remain in their existing roles. The earlier
module toast-adoption list remains relevant: this migration does not add success
toasts to every pre-existing inline-only mutation.

Detailed changed-file inventory and verification limits: [feedback migration audit](feedback-migration-audit.md).

The feedback viewports are mounted once in `main.tsx`, outside SessionProvider and the selected-business workspace. Login, onboarding, business selection, loading/error routes and all workspace modules can use the same services. Business/session changes still clear scoped notices and cancel stale confirmation requests. Never mount a second viewport in a screen.
