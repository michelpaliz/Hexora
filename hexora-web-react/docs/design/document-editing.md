# Compact document editing

The React invoice/quotation manual editor combines insertion and structure controls
in one toolbar. Inactive concepts are transparent separated rows (48 px desktop in
fixtures); the active concept uses a functional surface and accent border. One item
opens at a time, retaining all values in the owning document store. The editor
measured under 310 px with short fields and organisation closed. Long text and touch
controls can grow; these dimensions are not fixed clipping constraints.

Content textareas share the existing autosize hook. Organisation retains property,
service date and supported group membership fields in a disclosure; values appear
in its summary and invalid service dates reveal the fields. Header clicks exclude
independent actions; keyboard expansion, context menu, duplicate/delete, membership,
sibling ordering and drag handles remain supported. Reduced motion removes the
shared expansion/collapse animation. Opening an editor brings its header into the nearest visible area.

The concept title remains a presentation fallback: the first nonempty concept item,
then description, then the new-concept label. No fields are swapped or populated
implicitly. Required fields, calculations, rounding, saved server totals, group
semantics and issued-document audit protections are unchanged.

One document-note disclosure owns the existing PDF note field in manual lines;
JSON editing also exposes it. Receipt notes remain in Dates. Individual note blocks
and private team notes remain independent. Receipt rows retain their existing unit
choices/custom units and have compact expandable presentation; no invoice-only
fields or grouping features are added to receipts.

The document-level footer now owns save status, concept count, save action, existing
financial summary and navigation. The separate lines summary/save card is removed.
Desktop uses the existing bounded workspace scroller with a non-scrolling footer;
touch layouts use natural scrolling and a sticky footer, safe-area padding and a
compact mobile total/navigation row. It does not overlay the editable scroll pane.
Payment changes keep their separate endpoint, permissions, confirmation, validation
and uncertain-write lock, with segmented states and global outcome toasts.

## Persistence findings

`document-save-state.ts` already reconciles editable content against
`lastSavedSnapshot`; navigation and expansion do not change document content. Save
continues using the existing ID, only sets a new baseline after reloading the saved
server document, and retains input/uncertain-write guards on failure. This work
reuses that mechanism rather than adding a second dirty-state model. Browser tests
verify a first POST, repeated backwards/forwards navigation without additional
writes, edited content PATCHing the same ID, restoring saved values clearing dirty,
and known rejection versus uncertain-write recovery.

## Modified implementation files

- `document-editor.tsx`: unified footer; one note entry per applicable view; receipt
  expansion state; preserved save guards.
- `invoice-lines.tsx`: combined toolbar, one expanded concept, duplicate footer/note
  removal and shared note component.
- `invoice-line-item.tsx`: header expansion, autosizing fields, organisation
  disclosure, compact financial summary, accessible invalid service date.
- `document-note.tsx`: shared retained-value note disclosure.
- `receipt-line-editor.tsx`: compact receipt presentation around existing fields.
- `invoice-payment.tsx`: saved/unsaved payment state and confirmed outcome toasts.
- `document-editing.css`, `invoice-lines.css`: responsive sizing, semantic colours,
  action/menu widths, footer and removal of guessed viewport/sidebar offsets.

Paths above are relative to `src/features/income/`.

## Validation

290 unit tests passed (one skipped). Production TypeScript/Vite builds passed.
30 targeted desktop/mobile browser cases passed: compact dimensions, separate
concept/detail fallback, retained notes/organisation fields, VAT/discount totals,
receipt custom units, quotation fields, saved/issued editing, payment confirmation,
failed/uncertain saves, grouping/date/custom inheritance, reorder/drag, Spanish dark
UI and reduced motion. Widths 320, 360, 390, 430, 768 and 1440 px and a reduced
viewport height were exercised. Tests use controlled API fixtures; no live business
records were changed. Physical iOS/Android keyboards and historical PDF fidelity
were not verified by these layout tests.

Regression config: `playwright.document-editing.config.ts`; new coverage:
`tests/browser/document-editing-compact.spec.ts`. Existing invoice editor tests were
updated for the single footer and explicit organisation disclosure.
