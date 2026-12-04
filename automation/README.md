# Hexora private automation — Phase 1

Independent local Chromium audit infrastructure. It inspects approved synthetic
workspaces, captures responsive states and produces deterministic findings. It
never repairs the app or calls AI. The future `/automation` dashboard is **not
implemented or deployed**.

**Current readiness:** infrastructure tests pass. The actual Hexora invoice flow
is source-defined but has not run against an isolated Hexora backend. No dedicated
test account/database was available. Do not treat harness screenshots as product
validation or declare Phase 1 acceptance complete. See [validation](VALIDATION.md).

## Architecture and source audit

The Git root is `Hexora/`, containing `calendar_app_frontend/` (Flutter) and
`hexora-web-react/` (React). There is no root npm workspace and no local backend
checkout in this root. This package is a sibling, with its own lockfile and
commands. No existing application code or dependencies were changed.

Inspected contracts:

- React uses Vite, TypeScript, npm, React Router/workspace tabs, React Query and
  Zustand. Existing browser tests use `@playwright/test` and mostly intercepted
  APIs with fabricated fixture tokens. Those tests are useful selector references,
  but are **not authentication for this service**.
- `hexora-web-react/src/services/api.ts` uses same-origin `/api`, email/password
  `POST /api/auth/login`, `POST /api/auth/refresh`, and `GET /api/auth/profile`.
  Tokens live in `sessionStorage["hexora.react.session"]`.
  `hexora.react.business.<user-id>` identifies the selected business.
- Invoice routes are `invoices` and `createInvoice` beneath the frontend base path.
  The existing document drawer, PDF viewer, editor, Client select, Continue actions
  and line controls are reused. Existing invoice tests and source informed the flow.
- `hexora-web-react/vite.config.ts` defaults `HEXORA_API_PROXY` to production!
  Merely visiting localhost does **not** make an audit safe. This runner intercepts
  `/api/` browser requests and forwards them exclusively to `AUTOMATION_API_URL`,
  with redirects disabled. Do not use the default proxy for manual testing.
- Read-only inspection of the existing backend source found Express/CommonJS,
  npm, Mongoose, `MONGODB_URL`, JWT authentication and refresh routes. Startup
  performs database work and starts background processors. Running that backend
  with a copied production `.env` is unsafe. No database contents or secrets were
  read; no backend changes were made.
- The root `AGENTS.md`, `UX_UI_RULES.md`, existing shared workspace, surface and
  feedback contracts remain authoritative. Findings do not authorize a redesign.

```text
automation/
  config/            environment validation, isolation preflight, viewport presets
  flows/             JSON-serializable validated actions and invoice registry
  worker/            browser policy/auth, execution, checks, screenshots, reports
  scripts/cli.ts     independent local CLI
  tests/             policy tests and synthetic infrastructure server/browser tests
  auth/              generated session files, private and ignored
  artifacts/         generated screenshots/sidecars, reports, optional traces
  .env.example       documented configuration; .env is ignored
```

No empty dashboard, scheduler or AI implementation directories are reserved.
`runAudit(config, flow, signal)` is the future controlled backend integration
boundary. The registry and versioned report interfaces are consumable without
coupling to a future UI. They are not an execution API exposed over HTTP.

## Installation

Use Node >=22.12 and npm. From the **root Hexora directory**:

```bash
cd automation
npm ci
npm run automation:setup
cp .env.example .env
```

On the current Mac workstation, Node is installed but is not on the default
Codex/VS Code shell `PATH`. If `node` or `npm` is reported as unavailable,
reuse the existing installation rather than installing another one:

```bash
export PATH="$HOME/.local/hexora-node/bin:$PATH"
node --version  # v26.14.0 currently provisioned
npm --version
```

The runner requires Node 22.12 or newer. The same `PATH` export must be used in
the terminal that runs the commands below unless the path is added to the
user's shell profile.

Chromium is the only supported browser. On Linux, OS browser libraries may need
installation using Playwright's documented host setup. Browser installation is
independent of frontend builds. The application does not depend on this package.

