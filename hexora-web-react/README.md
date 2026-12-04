# Hexora Web React

## Live web deployment — 2026-12-02

To deploy later changes, run `npm run deploy:web` and confirm with `deploy`.
Use `npm run deploy:web -- --check` to test/build without server access.
Prerequisites and rollback details are in [web-deployment.md](docs/web-deployment.md).

React now serves **https://hexora.dev/hexora/** following explicit approval to
cut over with known migration gaps. Flutter remains available at
**https://hexora.dev/hexora-flutter/**. Mobile apps and the API were not replaced.
The older preview/scope notes below describe migration history, not complete
current coverage. See `docs/migration-audit.md` and `docs/web-deployment.md` for
verified scope, production build settings and rollback instructions.

Notifications offers business-scoped, read-only message browsing and details.
Unread/important filters and search apply to loaded messages; use Load more for
older records. Opening messages does not mark them read or trigger their actions.

Map is available from the sidebar: read-only saved client locations with search,
selection and Azure Maps zoom controls. It reuses the backend map-token service.
Maps require working Azure credentials/WebGL; the list remains available if map
authentication fails. Routes, editing and tracking remain in Flutter.

Independent React + TypeScript + Vite application, alongside `calendar_app_frontend/`.
Migration branch: `codex/react-web-migration`. Flutter remains the production and
mobile application. This first slice is a local preview, not a feature-complete replacement.

## Run locally

Use Node 24 LTS (minimum 22.12) and npm:

```sh
cd /Users/michael/Projects/Hexora/hexora-web-react
npm ci
npm run dev
```

Open http://127.0.0.1:5173/hexora-react/ and sign in with the normal Hexora email
and password. No credentials are embedded or copied from Flutter storage.

### VS Code debugger

Open the root `Hexora` directory, `calendar_app_frontend`, or `hexora-web-react`
in VS Code, select
**Hexora React (Chrome debug)** in Run and Debug, then press **F5**. The pre-launch
task runs Vite and opens Chrome when the server is ready. Set breakpoints in
`hexora-web-react/src` (TypeScript/TSX source maps work in development).

The debugger uses `scripts/debug-web.sh`, which finds Node/npm on PATH or in
`~/.local/share/hexora/node/bin` for GUI-launched editors. Node 24 is recommended;
run `npm ci` in the React folder once. Port 5173 is fixed so the debugger always opens the right server.
Stop an existing server on that port before launching. The development server
stays available after Chrome closes; stop **Hexora React: debug server** through
**Tasks: Terminate Task** when finished. Flutter launch options remain available.

Vite proxies `/api` to **https://hexora.dev**, matching the Flutter launch
configuration's `API_BASE_URL=https://hexora.dev/api`. TLS verification stays on.
The invoice, client and service modules only read data and download invoice PDFs; no document writes,
issuing, deleting, sending, uploads or bank-link actions are exposed. Authentication
uses the existing login/refresh endpoints. Local sign-out only clears this preview's
session, avoiding the backend logout operation that invalidates mobile refresh tokens.

Optional overrides are in `.env.example`. `HEXORA_API_PROXY` is an origin (no `/api`
suffix). Never put secrets in `VITE_*` variables. Tokens use isolated sessionStorage
for reload restoration and fall back to memory if unavailable. No token is placed
in a URL. An HttpOnly-cookie migration requires an explicit backend contract change;
this preview preserves the current bearer contract and its XSS exposure.

During implementation Node was absent from PATH; a checksum-verified Node 24.23.0
runtime was downloaded under `/tmp/hexora-react-tools.l3lJRb/`. It is temporary,
not an application dependency. Install/use your usual Node manager for lasting setup.

## Scope

- Telegram offers personal account selection, chat search/paging, the Flutter
  selected-chat layout (topic tabs, grouped bubbles, PDF previews), replies,
  text/multi-file sending with client, worker-hour and budget attachments, and
  exports. Accounts belong to the signed-in user; connection and reconnection remain
  in Flutter. See `docs/migration-audit.md` (Telegram selected-chat parity).

