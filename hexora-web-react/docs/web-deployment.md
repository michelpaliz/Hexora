# React web cutover — 2026-12-02

## Client directory workspace release — 2026-12-04 10:11 UTC

Commit `e0181775` was pushed to `codex/react-web-migration` and deployed from the
isolated checkout `/tmp/hexora-clients-release-e0181775`, excluding concurrent
uncommitted invoice-editor work. The release script activated
`/var/www/hexora-react-20261204T101116Z-UFNJLEdz`.

The isolated production build and 290 unit tests passed (one optional check
skipped). 58 desktop/mobile client creation, editing, document relationship and
workspace cases passed locally and again against the deployed assets with
intercepted API fixtures. No live business records were modified. Root and /clients
HTML exactly matched the isolated release; entry assets returned correct MIME
with no-cache entry headers. Existing tabs need a reload to receive the new UI;
save any pending work first.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261204T101116Z-UFNJLEdz.conf`.
The bilingual `client-directory-workspace` announcement remains an unpublished draft.

## Client and issued-invoice editing release — 2026-12-04 09:51 UTC

Commit `39492fcd` was pushed to `codex/react-web-migration` and deployed with the
existing release script, activating `/var/www/hexora-react-20261204T095138Z-dkG224vK`.
The prior live release did not contain these migrations. A browser check against
that prior release confirmed older line-based invoices hit the unsupported-document
state instead of opening the editor; this is not proof of the exact cause of the
user's reported no-op on their own invoice.

TypeScript/production build and 287 unit tests passed (one optional check skipped).
34 desktop/mobile client and invoice editing cases passed locally and again against
the deployed public assets, with API fixtures and no uncaught browser errors.
The invoice suite asserts menu navigation, editor visibility, same-invoice saving,
billing corrections, client reassignment, conflicts and uncertain-write recovery.
No live business records were modified. Public entry and createInvoice HTML exactly
matched the release; JS/CSS assets returned 200 with correct MIME types. Existing
open tabs need a reload to receive the new code; preserve unsaved work first.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261204T095138Z-dkG224vK.conf`.
Announcement drafts `react-client-editing` and `issued-invoice-billing-editing`
remain unpublished. Unrelated working-tree documentation was left untouched.

## Invoice draft persistence release — 2026-12-03 21:46 UTC

User-authorized commit, push and production deployment of `3df2f1ca` on
`codex/react-web-migration` activated
`/var/www/hexora-react-20261203T214624Z-jiYFb2XR` through the existing deployment script.
The commit also records accumulated working-tree updates from earlier deployments.
281 unit tests passed (one optional backend check skipped), TypeScript and the
production build passed. Before deployment, 119 desktop/mobile invoice/document
browser cases passed; an additional 25 review cases asserted no uncaught browser
errors. Each browser run skipped one desktop-only case on mobile.