Dependencies: `@playwright/test`, TypeScript, `tsx`, Node types and Zod. Exact
resolved versions are in `package-lock.json`; no AI SDKs are installed.

## Required isolated environment

Authenticated execution is blocked until **all** of these are supplied:

1. An isolated backend/database seeded exclusively with synthetic businesses,
   clients, issued invoices, drafts, line items and generated test PDFs. Use a
   database name ending `_automation`. Disable email, payments, bank integrations,
   AI, reminders, recurring issuance and other background/external side effects.
2. A dedicated verified test account with access to **only the configured
   synthetic business**, billing permissions and English UI preference. Complete
   password-change/onboarding requirements through supported application flows.
3. An isolated frontend served locally or on an explicitly named HTTPS staging
   origin. Serve a production build when assessing layout; development HMR sockets
   are intentionally blocked. Point its API configuration at the isolated backend
   for manual use too.
4. A backend isolation attestation at `GET /__automation/isolation`, without a
   redirect. This is a **required integration contract, not an endpoint currently
   implemented in Hexora**. The isolated backend operator must implement it from
   actual runtime configuration, restricted to the private test environment:

```json
{
  "environment": "local",
  "environmentId": "hexora-local-automation",
  "syntheticOnly": true,
  "externalServicesDisabled": true,
  "databaseName": "hexora_automation",
  "testAccountEmails": ["qa@example.test"],
  "businessIds": ["synthetic-business-id"]
}
```

Do not fabricate an attestation in front of production. It is an operator trust
boundary, not proof of database isolation. The runner verifies the endpoint,
matching environment ID/account/business and safe origins before launching a
browser. It does not inspect a database or validate the operator's assertions.
A missing marker stops execution; there is no bypass flag.

Configure `.env` using `.env.example`. The API value is an **origin**, not `/api`.
The frontend base URL needs a trailing slash. Allowed origins must include both
frontend and backend. Keep credentials out of commands, reports and Git.

Local mode accepts loopback HTTP/HTTPS only. Staging additionally accepts HTTPS
hosts beginning `staging.` / `staging-` / `automation.` / `automation-`, explicitly
allowlisted. `hexora.dev`, arbitrary external origins, credentials embedded in URLs,
production mode and off-origin requests are rejected. Staging still requires the
same isolated database/account attestation. Do not use a production tunnel.

The local backend checkout now includes the automation integration boundary in
`config/automationIsolation.js`. Copy
`Hexora-backend/backend-server/hexora/.env.automation.example` to
`.env.automation.local`, replace both local secret placeholders with generated
values, and seed only synthetic records. The launcher refuses to start without
the `_automation` database name, automation flags, and attestation metadata.

After MongoDB is running and the environment file exists, seed the repeatable
fixtures from the backend checkout:

```bash
cd ../../Hexora-backend/backend-server/hexora
HEXORA_BACKEND_ENV_FILE="$PWD/.env.automation.local" npm run automation:seed
```

Example frontend commands **after** preparing the isolated backend:

```bash
cd ../hexora-web-react
npm ci
HEXORA_API_PROXY=http://127.0.0.1:5001 npm run dev -- --port 4173 --strictPort
# Alternatively build and serve the frontend with its existing preview command.
```

These are existing frontend commands, not a provisioned local backend. This task
did not create MongoDB, seed data, run migrations or start an application server.

## Commands

Run in `automation/`:

```bash
npm run automation:audit:invoices
npm run automation:audit -- --flow invoices --devices mobile,desktop --max-screenshots 20
npm run automation:audit:mobile
npm run automation:audit:desktop
npm run automation:audit:headed
npm run automation:audit -- --trace
npm run automation:report
npm run automation:cleanup
npm run typecheck
npm test
npm run test:browser
```

`audit` defaults to invoices on **mobile, tablet and desktop**, not every preset.
Supported presets: small-mobile 360×800, mobile 390×844, large-mobile 430×932,
tablet 768×1024, laptop 1366×768, desktop 1920×1080. Small viewports enable touch
and mobile context behaviour; this does not emulate every physical device,
keyboard, OS browser or Safari.

