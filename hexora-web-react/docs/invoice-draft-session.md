# Invoice draft session and mobile review

Implementation: React frontend, December 2026. Prepared locally; not deployed.

## Findings and root cause

The existing scoped Zustand `documentEditors` already owned the invoice ID and
wizard step. The inspected checkout did not require a second draft ID per step.
However, `change()` set `dirty: true` and `saved: false` unconditionally, with no
saved-content baseline. Restoring saved values could not restore saved status,
and callbacks spread the render's captured editor state instead of the latest
session. Review saving asked for confirmation again whenever the dirty flag was
set; both the review footer and save handler allowed redundant unchanged saves.

`InvoiceSavedPreview` also used `staleTime: 0`, so remounting Review could fetch the
same PDF again. The problem was persistence-state tracking and preview freshness,
not a new backend lifecycle or a database-model deficiency. The regression suite
now explicitly asserts the intended navigation behavior rather than inferring it
from a visible success message.

## State and save behavior

- Reuse the existing user/business-scoped workspace store, document ID, step,
  `form.source.status`, `dirty`, `busy`, `uncertain`, `saved` and error fields.
- `document-save-state.ts` compares stable editable-content snapshots. It excludes
  rendering keys, source metadata and bookkeeping flags, normalizes numeric text,
  preserves block metadata/order, and includes unapplied JSON as pending work.
- `lastSavedSnapshot` is the clean comparison baseline (initial form for a new
  session, authoritative normalized form after saving). `lastSavedAt` records
  successful server reloads. No new global store or browser persistence was added.
- Form changes merge into the latest session, never replace its ID with a stale
  render's ID. A persisted dirty invoice remains a Draft; saving status is separate.
- First save before Review keeps the explicit shared confirmation. An unchanged
  persisted document navigates directly. Changes PATCH the original draft with
  existing conflict checks; the authoritative reload establishes the new baseline.
- Busy state is set synchronously before requests. The existing uncertain-write
  lock survives interrupted POST/PATCH requests and failed authoritative reloads.
  Known rejections and failures before a write can be retried. Unknown outcomes
  require the existing review/reload recovery; blindly retrying could duplicate work.
- Issuing and editing an issued invoice retain their explicit confirmation,
  permission, reason, validation and conflict checks. Saving never issues or sends.
- Internal step navigation does not invoke a leave warning. The explicit Back
  action warns about unsaved/uncertain work; existing close/business/unload guards
  and workspace-tab retention remain in place.

## PDF freshness

The existing Query cache owns authorized PDF bytes. Its key contains scope,
document kind/ID, status and server document revision. Clean revisions are fresh
for the session's cache lifetime (30-minute inactive retention), avoiding saves or
requests when switching steps or review tabs. Explicit Refresh remains available.
Dirty content cannot display its previous PDF as current. Blob identity checks,
query-key isolation, abort signals and URL cleanup prevent an older response from
replacing the new revision. Unrelated business-list invalidation after saving no
longer invalidates every editor PDF. No PDF generation endpoint or file contents
were changed.

## Shared UI and modified components

- `src/stores/workspace.ts`, `features/income/document-contracts.ts`,
  `document-save-state.ts`, `document-save-status.tsx`, `document-editor.tsx`:
  session comparison, contextual saves/status and navigation.
- `features/income/invoice-saved-preview.tsx`: revision-aware PDF reuse and cleanup.
- `features/income/document-review.tsx` and `.css`, `invoice-amount-summary.tsx`:
  singular Draft label, natural saved-amount labels, tax-rate breakdown only when
  it reconciles with authoritative totals, compact contextual footer, readable
  nonwrapping amounts, Summary/PDF tabs and pane sizing.
- `features/income/invoice-ai-chat.tsx`, `invoice-proposal-preview.tsx`,
  `invoice-ai-layout.css`: localized units, no repeated concept descriptions,
  correctly aligned VAT rows, primary/secondary/tertiary proposal actions,
  no replacement prompt for empty invoices, retained replacement confirmation
  and original block/group merge logic.
