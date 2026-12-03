# Compact search and action toolbars

Mandatory for existing and future React listing screens. Flutter remains operational;
this migration changes React presentation only. The product rule prioritizes content
height, accessible controls and the established semantic surfaces in every theme.

## Composition

Use `CompactPageToolbar` from `src/components/compact-page-toolbar.tsx` in this order:
**tabs → search → filters → secondary actions → primary action**. Slots keep the
owning module's handlers, permissions and controlled values. Do not copy layout CSS
or add a second header action row. Search flexes into remaining width (minimum 140px).
`Toolbar` remains appropriate for editor commands and contextual panels without search.

Desktop controls are 38px, with 8px gaps; mobile/coarse-pointer controls are at least
44px, with 6px gaps and 16px editable text. Compact primary actions keep icon + text.
Group related creation workflows only when their existing authorization allows it;
preserve independent routes and types. Secondary actions use `ToolbarAction` (tooltip,
accessible name, icon) or icon + a `toolbar-action-label` span that can collapse on
narrow containers. Rare actions use `ToolbarOverflowMenu`, which reuses `RowActions`'s
focus, keyboard and dismissal behavior. Never put form controls in an ARIA menu.

Keep one compact title. Move non-essential explanatory copy to a help tooltip or
existing disclosure; keep operational warnings, identity, authorization and data scope
visible. Functional toolbar surfaces use `--surface`; never hardcode light colours.

## Filters and responsiveness

- Use inline labels/current values, not stacked detached labels.
- Use the existing `DateRangeFilter`, never separate start/end fields in the toolbar.
  Date drafts apply together; cancellation leaves applied criteria unchanged.
- Pass `activeFilterCount` and `onClear`; reset appears only with active criteria.
  Include applicable column filters and sorting in reset without changing business
  defaults, permissions or API semantics.
- Available container width, including an expanded sidebar/detail panel, governs
  layout. Under 760px the shared filter button opens a native modal with the same
  controlled filters. `filterMode="menu"` is reserved for extensive advanced filters
  (calendar and recurring invoices). The dialog traps focus, supports Escape,
  restores trigger focus and becomes a bottom sheet on phones.
- Tabs and control groups may wrap only as needed. Do not clip labels or add page
  overflow. Do not duplicate live form controls for desktop and mobile layouts.
- Contextual search within a customer/member picker or an editor is scoped to that
  picker, not the page. Do not move save/send/confirm actions out of their flow to
  satisfy a visual rule. Chat conversation actions likewise remain separate from
  conversation-directory search.

## Adoption audit (2026-12-03)

Shared toolbar adopted in invoices, receipts, structured quotations, proposals,
expenses, clients, providers, services, workers/partners, bank transactions, notes,
notifications, calendar, invoices by client, recurring invoices, recurring receipt
series, invoice sending, email inbox, email stationery, business-chat directory,
Telegram directory, map and business selection. Existing search controls and their
state, query/debounce handlers and authorization are retained.

Document editor client search, calendar editor member search, recurrence editor
customer search, Telegram attachment pickers and compose-document pickers are
contextual form controls and intentionally stay inside their editors/dialogs.
Proposal image/template screens currently have no page search and are not restyled.
The invoices-by-client document filter controls are contextual to the selected client;
the directory's search and page actions now share one page-wide toolbar.

## Verification

Use `playwright.toolbars.config.ts` for production-build browser checks, including
`compact-toolbars.spec.ts`. Test 320, 390, 768, 1024 and 1440px; expanded/compact menus;
Claro, Claro azul and Oscuro; keyboard filter dismissal; date application; scoped
filter retention and populated actions. Fixture tests do not establish live API or
real-device validation. Record actual results in `docs/migration-audit.md`.
