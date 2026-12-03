#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo 'Usage: npm run deploy:web -- [--check | --yes]'
  echo '  --check  Build and test locally only; no server access.'
  echo '  --yes    Skip the production deployment confirmation.'
  echo 'Requires Node 24, npm, ssh, rsync, and access to wicchu-server.'
}
mode="${1:-}"
case "$mode" in --help|-h) usage; exit 0;; ''|--check|--yes) ;; *) usage; exit 2;; esac
[[ $# -le 1 ]] || { usage; exit 2; }
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$project_dir"
for tool in node npm; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Install/use Node 24 LTS first." >&2; exit 1; }
done
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); if(major<22 || (major===22 && minor<12)) {console.error("Node 22.12+ required; Node 24 LTS recommended.");process.exit(1)}'
[[ -d node_modules ]] || { echo 'Run npm ci first.' >&2; exit 1; }
if [[ "$mode" != --check ]]; then
  for tool in ssh rsync; do command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }; done
  if [[ "$mode" != --yes ]]; then
    read -r -p 'Deploy this working tree to https://hexora.dev/hexora/? Type deploy: ' answer
    [[ "$answer" == deploy ]] || { echo 'Cancelled. Nothing deployed.'; exit 0; }
  fi
fi

# Use isolated output so a concurrent development build cannot replace the upload.
build_dir="$(mktemp -d "${TMPDIR:-/tmp}/hexora-react-deploy.XXXXXX")"
echo "Build artifacts: $build_dir"
npm test
VITE_BASE_PATH=/hexora/ VITE_FLUTTER_URL=https://hexora.dev/hexora-flutter/ \
  npm run build -- --outDir "$build_dir/site"
test -s "$build_dir/site/index.html"
test -s "$build_dir/site/flutter_service_worker.js"
node --input-type=module - "$build_dir/site" <<'JS'
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const root=process.argv[2], html=readFileSync(join(root,'index.html'),'utf8');
const assets=[...html.matchAll(/(?:src|href)="(\/hexora\/assets\/[^"?#]+)"/g)].map(m=>m[1]);
if(!assets.some(a=>a.endsWith('.js')) || !assets.some(a=>a.endsWith('.css')) || assets.some(a=>!existsSync(join(root,a.slice('/hexora/'.length))))) throw Error('Production entry assets are missing or have the wrong base path');
const workers=readdirSync(join(root,'assets')).filter(name=>name.startsWith('pdf.worker.'));
if(!workers.length || workers.some(name=>!name.endsWith('.js'))) throw Error('PDF module worker must be bundled as .js for production MIME compatibility');
JS
if [[ "$mode" == --check ]]; then echo 'Checks passed. Nothing uploaded or deployed.'; exit 0; fi

ssh_opts=(-o BatchMode=yes -o ConnectTimeout=10)
ssh "${ssh_opts[@]}" wicchu-server 'set -e; sudo -n true; command -v rsync >/dev/null; command -v flock >/dev/null'
stage="$(ssh "${ssh_opts[@]}" wicchu-server 'mktemp -d /tmp/hexora-react-upload.XXXXXXXX')"
[[ "$stage" =~ ^/tmp/hexora-react-upload\.[A-Za-z0-9]+$ ]] || { echo 'Invalid staging path' >&2; exit 1; }
release="hexora-react-$(date -u +%Y%m%dT%H%M%SZ)-${stage##*.}"
rsync -az -e 'ssh -o BatchMode=yes -o ConnectTimeout=10' "$build_dir/site/" "wicchu-server:$stage/"
# Root access is confined to the reviewed activation script and fixed web paths.
ssh "${ssh_opts[@]}" wicchu-server sudo -n bash -s -- "$stage" "$release" < "$project_dir/scripts/activate-web.sh"
echo "Live: https://hexora.dev/hexora/"
echo "Flutter fallback: https://hexora.dev/hexora-flutter/"
echo "Local artifacts retained: $build_dir"
