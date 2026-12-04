#!/usr/bin/env bash
set -euo pipefail

state_dir="${HEXORA_LOCAL_STATE_DIR:-${HOME}/.hexora/automation}"
pid_file="${state_dir}/mongod.pid"
if [[ -f "$pid_file" ]]; then
  pid="$(cat "$pid_file")"
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid"
    echo "Stopped managed local MongoDB (pid $pid)."
  fi
  rm -f "$pid_file"
else
  echo "No managed local MongoDB process found. Stop VS Code foreground tasks from their terminals."
fi
