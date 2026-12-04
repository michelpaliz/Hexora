#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd)"
backend_root="${HEXORA_BACKEND_ROOT:-${repo_root}/../Hexora-backend/backend-server/hexora}"
env_file="${HEXORA_BACKEND_ENV_FILE:-${backend_root}/.env.automation.local}"

if [[ ! -f "$env_file" ]]; then
  echo "Missing isolated backend configuration: $env_file" >&2
  echo "Create it from the documented local-only template; never copy a production .env." >&2
  exit 1
fi
if [[ ! -f "$backend_root/index.js" || ! -f "$backend_root/package.json" ]]; then
  echo "Backend checkout is incomplete: $backend_root" >&2
  exit 1
fi
if [[ ! -f "$backend_root/config/automationIsolation.js" ]]; then
  echo "Backend source has no automation isolation mode; refusing to launch it." >&2
  echo "Add reviewed backend guards before starting any local audit service." >&2
  exit 1
fi

mongo_url="$(sed -n 's/^MONGODB_URL=["'"']\{0,1\}\([^"'"']*\)["'"']\{0,1\}.*/\1/p' "$env_file" | head -n 1)"
if [[ "$mongo_url" != mongodb://127.0.0.1:*/*_automation* && "$mongo_url" != mongodb://localhost:*/*_automation* ]]; then
  echo "MONGODB_URL must target a loopback database whose name contains _automation." >&2
  exit 1
fi
for required in HEXORA_AUTOMATION_MODE HEXORA_AUTOMATION_SYNTHETIC_ONLY HEXORA_AUTOMATION_EXTERNAL_SERVICES_DISABLED; do
  if ! grep -Eq "^${required}=true$" "$env_file"; then
    echo "$required=true is required in $env_file" >&2
    exit 1
  fi
done

cd "$backend_root"
export DOTENV_CONFIG_PATH="$env_file"
export NODE_ENV=automation
export JOB_LEADER=0
export ENABLE_MAIL_SYNC_SCHEDULER=false
export ENABLE_COMMUNITY_REWARD_SCHEDULER=false
export ENABLE_LOCAL_NEWS_SCHEDULER=false
exec node -r dotenv/config index.js
