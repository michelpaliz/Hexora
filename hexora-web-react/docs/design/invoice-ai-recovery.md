# Document AI generation recovery

## Root causes and contract audit (2026-12-03)

React invoice chat sent UI history entries as `{role, content}`. The live backend
requires `{role, text}` and validates every entry before generation. The first
request could succeed, while follow-ups failed HTTP 400. Flutter's
`_apiConversationHistory()` already sends `text`. React now maps all document
history to this contract, limits it to the latest 12 entries and bounds each text
to the backend's 2,000-character limit without truncating visible conversation history.

React also required billable lines for every assistant response, rejecting valid
clarification replies with `draftLines: []`. A nonempty reply may now ask for more
information without creating a proposal or bypassing invoice validation. An empty
reply with no lines remains invalid. New backend-generated line identifiers are
accepted; unknown existing references and duplicate identifiers remain invalid.
Nullable optional metadata is supported; required financial fields remain strict.
The generic empty-proposal panel duplicated the actual error and occupied space.
It is removed until a proposal exists.

These are reproducible migration incompatibilities. There was no captured request
ID for the user's screenshot, so it cannot be attributed to a particular response
with certainty.

## Pipeline inspected

Read-only audit of live backend revision `f7ee001`:
`routes/accounting/invoiceLineRoutes.js`, invoice line controller,
`services/ai/structuredChat.js`, and shared document AI normalization. Compared the
Flutter invoice history/service contract. No backend code or business data changed.

- Unsaved and saved invoice routes retain business/client permissions and status checks.
- JSON and multipart requests preserve `message`, `history`, `draftLines` and context.
  The existing `image` upload field supports PDF, JPEG, PNG and WebP (10 MB).
- Backend validation precedes deterministic parsing or the AI Responses request.
  PDF and image inputs follow their existing provider paths.
- AI output passes JSON repair, normalization and reference validation before React
  parses its schema and validates invoice lines. Null quantities/prices/taxes still fail.
- Backend generation timeout is 60 seconds; the browser now aborts at 90 seconds
  to allow upload/normalization and unlock retry. No automatic replay of requests.

## UI and state rules

Idle → generating → successful/error; explicit retry enters retrying. Request refs
prevent duplicate submissions. A clarification is a successful conversation turn,
not an invoice proposal. Review/apply stays explicit. Continue relies on valid
invoice content and existing pending-proposal safeguards, not chat success.
Switching to manual entry retains conversation, input and attachments.

One inline error provides Retry and manual entry. Connection, timeout, request,
access, rate limit, generation and response-validation failures use localized copy.
Diagnostics contain category/status and sanitized schema paths, never prompts,
attachments, raw provider output or document identifiers.

The shared textarea autosizes to a bounded height, then scrolls internally. Width
and visual viewport changes trigger sizing. Information and actions occupy separate
layout rows; mobile controls retain touch targets and existing shell safe-area rules.

## Verification boundaries

Unit suite: 279 passed, 1 intentionally skipped. Production TypeScript/Vite build
and mocked browser coverage exercise valid generation/apply, history shape,
clarification, invalid output, provider/network failure, retry, timeout, PDF/image
request retention and manual entry. Responsive coverage includes 320, 360, 390,
430, 768 and 1440 px, dark Spanish UI and viewport height changes. Shared general
assistant and business-chat composer regressions are also covered.

Tests do not call the paid live model, extract real attachment contents or open a
physical mobile keyboard. Viewport resizing approximates keyboard effects; actual
Android/iOS keyboard and provider attachment extraction remain device/live checks.

## Modified files for this fix

| File | Reason |
| --- | --- |
| `src/features/income/document-lines-ai-contracts.ts` | Backend history mapping/bounds; clarification handling without weakening document validation. |
| `src/features/income/invoice-ai-contracts.ts` | Compatible new proposal identifiers and nullable metadata, retaining reference/numeric checks. |
| `src/features/income/document-ai-errors.ts` | Categorized errors, bounded generation timeout and sanitized diagnostics. |
| `src/features/income/invoice-ai-chat.tsx` | Single error, retry/manual actions, lifecycle/loading/duplicate guard and retained input/files. |
| `src/features/income/document-editor.tsx` | Keep pending proposal review/discard accessible in manual mode. |
| `src/features/income/invoice-ai-layout.css` | Compact responsive composer and no empty proposal column. |
| `src/components/chat/use-autosize-textarea.ts` | Shared height/scroll handling for text, width and viewport changes. |
| `src/components/chat/hexora-chat-composer.tsx`, `hexora-chat.css` | Adopt shared sizing and prevent textarea shrink/clipping. |
| `src/i18n.tsx` | English and Spanish recovery messages. |
| `tests/document-lines-ai.test.ts` | Contract, clarification, strict financial validation and diagnostic privacy regressions. |
| `tests/browser/invoice-ai-recovery.spec.ts`, `playwright.ai-recovery.config.ts` | Generation/recovery/responsive coverage and shared-composer regression configuration. |
| `tests/browser/documents.spec.ts` | Existing assertions now expect safe user messages instead of raw server details. |
| `docs/design/invoice-ai-recovery.md`, `docs/web-deployment.md` | Evidence, limitations, file inventory and release record. |
| Parent `CHANGELOG.md`, `release-notes/invoice-ai-generation-recovery.md` | User-facing bug fix entry and unpublished bilingual release draft. |