Activation verified nginx, entry/deep-link bytes, assets, cleanup worker and PDF
worker JavaScript MIME. Public HTTPS entry and createInvoice responses exactly
matched the new build with no-cache/no-store headers. Clean Chromium desktop and
mobile rendered sign-in on both routes without runtime or asset errors.
Authenticated invoice behavior was tested with fixtures, not live business writes.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261203T214624Z-jiYFb2XR.conf`.
New visits/reloads receive this release; existing tabs retain their loaded version
and unsaved work. Flutter fallback and backend routing remain unchanged.
The `invoice-draft-session` announcement remains an unpublished draft; deploying
the app did not publish announcements or send notifications.

The user explicitly approved replacing Flutter at `/hexora/` despite incomplete
migration/live parity. This does not certify every migrated feature or publish
the pending product announcement.

- React: https://hexora.dev/hexora/
- Flutter fallback: https://hexora.dev/hexora-flutter/
- Existing marketing root, API, Socket.IO and server-rendered admin routes unchanged.
- SSH deployment alias: `wicchu-server`.
- React release: `/var/www/hexora-react-20261202T220458Z`.
- Original Flutter rollback tree (unchanged): `/var/www/hexora-web`.
- Fallback copy: `/var/www/hexora-flutter-20261202T220458Z` (base href adjusted;
  `assets` links to the build's `asset_releases/1796203935/assets` for plugin URLs).
- Active nginx config: `/etc/nginx/sites-enabled/hexora.conf`.
- Original nginx backup: `/etc/nginx/hexora.pre-react-20261202T220458Z.conf`.

## Build and future deployments

Run the deployment script from `hexora-web-react`:

```sh
npm run deploy:web
```

It asks you to type `deploy`, tests and builds an isolated production bundle,
uploads a new versioned directory, backs up nginx, validates/reloads it and checks
the served entry, deep link and cleanup worker. Activation errors automatically
restore the prior configuration. It prints an explicit rollback command.
Flutter and API routing remain unchanged. Old hashed assets remain available to
already-open tabs. No old releases are automatically deleted.

Prerequisites: Node 24 LTS (minimum 22.12), dependencies installed with `npm ci`,
SSH/rsync and the configured `wicchu-server` SSH identity with passwordless sudo.
The script deploys the current working tree, including uncommitted changes.

```sh
npm run deploy:web -- --check  # tests/build only: no server access
npm run deploy:web -- --yes    # deploy without interactive confirmation
```

Local build artifacts, remote uploads, versioned releases and backups are retained
for diagnosis/rollback. Review disk usage and prune specific obsolete releases
manually after confirming no active or rollback route depends on them. Do not edit
nginx concurrently with activation. Automated checks do not replace authenticated
workflow validation. Script syntax and local check mode were verified; the new
activation script has not yet been used for a live deployment.

Use the normal Node environment, then build with explicit public settings:

```sh
VITE_BASE_PATH=/hexora/ VITE_FLUTTER_URL=https://hexora.dev/hexora-flutter/ npm run build
```

The default `/hexora-react/` remains for isolated local previews. Do not upload a
default preview build over production. `VITE_*` settings contain no secrets.
Production uses existing same-origin `/api`; the Vite development proxy is not
the production server. The deployed snapshot was built in an isolated temporary
directory to avoid concurrent development builds changing the uploaded bundle.

Upload future builds to a new versioned directory, verify files, back up the
current nginx configuration, update its React static paths, run `sudo nginx -t`,
then reload nginx. Retain prior release assets for open tabs when updating React.
Do not run Flutter's deployment script to deploy React.

Keep `public/flutter_service_worker.js` at the old worker URL with no-cache
headers. It retires only former Flutter caches and unregisters itself; it does
not provide React offline caching. Existing tabs may need a full reload.

## Roll back this cutover

The original Flutter directory was not overwritten. To restore its original routing:

```sh
ssh wicchu-server 'sudo cp -a /etc/nginx/hexora.pre-react-20261202T220458Z.conf /etc/nginx/sites-enabled/hexora.conf && sudo nginx -t && sudo systemctl reload nginx'
```

This restores the pre-cutover nginx config, including removal of fallback routing.
Before a later rollback, compare intervening configuration changes; do not overwrite
unrelated server work. Versioned React and fallback files are retained, not deleted.

## Validation and limitations

Production-base build/typecheck and 178 unit tests passed. Public HTTP checks:
React entry/deep link 200, API health 200, unauthenticated profile 401, cleanup
worker 200/no-cache. Clean Chromium rendered React sign-in on both entry and deep
link without page/network errors. Flutter fallback rendered its registration UI;
its legacy plugin asset path was repaired in the fallback copy.

No live credentials were used, and no business writes, email sends or AI requests
were exercised. Map rendering and full authorized workflow parity remain pending.
The existing release-note draft remains internal and unapproved.

## Email UX update — 2026-12-02 22:35 UTC

User-authorized deployment via `npm run deploy:web -- --yes` activated
`/var/www/hexora-react-20261202T223554Z-7fMj2rRa`. The script passed 189 unit tests,
production build/typecheck, nginx validation and exact-byte entry/deep-link, asset
and cleanup-worker checks. Mail workflows had 32 desktop/mobile fixture passes.

The first activation safely rolled back after receiving the previous entry during
nginx's graceful reload. Activation now retries the exact-byte entry check up to
six times, one second apart; persistent mismatches still roll back. The second
activation passed. Existing Flutter fallback and API routes remain in place.

Previous configuration (rollback; compare later changes before restoring):
`/etc/nginx/hexora.before-hexora-react-20261202T223554Z-7fMj2rRa.conf`.
No live email sends or authenticated business writes were tested.


## Working-tree update — 2026-12-03 18:24 UTC

User-authorized deployment through `npm run deploy:web -- --yes` activated
`/var/www/hexora-react-20261203T182405Z-zpj1dirg` from the current working tree,
including uncommitted changes. TypeScript, production build and 274 unit tests
passed (one skipped). The script verified nginx configuration, exact-byte entry
and deep-link responses, assets, cleanup worker, and PDF worker JavaScript MIME.
An additional public HTTPS request matched the built entry exactly.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261203T182405Z-zpj1dirg.conf`.
Flutter fallback remains available. No backend deployment or announcement
publication was performed. Real microphone/device and authenticated business
workflow validation remain pending.


