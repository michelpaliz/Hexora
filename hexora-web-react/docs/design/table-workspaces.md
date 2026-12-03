# Primary table workspaces

Primary data listings fill available desktop workspace height. The host workspace
is a bounded flex column; headers and toolbars size naturally, intermediate list
columns have min-height: 0, and a single record scroller flexes into remaining space.
Pagination stays immediately beneath it. No navigation-height offsets are used.

Use TableWorkspaceLayout at the page root, table-workspace-body for intermediate
columns, and table-scroll for the native table scroller. DataTable keeps one native
table formatting context: header, rows and financial footer share columns and scroll
horizontally together. Headers/totals are sticky. Compact rows never stretch.

CSS owns all available-height sizing. For short financial tables only, DataTable
uses ResizeObserver to translate the existing footer through unused scroller space;
this avoids splitting tables, duplicating totals, stretching records or inserting
placeholder rows. Observer cleanup and pointer-mode changes are handled centrally.

## Adoption audit

| Module | Behavior |
| --- | --- |
| Invoices, receipts | Full-height register, sticky financial footer, pagination |
| Presupuestos, Propuestas | Independent modules reuse the full-height listing |
| Clients, providers, services, expenses | Full-height primary listing, existing detail split retained |
| Workers | Full-height directory; hours workspace is a multi-content exception |
| Recurring invoices and receipt series | Full-height primary lists; editor/detail dialogs excluded |
| Bank transactions | Full-height transactions; import review and analytics excluded |
| Activity/history | No standalone activity-log destination currently registered; embedded document history and integration logs retain contextual heights |
| Dashboards, document editors, dialogs | Natural/contextual heights; no automatic opt-in |

Narrow and coarse-pointer devices retain page scrolling and horizontal table
scrolling, without the desktop height cap. Short tables leave unused canvas between
records and totals, not below the totals/pagination; no artificial data is added.
Business queries, financial calculations, pagination sizes and selections are owned
by existing features and are not changed by this presentation contract.

Client-invoice overview/contract pages, proposal variable editing and worker-hour
reports combine multiple functional blocks and retain their contextual layouts.

When a listing uses a disabled fieldset, use `table-workspace-guard` on the
fieldset and an inner `table-workspace-body` div. The fieldset remains in the DOM
for native disabled semantics, but display: contents removes its anonymous layout
box so container-sized toolbar children remain rendered.

Internal business administration tabs use `table-workspace-host` on the page and
`table-workspace-body` through the selected tab panel. The shared rule bounds the
primary list without viewport offsets. A `table-workspace-editor` restores natural
page scrolling while an inline document/invitation form is open. Home summaries,
Business profile and Settings preferences retain their content-driven layouts.
