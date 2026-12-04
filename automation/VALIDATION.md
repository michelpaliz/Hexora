# Phase 1 implementation and validation — 2026-12-04

**Infrastructure implemented; complete Phase 1 acceptance is blocked by the
absence of an isolated Hexora backend, synthetic database and dedicated account.**
The invoice flow has not been executed against Hexora. No production audit,
financial operation, paid AI request, commit, push or deployment was performed.

## Decisions and files

All task changes are new files inside root `automation/`. Existing frontend,
Flutter, backend and unrelated uncommitted changes were left untouched. This is
internal development tooling, so no customer changelog or release announcement
was created.

| Files | Purpose |
| --- | --- |
| `package.json`, `package-lock.json`, `tsconfig.json`, `playwright.config.ts` | Independent npm/TypeScript/Chromium package; one test worker. |
| `.env.example`, `.gitignore`, `AGENTS.md` | Configuration contract, sensitive-output exclusions and scoped developer rules. |
| `config/environments.ts`, `config/viewports.ts` | Environment validation, isolated-backend preflight, bounded limits and six presets. |
| `flows/schema.ts`, `flows/registry.ts`, `flows/invoices/index.ts` | Strict serializable actions, known routes and the source-defined invoice flow. |
| `worker/browser.ts` | Supported login, real-session reuse, safe-origin/read-only policy and redirect blocking. |
| `worker/execution.ts` | Status lifecycle, sequential viewports/steps, cancellation, timeout, failure handling and cleanup. |
| `worker/artifacts.ts` | Private screenshots/sidecars, hashes, deduplication, disk limits, lock and retention. |
| `worker/checks.ts` | Deterministic layout/image checks with intentional-layout exclusions. |
| `worker/reporting.ts` | JSON/Markdown report schema and inactive future analysis interfaces. |
| `scripts/cli.ts` | Audit, report and cleanup commands. |
| `tests/policy.test.ts`, `tests/engine.spec.ts`, `tests/harness.ts` | Policy/unit coverage and ephemeral authenticated infrastructure harness. |
| `README.md`, `VALIDATION.md` | Setup, contracts, usage, security, source audit, limitations and validation record. |

Dependencies installed locally: `@playwright/test` 1.65.2, TypeScript 7.0.2,
`tsx` 4.23.15, `@types/node` 26.6.11 and Zod 4.6.7. Chromium 159.0.8154.6
(Playwright revision 1255) installed in the user's Playwright cache. No AI SDK.
Installation reported zero npm audit vulnerabilities at installation time.

## Checks completed

- `npm run automation:setup`: Chromium installed and launched in subsequent tests.
- `npm run typecheck`: passed.
- `npm test`: **6 passed**. Production/origin restrictions, config bounds and output
  paths, action schema, forbidden mutations, concurrency lock and retention.
- `npm run test:browser`: **6 passed** in approximately **7.9 seconds** on this Mac.
  Covers three responsive captures, login/session reuse, expired-session recovery,
  metadata/hashes, exact duplicates, JSON/Markdown output, screenshot cap, missing
  isolation, timed-out/cancelled runs and subsequent recovery, blocked writes,
  blocked external URLs and frontend redirects, layout checks, storage admission
  and opt-in traces.
- `npm run automation:audit:invoices` without `.env`: rejected missing configuration
  before browser/authentication/network execution, as intended.
- Git ignore checks passed for `.env`, auth state, screenshots and dependencies.
- Repository whitespace check passed. No application files were changed by this task.

## Independent rerun — 2026-12-04

The suite was rerun from this workspace using the existing Node v26.14.0
installation at `$HOME/.local/hexora-node/bin` (it is not on the default shell
`PATH`). `npm run typecheck` passed, `npm test` passed with 6/6 tests, and
`npm run test:browser` passed with 6/6 Chromium tests in approximately 7.5
seconds using one worker. This validates the automation infrastructure harness
only; it does not establish Hexora backend, database, account or invoice-flow
parity.