CLI failure/cancellation/timeout returns a nonzero exit code. SIGINT/SIGTERM cancels
work and closes the browser. `report` prints the latest Markdown report from the
configured report directory without requiring account credentials. `cleanup`
removes artifact files older than the configured retention; it does not delete
source, `.env`, or sessions. Tests use an ephemeral loopback HTTP harness and
**never** the `.env` Hexora account.

## Invoice flow

`flows/invoices/index.ts` defines 10 screenshot checkpoints per viewport:
register, issued invoices, synthetic invoice detail, saved PDF preview, existing
invoice editor, drafts, customer selection, dates, manual line editor and line
menu. It returns to the invoice register. Invoice number and client ID come from
configuration. The register is the existing invoice landing screen; no separate
invoice dashboard was invented.

Opening details/preview/editing uses existing components. The customer dropdown
is exercised by selecting the synthetic client. The draft form is never saved;
return navigation intentionally discards only this audit's temporary editor
state. Native beforeunload is accepted for that purpose. Other browser dialogs
are dismissed and reported. There is no blanket auto-confirmation of app modals.

The flow does not generate AI content, issue invoices, send messages, add real
records or process payments. Server writes other than login/refresh are blocked.
Opening an issued invoice preview uses its existing PDF; it does not save a new
draft to obtain one. Full invoice integration remains unverified until the
prerequisites above exist. Some additional shell API reads may need an explicitly
reviewed allowlist extension after the first real isolated run.

### Adding flows

Register a validated `Flow` with ID, module, name, description, route, environments,
viewports, required data, risk, enablement and ordered steps. Use accessible roles,
exact labels or test IDs; a small reviewed set of existing component anchors is
available for PDF/mobile controls. Configurable CSS selectors, evaluation code,
shell commands and arbitrary URLs are not accepted.

Actions: navigate, click, fill, select, open-tab, open-dialog, close-dialog, scroll,
wait, verify and screenshot. Click aliases retain semantic intent; use a following
verify/screenshot readiness target to establish the expected result. Optional
steps require a reason and are explicitly reported as skipped. Required failures
abort the remaining steps for that viewport by default; `continue` records the
failure and proceeds. IDs must be unique. Only safe navigation is retried, never
clicks, auth attempts or writes. Extending routes or privileges requires code
review and tests, not free-form dashboard configuration.

## Authentication and network boundaries

Login uses Hexora's visible supported email/password form and normal backend
endpoint. No fabricated token is inserted in a Hexora audit. Session reuse copies
only a **previously authenticated** sessionStorage token and selected-business key
for the same origin, backend, account, environment and business. Files expire
after one hour and are private (0600 in a 0700 directory). Expired sessions return
to supported login. No account switching or permission bypass is performed.

Browser cookies/localStorage aren't persisted: this frontend's session contract
uses sessionStorage. Revisit this adapter if that contract changes. Clear `auth/`
with no active audit when rotating credentials or intentionally forcing fresh login.

Network interception applies to the whole browser context; service workers,
WebSockets and downloads are disabled. All API traffic goes directly to the
configured isolated backend with redirects disabled. Only reviewed reads and
login/refresh POSTs are allowed. Browser origins are checked separately from
validated flow routes. This is application-level isolation, not a VM firewall;
use host/container egress rules for deployment-grade isolation in a future phase.

## Screenshots, checks and reports

Screenshots are stored under:

```text
artifacts/screenshots/<audit-id>/<module>/<device>/<step-id>.png
artifacts/screenshots/<audit-id>/<module>/<device>/<step-id>.json
artifacts/reports/<audit-id>.json
artifacts/reports/<audit-id>.md
artifacts/logs/<audit-id>/<device>.zip  # only with explicit trace opt-in
```

Each sidecar records audit/module/flow/step, UI state, route without query data,
viewport/device/browser, timestamp, file path, byte size and SHA-256. Exact hashes
identify duplicates; no perceptual/AI similarity claim is made. Markdown links
are relative to the report directory. JSON is schema version 1 and includes
statuses, visited/completed/failed/skipped steps, findings and limitations.

