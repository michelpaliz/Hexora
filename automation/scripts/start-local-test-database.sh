#!/usr/bin/env bash
set -euo pipefail

state_dir="${HEXORA_LOCAL_STATE_DIR:-${HOME}/.hexora/automation}"
db_path="${HEXORA_LOCAL_DB_PATH:-${state_dir}/mongodb}"
pid_file="${state_dir}/mongod.pid"
log_file="${state_dir}/mongod.log"
port="${HEXORA_LOCAL_DB_PORT:-27018}"

if ! command -v mongod >/dev/null 2>&1; then
  echo "No mongod executable is installed; refusing to substitute a remote database." >&2
  exit 1
fi
mkdir -p "$state_dir" "$db_path"
if [[ -f "$pid_file" ]] && kill -0 "$(cat "$pid_file")" 2>/dev/null; then
  echo "Local test MongoDB is already running (pid $(cat "$pid_file"))."
  exit 0
fi
rm -f "$pid_file"
mongod --dbpath "$db_path" --bind_ip 127.0.0.1 --port "$port" --fork --logpath "$log_file" --pidfilepath "$pid_file"
echo "Local test MongoDB started on 127.0.0.1:${port}."
