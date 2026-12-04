# Phase 1.2 — Unified local workspace

The workspace file is `/Users/michael/Projects/Hexora.code-workspace`.

Roots:

- `Hexora Web Frontend` — existing React/Vite frontend.
- `Hexora Flutter Frontend` — existing Flutter application.
- `Hexora Backend Checkout` — sparse Git worktree from `remotes/hexora-backend/main` at `../Hexora-backend`.
- `Hexora Automation` — Playwright infrastructure inside the existing Hexora repository.

The backend checkout remains a single Git source of truth. It is sparse so the
tracked root README credential leak, `google-services.json`, environment files,
keys, storage, uploads and generated PDFs are not materialized locally.

## Safe local setup

1. Install/use Node 22.12 or newer. This Mac currently has Node v26.14.0 at
   `$HOME/.local/hexora-node/bin`; the workspace terminal settings add it to
   PATH.
2. Install backend dependencies from
   `../Hexora-backend/backend-server` and its `hexora` application directory
   only after reviewing the isolated local environment requirements:

   ```bash
   cd ../Hexora-backend/backend-server && npm ci
   cd hexora && npm ci
   ```
3. Install automation dependencies in `Hexora/automation` and Chromium using
   its README commands.
4. Install MongoDB separately if a local `mongod` executable is not present.
5. Create `../Hexora-backend/backend-server/hexora/.env.automation.local` with
   loopback MongoDB URL ending in `_automation`, synthetic-only attestations,
   disabled external services, local JWT secrets and synthetic account IDs.
   Never copy production `.env` files or credentials.

The backend helper tasks fail closed when these prerequisites are missing. The
current backend source also starts some processors unconditionally after DB
connection, so the isolated backend still requires a reviewed automation-mode
hardening change before a real audit is allowed.

## Workspace tasks

Use Command Palette → `Tasks: Run Task`:

- Start Web Frontend
- Start local test database
- Start isolated local backend
- Start complete development environment
- Test Web Frontend
- Test Backend
- Run Playwright Audit
- Stop local services

The Playwright task remains blocked until the backend exposes the required
`/__automation/isolation` attestation and synthetic fixtures exist. No task
connects to Azure or accepts a production database URL.

## Current validation

- Existing automation typecheck and six unit plus six browser harness tests pass.
- All four workspace roots are accessible.
- The backend worktree is detached from production and contains no checked-out
  production `.env` or Azure SSH configuration.
- Frontend/backend communication and real invoice screenshots remain unverified
  until the isolated MongoDB, backend hardening, account and fixtures are ready.
