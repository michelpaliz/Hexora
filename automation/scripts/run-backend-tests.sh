#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
backend_root="${HEXORA_BACKEND_ROOT:-${repo_root}/../Hexora-backend/backend-server/hexora}"
env_file="${HEXORA_BACKEND_ENV_FILE:-${backend_root}/.env.automation.local}"
if [[ ! -f "$env_file" ]]; then
  echo "Backend tests are blocked until an isolated local env exists: $env_file" >&2
  exit 1
fi
if ! grep -Eq '^MONGODB_URL=mongodb://(127\.0\.0\.1|localhost):[^/]+/[^[:space:]]*_automation' "$env_file"; then
  echo "Backend tests refuse non-loopback or non-_automation MongoDB URLs." >&2
  exit 1
fi
cd "$backend_root"
export DOTENV_CONFIG_PATH="$env_file"
exec npm test
