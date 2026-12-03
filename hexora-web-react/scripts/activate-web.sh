#!/usr/bin/env bash
# Invoked remotely by deploy-web.sh, not directly on the developer machine.
set -euo pipefail
stage="${1:-}"
release="${2:-}"
[[ "$stage" =~ ^/tmp/hexora-react-upload\.[A-Za-z0-9]+$ ]] || exit 2
[[ "$release" =~ ^hexora-react-[0-9]{8}T[0-9]{6}Z-[A-Za-z0-9]+$ ]] || exit 2
[[ "$EUID" == 0 ]] || { echo 'Activation requires sudo.' >&2; exit 1; }
exec 9>/var/lock/hexora-react-deploy.lock
flock -n 9 || { echo 'Another deployment is activating.' >&2; exit 1; }
config="$(readlink -f /etc/nginx/sites-enabled/hexora.conf)"
[[ "$config" == /etc/nginx/* ]] || exit 2
target="/var/www/$release"
backup="/etc/nginx/hexora.before-$release.conf"
candidate="/etc/nginx/hexora.candidate-$release.conf"
test ! -e "$target"
test ! -e "$backup"
test -s "$stage/index.html"
test -s "$stage/flutter_service_worker.js"
test -d "$stage/assets"
# Fail closed if routing is no longer the known versioned React deployment.
old="$(grep -oE '/var/www/hexora-react-[A-Za-z0-9_-]+' "$config" | sort -u)"
[[ "$old" =~ ^/var/www/hexora-react-[A-Za-z0-9_-]+$ ]] || { echo 'Unexpected nginx layout; review manually.' >&2; exit 1; }
test -s "$old/index.html"
cp -a "$config" "$backup"
mkdir "$target"
cp -a "$stage/." "$target/"
# Keep old hashed lazy chunks available for already-open tabs. Never overwrite
# assets supplied by the new build. No prior release or Flutter tree is deleted.
cp -an "$old/assets/." "$target/assets/"
chmod -R a+rX "$target"
sed "s|$old|$target|g" "$backup" > "$candidate"
activated=0
rollback() {
  code=$?
  if [[ $code -ne 0 && $activated == 1 ]]; then
    echo 'Activation/health check failed; restoring previous routing.' >&2
    cp -a "$backup" "$config"
    if nginx -t && systemctl reload nginx; then
      echo 'Previous routing restored.' >&2
    else
      echo "URGENT: automatic rollback failed. Backup: $backup" >&2
    fi
  fi
  exit "$code"
}
trap rollback EXIT
# Catch a concurrent manual config change before replacing it.
cmp "$config" "$backup"
activated=1
install -m 644 "$candidate" "$config"
nginx -t
systemctl reload nginx
check_dir="$(mktemp -d /tmp/hexora-react-health.XXXXXXXX)"
# A graceful reload can briefly serve an old worker's entry. Require matching
# bytes, with a bounded retry; persistent mismatches still trigger rollback.
for route in /hexora/ /hexora/createReceipt; do
  matched=0
  for attempt in 1 2 3 4 5 6; do
    if curl --fail --silent --show-error --max-time 20 \
      --resolve hexora.dev:443:127.0.0.1 "https://hexora.dev$route" -o "$check_dir/index.html" \
      && cmp -s "$target/index.html" "$check_dir/index.html"; then
      matched=1
      break
    fi
    if [[ "$attempt" != 6 ]]; then sleep 1; fi
  done
  [[ "$matched" == 1 ]] || { echo "New entry did not become active: $route" >&2; exit 1; }
done
while IFS= read -r asset; do
  curl --fail --silent --show-error --max-time 20 --resolve hexora.dev:443:127.0.0.1 \
    "https://hexora.dev$asset" -o "$check_dir/asset"
  cmp "$target/${asset#/hexora/}" "$check_dir/asset"
done < <(grep -oE '/hexora/assets/[A-Za-z0-9._-]+' "$target/index.html" | sort -u)
curl --fail --silent --show-error --max-time 20 --resolve hexora.dev:443:127.0.0.1 \
  https://hexora.dev/hexora/flutter_service_worker.js -o "$check_dir/worker.js"
cmp "$target/flutter_service_worker.js" "$check_dir/worker.js"
# Module workers require a JavaScript MIME type; HTTP 200 alone is insufficient.
shopt -s nullglob
pdf_workers=("$stage"/assets/pdf.worker.*.js)
[[ ${#pdf_workers[@]} -gt 0 ]] || { echo 'Missing bundled PDF worker' >&2; exit 1; }
for worker in "${pdf_workers[@]}"; do
  curl --fail --silent --show-error --max-time 20 --resolve hexora.dev:443:127.0.0.1 \
    --dump-header "$check_dir/pdf-worker.headers" \
    "https://hexora.dev/hexora/assets/${worker##*/}" -o "$check_dir/pdf-worker.js"
  cmp "$worker" "$check_dir/pdf-worker.js"
  grep -Eiq '^content-type: *(application|text)/javascript([;[:space:]]|$)' "$check_dir/pdf-worker.headers" \
    || { echo 'PDF worker is not served as JavaScript; rolling back.' >&2; exit 1; }
done
activated=0
echo "Activated $target"
echo "Previous config: $backup"
echo 'Rollback command (review any later nginx changes first):'
printf "ssh wicchu-server 'sudo cp -a %s %s && sudo nginx -t && sudo systemctl reload nginx'\n" "$backup" "$config"
echo "Upload and health artifacts retained: $stage $check_dir"