The harness is a small synthetic HTTP server with a login form, credential check,
server-generated session token and protected profile endpoint. It tests the runner
without bypassing authentication. It is **not the Hexora backend**, has no customer
data, and cannot establish invoice/UI/API compatibility. The expired-session test
correctly retains HTTP diagnostics even when subsequent login succeeds.

## Generated examples (local, ignored, temporary)

Example successful three-viewport harness run:
`audit-2026-12-04T17-02-14-223Z-8f2d9efc`, approximately **999 ms**.

- [JSON report](artifacts/harness/reports/audit-2026-12-04T17-02-14-223Z-8f2d9efc.json)
- [Markdown report](artifacts/harness/reports/audit-2026-12-04T17-02-14-223Z-8f2d9efc.md)
- [Mobile screenshot](artifacts/harness/screenshots/audit-2026-12-04T17-02-14-223Z-8f2d9efc/infrastructure/mobile/first.png): 390×844, 18,513 bytes.
- [Tablet screenshot](artifacts/harness/screenshots/audit-2026-12-04T17-02-14-223Z-8f2d9efc/infrastructure/tablet/first.png): 768×1024, 20,880 bytes.
- [Desktop screenshot](artifacts/harness/screenshots/audit-2026-12-04T17-02-14-223Z-8f2d9efc/infrastructure/desktop/first.png): 1920×1080, 25,354 bytes.

Each viewport also generated an exact duplicate checkpoint and metadata. These
links exist only in this workspace until cleanup; artifacts are intentionally not
versioned. Re-run browser tests to generate fresh examples elsewhere.

Local `node_modules` occupied approximately **71 MB**. The first Chromium download
was approximately **192 MB** compressed. Generated artifacts across development
runs occupied approximately **1 MB** before the final test pass. These are local
observations, not an Azure CPU/RAM/capacity benchmark. Trace finalization may use
transient disk space beyond the retained-artifact budget; deployment needs OS
quotas, process limits and resource profiling. No Azure resource testing occurred.

## Acceptance and outstanding configuration

| Acceptance item | Result |
| --- | --- |
| Independent directory/dependencies and local commands | Implemented |
| Chromium installation/launch and cleanup | Verified in harness |
| Mobile/tablet/desktop screenshots and metadata | Verified in harness |
| Deterministic findings, duplicates, JSON and Markdown | Verified in harness |
| Limits, cancellation, safe routing and ignored artifacts | Verified as described above |
| Existing app remains independent | No runtime/build dependency or application changes introduced |
| Actual invoice flow with synthetic Hexora data | **Blocked — not run** |
| Account/business/auth parity with real isolated backend | **Blocked — not run** |
| All additional invoice dialogs and responsive controls | Source-defined subset; full integration coverage pending |
| No paid AI, production writes or deployment | Preserved |

Supply the `.env.example` fields, provision a dedicated test account/business,
synthetic issued/draft invoices with PDF and active client, and implement the
private backend isolation attestation documented in README. The backend must use
an isolated database and disabled external/background effects. No production
credentials were copied and no frontend fixture-token shortcut was introduced.

Then run from root:

```bash
cd automation
npm ci
npm run automation:setup
# Populate .env only after provisioning the isolated environment.
npm run automation:audit:invoices
npm run automation:report
```

The invoice flow has 10 checkpoints × 3 default viewports = 30 captures. Review
failures, expected data and known shell reads before changing the allowlist. Do
not weaken isolation or mark unexecuted steps verified to satisfy acceptance.

## Phase 2 readiness

The engine, registry and versioned reports provide a useful starting boundary.
**Do not start Phase 2 yet:** complete isolated invoice integration, review its
screenshots, and obtain explicit owner approval. Dashboard authorization, hosting,
scheduling, persistent history, AI budgets and generated prompts remain inactive.