- `components/confirmation.tsx` and `.css`: viewport centering, safe-area bounds,
  body scroll lock, touch targets and shared dismissal motion. Focus, async busy,
  error and scope cleanup remain intact; reduced motion is respected.
- `components/pdf/pdf-viewer.tsx` and `.css`: one-row compact toolbar. Page
  navigation, fit width, downloads, print, thumbnails and Refresh remain reachable
  through overflow when compact. Desktop controls and original PDF bytes remain.
- `components/mobile-navigation.tsx` and `.css`, `workspace-layout.css`:
  distinct completed/current segments and review panes using available shell
  height without guessed viewport offsets; footer stays outside content scrolling.
- Tests: `document-save-state.test.ts` and browser `document-review.spec.ts`,
  `invoice-ai-recovery.spec.ts`, `invoice-editor-ux.spec.ts`, `invoice-edit.spec.ts`,
  `document-detail.spec.ts`. Existing selectors were updated for the current
  stepper, contextual save behavior and overflow actions.

All feature/component paths above are under `src/`. Existing design tokens,
light/dark themes, endpoints, payloads, database models and financial calculations
remain unchanged. No Flutter runtime migration or new API is included.

## Verification boundaries

Deployed with user authorization on 2026-12-03 from commit `3df2f1ca` to
`https://hexora.dev/hexora/`. Public entry/deep-link bytes match the production
build; desktop/mobile sign-in smoke checks passed without runtime or asset errors.
Authenticated business-write validation remains fixture-based. Deployment and
rollback details are recorded in `web-deployment.md`.

Follow-up verification on 2026-12-03 rebuilt the current production bundle and
passed the full unit suite (281 passed; one optional backend-checkout test skipped).
The five invoice/document browser suites passed again (119 passed; one desktop-only
case skipped on mobile). An additional review-suite run passed 25 tests with an
explicit uncaught-browser-error assertion, with the same mobile skip. No uncaught
browser errors were detected. The build retains its non-blocking chunk-size warning.
Logs: `/tmp/hexora-recheck-build.log`, `/tmp/hexora-recheck-unit.log`,
`/tmp/hexora-recheck-browser.log`, `/tmp/hexora-review-error-recheck.log`.

Production build and TypeScript checks passed. All 50 focused unit checks and
119 desktop/mobile Chromium browser checks passed; one desktop-only layout check
was intentionally skipped in the mobile project. A further two focused runs
verified PDF/footer bounds at all six phone widths and produced review screenshots.
The invoice-specific “Emitir factura” / “Issue invoice” action label was also
checked in the final focused run.
The suite covers first save, five unchanged round trips, same-ID updates, reverted
values, safe failures, uncertain writes, rapid submission, delayed stale PDFs,
AI replacement/cancellation, saved/estimated totals, shared PDF actions and
existing invoice/receipt/quotation permissions and editing behavior. Phone widths:
320, 360, 375, 390, 414 and 430px, plus existing desktop/tablet coverage.

Real customer invoices, physical mobile keyboards, Safari/WebKit, native print
UI and live PDF template fidelity require manual/live validation. Session state
is retained across steps and workspace mounting, not across a browser reload or
another device. The backend still lacks atomic conditional updates; existing
preflight conflict checks are preserved, not represented as a new atomic guarantee.

Release-note draft: `../release-notes/invoice-draft-session.md` relative to the
React repository. Announcement key: `invoice-draft-session`.

Artifacts: `/tmp/hexora-invoice-session-results`,
`/tmp/hexora-invoice-session-layout-results`,
`/tmp/hexora-invoice-session-browser.log`, `/tmp/hexora-draft-unit.log`,
`/tmp/hexora-draft-typecheck.log`, `/tmp/hexora-draft-bundle-next.log`.
Light mobile review/PDF, centered confirmations and dark Spanish proposals were
visually inspected. Earlier runs exposed outdated test expectations for repeated
saves, old stepper selectors and PDF actions now in overflow; those assertions
were updated while retaining the write/permission and financial checks.