- Workers / Trabajadores provides a permission-gated, read-only directory with
  name/job/reference search, active/archived filters, pagination and account-presence
  details. Time entries, payroll and account management remain in Flutter.

- Calendar includes month/week/day timelines and agenda, upcoming/completed lists,
  tasks, event creation/editing/deletion, series editing, assignees, reminders,
  business hours, forecast display, completion photos and reviewed AI event/route
  proposals. Filters and drafts stay scoped to the current business. Full Flutter
  parity remains unverified; see the calendar feature coverage in the migration audit.

- Shared light/dark surfaces, Inter/branding, EN/ES and accessible tooltips.
- Authentication/profile/refresh, business membership and permission checks.
- Compact sidebar and Chrome-style tabs with user/business-scoped history.
- Active views only; invoice and client filters retained while switching tabs.
- Services include paginated browsing, server-side name-prefix/status search,
  default durations, work environments and weather sensitivity. Service filters
  survive tab changes and reset when switching businesses.
- Clients use the existing `/clients?groupId=...` API with server-side name/status
  filtering and explicit pagination. Contact and billing details are read-only.
- Invoice list using authorized API data, search, filters, sorting, 50-row pagination,
  per-currency decimal summaries, detail and authenticated PDF download.
- Existing remote compact/theme/locale preferences seed the preview. Preview changes
  are local; no automatic writes to production preferences. Split/unified module
  navigation and legacy tab-state import await their module migration.

Other modules, document editing and unsupported authentication flows remain accessible
through the explicit “Open current Hexora” link. There are no fake working actions
or mock-data fallbacks in the application. Fixtures exist only in tests.

Presupuestos (Quotations) includes business-scoped browsing, search by number/client,
status filters, 50-row local pagination, server totals, details and authenticated
PDF downloads. Drafts use preview endpoints; document quotations use template PDFs.
Creation, editing, templates and conversions remain in the current application.

Gastos / Expenses adds server-side search, inclusive date filters, 50-row pagination
and expense details with server-reported totals. Uploads, OCR, original-file access,
editing and reconciliation remain in current Hexora. Live expense validation is pending.

Notas / Notes adds business-member access, search across note text, clients and
assignees, status filtering, local pagination and note details. Creation and board
editing remain in current Hexora. Live notes validation is pending.

Funciones Premium now displays recorded subscription terms and business feature
access for email, banking, AI and route optimization. Missing data remains
unspecified; activation requests and billing changes stay in current Hexora.

## Validation

```sh
npm run build
npm test
npx playwright install chromium --only-shell
npm run test:e2e
```

Browser tests intercept API calls and never log into or mutate production. Their
synthetic dataset verifies the wire contract, not live business data. Read-only
connectivity checks against `/api/health` and unauthorized `/api/auth/profile` can
verify the local proxy without credentials. Live authorized invoice/PDF validation
requires signing in manually; do not extract credentials or automate production writes.

See [migration audit](docs/migration-audit.md) for all module families, Dart logic,
API contracts, dependencies, risks, remaining phases and performance methodology.
No Flutter-vs-React performance improvement has been established yet.

## Isolation and future deployment

Independent package/lockfile, scripts, assets and build output (`dist/`). Do not run
Flutter's deployment script for this app. No staging host/backend/database is created.
Vite is bound to loopback. `npm run preview` serves built assets and inherits the
configured API proxy; use `npm run dev` for normal development. Production cutover requires
feature parity, measured validation and explicit approval. Rollback keeps Flutter
at its current URL and removes only any future React routing.

Stack references: [Vite requirements](https://vite.dev/guide/),
[shadcn Vite setup](https://ui.shadcn.com/docs/installation/vite),
[TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview).
TanStack Table v8 is pinned to its stable adapter API. Pagination currently avoids
large DOM lists; Virtual, drag/drop, charts and sockets are deferred until needed.