## AI proposal actions fix — 2026-12-03 18:43 UTC

Deployed via `npm run deploy:web -- --yes` to
`/var/www/hexora-react-20261203T184320Z-vwt594tE`.
Long proposals now scroll separately from their apply/edit actions. Desktop/mobile
fixture checks cover confirmation cancellation, apply-and-edit, editing descriptions
and stale-proposal protection; the long-proposal case also passed at 1318 × 760.
274 unit tests passed (one skipped), along with TypeScript, production build and
script health checks. Public HTTPS entry matched the deployed build.
Rollback config: `/etc/nginx/hexora.before-hexora-react-20261203T184320Z-vwt594tE.conf`.
No live business documents were changed during validation.


## Global feedback — 2026-12-03 19:20 UTC

User-authorized deployment via `npm run deploy:web -- --yes` activated
`/var/www/hexora-react-20261203T192013Z-hCa6jzkv` from the current working tree.
Global confirmation/toast hosts now live once at the application root, including
business selection outside the workspace. All React source was checked for native
alert/confirm/prompt calls: none remain; browser-controlled beforeunload remains.

274 unit tests passed (one skipped); TypeScript and production build passed.
Six targeted desktop/mobile cases passed for invoice save-before-preview,
uncertain-save protection and confirmation from business selection. Deployment
verified nginx, entry/deep-link bytes, assets, cleanup worker and PDF-worker MIME.
Public HTTPS entry exactly matched the new build and retained no-cache/no-store
headers. Clean Chromium desktop/mobile rendered sign-in at Home, createInvoice
and businesses without page errors. No live business writes were performed.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261203T192013Z-hCa6jzkv.conf`.
Existing open tabs keep their loaded code until users reload; do not force reloads
that lose unsaved work. New visits/reloads receive this release. Flutter fallback
and API routing remain unchanged. The bilingual `global-confirmation-feedback`
announcement remains an unpublished draft. Prior fixture limitations remain in
`docs/design/feedback-migration-audit.md`.

## Invoice AI recovery — 2026-12-03 21:09 UTC

Deployed the current working tree through `npm run deploy:web -- --yes` to
`/var/www/hexora-react-20261203T210915Z-olVsLagR`. Fixed document chat history
compatibility, clarification/proposal handling, single-error retry and responsive
composer sizing. 279 unit tests passed (one skipped), 20 targeted desktop/mobile
browser cases passed, and TypeScript/production build and deployment health checks
passed. No backend changes or live business writes were made. See
`design/invoice-ai-recovery.md` for evidence, files and live/device test limitations.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261203T210915Z-olVsLagR.conf`.
New visits/reloads receive the release; existing tabs retain unsaved work.
The bilingual `invoice-ai-generation-recovery` announcement remains an unpublished draft.

## Compact document editing — 2026-12-04 10:20 UTC

Deployed using `npm run deploy:web -- --yes`, under the user's existing instruction
to update the app for all users. Active release:
`/var/www/hexora-react-20261204T102051Z-Ffyx1FwB`.

290 unit tests passed (one skipped), 30 targeted desktop/mobile cases passed,
and production TypeScript/Vite build and deployment health checks passed. The
changes cover invoice/quotation concept editing, receipt row presentation,
shared notes, payment feedback and the unified footer. Detailed scope and validation
boundaries: `design/document-editing.md`. No backend changes or live business writes.

Rollback configuration:
`/etc/nginx/hexora.before-hexora-react-20261204T102051Z-Ffyx1FwB.conf`.
New visits/reloads receive this version. Save work before refreshing existing tabs.
The English/Spanish `compact-document-editing` announcement remains a draft.