Screenshots wait for an explicit readiness target, document fonts and animation
frames, with animations disabled; they do not wait indefinitely for networkidle.
Full-page screenshots are optional and reject pages over 20,000 px tall. Most
screenshots are viewport-sized. A visible readiness anchor cannot guarantee all
background content is stable: choose an anchor tied to the content under review.

Checks detect page overflow, broken visible images, console errors, unhandled
exceptions, HTTP/network failures, missing expected elements and broken flow
steps. Potential clipping/offscreen content is a warning with measurements.
Intentional scrollers, dialogs, hidden content, ellipses and line clamps are
excluded from heuristic warnings. These exclusions can miss real defects inside
those regions; a human still needs to inspect screenshots. Expected browser
`ERR_ABORTED` cancellations are ignored; explicit policy blocks are still reported.
Expired-session HTTP failures remain visible in reports even after recovery.

Raw console strings, response bodies, credentials and query strings are omitted
from reports. Errors identify the phase/step/category instead. Traces are opt-in,
start **after login**, and can still contain authenticated network data; keep them
private and never commit or share them casually. No video is recorded.

## Limits and cleanup

- One browser instance, one audit process at a time; an exclusive lock also
  prevents cleanup racing a running audit. One Playwright test worker.
- Default maximum: 30 screenshots, 30 minutes, one navigation retry, 500 MB
  retained artifacts, 14-day retention. Navigation and screenshot timeout: 15 s.
- Upper bounds: 100 screenshots, 30 minutes, two retries, 5 GB storage, 90 days.
- Storage is checked before work and captures, reserving 1 MB for diagnostic
  reports. Captures beyond budget are rejected. Oversized traces are discarded
  after finalization. Trace generation can temporarily exceed the retained-file
  budget; use filesystem/container quotas for hard disk limits. Reports are kept
  even when the storage limit stops a run so failure remains diagnosable.
- SIGINT/SIGTERM and timed-out work close contexts/browser in `finally`. SIGKILL or
  machine failure cannot run cleanup. A leftover lock blocks the next audit;
  verify the recorded PID is no longer active before manually removing it.
- Artifact paths must be separate children of `automation/artifacts`; symlink
  directories are rejected. Cleanup never follows symlinks.

All generated artifacts and auth files are ignored by Git. Do not force-add them.
The browser cache lives outside this package; artifact retention does not remove
Chromium binaries or dependencies.

## Troubleshooting

| Problem | Action |
| --- | --- |
| Invalid configuration | Fill the named variables in `.env`; errors never echo values. |
| Preflight failed | Confirm isolated API origin and the marker contract. Never point at production to get past it. |
| Authentication failed | Check dedicated account, verification/password state, English preference, one synthetic business and permissions. |
| Missing invoice/control | Confirm seed data and responsive UI state; inspect failed step and preceding screenshot. Do not weaken assertions to pass. |
| Browser executable missing | Run `npm run automation:setup`. |
| Blocked request | Review the isolated source API contract before extending the allowlist. |
| Screenshot/storage limit | Run cleanup or deliberately increase the bounded limit; reduce selected viewports. |
| Stale lock | Verify no audit is running before removing `artifacts/.audit.lock`. |

## Future phases — inactive

2. Private React dashboard, after real invoice acceptance and owner approval.
3. Controlled flow builder/module selection.
4. Advanced visual checks and screenshot optimization.
5. Economical vision filtering and advanced prompt generation.
6. Token tracking and AI budget management.
7. Persistent scheduling, history and notifications.
8. Secure Azure hosting and remote management after resource/security testing.

`FutureAnalysisAdapter` defines a future opt-in report/screenshot/budget boundary.
No adapter, paid request or automatic prompt execution exists. Any future AI
pipeline remains screenshots → deterministic checks → economical filtering →
advanced analysis → owner review. Nothing auto-executes generated prompts.

References for the browser-specific choices: [Playwright authentication](https://playwright.dev/docs/auth)
(sessionStorage requires explicit handling) and [browser context routing](https://playwright.dev/docs/api/class-browsercontext)
(service workers are blocked so routing can enforce the request policy).
