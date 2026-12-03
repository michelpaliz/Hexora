#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
# GUI-launched editors may not inherit a terminal's Node version-manager PATH.
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  if [[ -x "$HOME/.local/share/hexora/node/bin/node" ]]; then
    export PATH="$HOME/.local/share/hexora/node/bin:$PATH"
  fi
fi
command -v node >/dev/null && command -v npm >/dev/null || {
  echo 'Node/npm missing. Install Node 24 and restart the editor.' >&2
  exit 1
}
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); if(major<22 || (major===22 && minor<12)) {console.error("Node 22.12+ required; Node 24 recommended.");process.exit(1)}'
export VITE_BASE_PATH=/hexora-react/
export NO_COLOR=1
exec npm run dev -- --port 5173 --strictPort
