# Global feedback migration — 2026-12-03

## Scope and retained behavior

One existing ToastViewport/store remains the notification service. Added one ConfirmationViewport/service, mounted at the application root (including business selection and session screens). Migrated 103 native confirmation call sites and three alert call sites; no prompt calls existed. Current source audit finds no application alert/confirm/prompt calls. Browser-owned beforeunload remains intentionally, because application dialogs cannot protect browser tab closure. Specialized forms, pickers and document sending review dialogs retain their own content and guards.

No backend contract, fiscal calculation or permission rule was intentionally changed. Async decisions are awaited, including navigation, email draft discard and template-selection guards. Cancellation leaves data intact. Busy invoice saves prevent duplicate actions; authoritative reload precedes success and Review navigation. Uncertain writes remain locked rather than offering an unsafe retry. Calendar Escape handling now prevents the originating native cancel event from immediately dismissing the new confirmation. Bank action dialogs explicitly handle Escape after returning from confirmations; confirmation focus cycles between enabled controls and remains inside the busy dialog.

## Changed runtime components

Paths relative to `hexora-web-react/`. This inventory describes this feedback migration, not other concurrent workspace changes.

- `src/main.tsx`
- `src/app/shell.tsx`
- `src/components/confirmation.css`
- `src/components/confirmation.tsx`
- `src/components/toast/toast.css`
- `src/components/toast/toast.ts`
- `src/features/ai/ai-chat.tsx`
- `src/features/bank/bank-actions.tsx`
- `src/features/bank/bank-import.tsx`
- `src/features/bank/bank-matches.tsx`
- `src/features/bank/invoice-bank-link.tsx`
- `src/features/calendar/business-hours.tsx`
- `src/features/calendar/calendar-planning.tsx`
- `src/features/calendar/calendar-view.tsx`
- `src/features/calendar/event-editor.tsx`
- `src/features/calendar/event-evidence.tsx`
- `src/features/clients/client-creator.tsx`
- `src/features/dashboard/business-documents.tsx`
- `src/features/dashboard/business-members.tsx`
- `src/features/dashboard/use-business-profile.ts`
- `src/features/emails/compose-invoices.tsx`
- `src/features/emails/email-view.tsx`
- `src/features/emails/mail-account.tsx`
- `src/features/emails/mail-compose.tsx`
- `src/features/emails/mail-stationery.tsx`
- `src/features/emails/use-mail.ts`
- `src/features/expenses/expense-editor.tsx`
- `src/features/income/document-actions.tsx`
- `src/features/income/document-editor.tsx`
- `src/features/income/income-workflows.tsx`
- `src/features/income/invoice-ai-chat.tsx`
- `src/features/income/invoice-group-controls.tsx`
- `src/features/income/invoice-line-item.tsx`
- `src/features/income/invoice-lines.tsx`
- `src/features/income/invoice-payment.tsx`
- `src/features/invoices/client-contracts.tsx`
- `src/features/invoices/client-invoices.tsx`
- `src/features/notes/note-editor.tsx`
- `src/features/presupuestos/proposal-action.tsx`
- `src/features/presupuestos/proposal-content-fields.tsx`
- `src/features/presupuestos/proposal-operations.tsx`
- `src/features/presupuestos/proposal-template-browser.tsx`
- `src/features/presupuestos/proposal-variables.tsx`
- `src/features/presupuestos/proposal-workspace.tsx`
- `src/features/presupuestos/use-proposal.ts`
- `src/features/providers/provider-editor.tsx`
- `src/features/recurrences/recurrences-view.tsx`
- `src/features/services/service-editor.tsx`
- `src/features/services/service-list.tsx`
- `src/features/telegram/telegram-composer.tsx`
- `src/features/telegram/telegram-export.tsx`
- `src/features/telegram/telegram-pickers.tsx`
- `src/features/workers/hours-import.tsx`
- `src/features/workers/time-entry-editor.tsx`
- `src/features/workers/worker-editor.tsx`
- `src/features/workers/worker-hours.tsx`

## Validation and limitations

- TypeScript and production build pass; existing bundle-size warnings remain.
- Toast and document-editor unit checks: 17 passed.
- Desktop calendar, invoice editor and proposal suites: 64 passed, including nested dialogs, cancellation, template selection, AI proposal overwrite, keyboard focus restoration, dark Spanish UI and reduced motion.
- Mobile invoice editor, proposal and expense suites: 40 passed.
- Invoice save gate tested on desktop and mobile: cancel/Escape sends no request; recoverable failure retains input and permits retry; pending save disables dismissal and duplicate submission; success enters Review with one save and no issue/send.
- Further desktop module checks: 56 passed across bank navigation/import, contextual planning, income workflows, mail operations, Telegram actions and worker hours. Four document-module tests still fail before reaching confirmations because they target the previous sidebar hierarchy (`.navigation-tree > ul > li`). Bank action Escape failures found during that run were fixed and rechecked.
- Final checks: 6 passed (invoice focus/retry on desktop and mobile plus both desktop bank actions), including uncertain saves that retain data and disable unsafe retry. The two mobile bank tests stop at the old “Collapse menu” selector before exercising actions; they are not counted as passed.
- Final nested-dialog regression check: 3 passed (calendar Escape in Spanish/dark/reduced motion, cancelled template replacement, AI overwrite warning).
- Browser tests now operate real accessible confirmations rather than native browser dialog events. Shared test helpers preserve explicit accept/dismiss assertions.
- Earlier broad run exposed stale mobile navigation selectors (hidden desktop tabs/preferences and hidden client context) unrelated to confirmation controls. These are not treated as passing; no global mobile navigation parity is claimed here.
- Browser coverage uses mocked APIs; live backend, every migrated action, all custom theme palettes and assistive-technology combinations have not been exhaustively verified. Existing inline-only outcomes remain inline as documented in feedback.md.

Permanent rules: [feedback.md](feedback.md), project and parent AGENTS.md. Pending bilingual announcement: `release-notes/global-confirmation-feedback.md` in the parent repository; announcement draft, not published; application deployed on 2026-12-03 at 19:20 UTC.

Application-root coverage follow-up: six desktop/mobile tests pass for business selection outside the workspace and invoice save/error gates. Deployment passed 274 unit tests (one skipped), TypeScript/build, server checks and public desktop/mobile sign-in smoke checks. See [deployment record](../web-deployment.md).
