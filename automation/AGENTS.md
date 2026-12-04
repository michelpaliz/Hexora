# Automation Phase 1

Follow the root instructions and UX_UI_RULES.md. This service is internal tooling.
Keep dependencies and generated output independent of both application frontends.
Only local/isolated staging, dedicated accounts and synthetic data are permitted.
Fail closed on missing isolation verification; never inject fabricated auth tokens.
Flows are validated data, never scripts. Changes to network policy require tests.
Never add AI calls, automatic repairs, commits, scheduling, dashboards or deployment
as part of Phase 1. Never commit auth state, credentials, traces or screenshots.
Run typecheck, unit tests and Chromium harness tests. Harness tests do not establish
Hexora integration parity; report authenticated integration blockers accurately.
