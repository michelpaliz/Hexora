#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

usage() {
  cat <<'EOF'
Usage:
  ./scripts/git-sync.sh status
  ./scripts/git-sync.sh update
  ./scripts/git-sync.sh publish "commit message"

Commands:
  status   Show the current branch, commit, and working-tree changes.
  update   Fetch and fast-forward only. Refuses to run with local changes.
  publish  Commit all current changes and push the current branch.
EOF
}

current_branch() {
  git symbolic-ref --quiet --short HEAD || {
    echo "Detached HEAD; switch to a branch first." >&2
    exit 1
  }
}

show_status() {
  echo "Repository: $repo_root"
  echo "Branch: $(git symbolic-ref --quiet --short HEAD || echo detached)"
  echo "Commit: $(git rev-parse --short HEAD)"
  git status --short
}

case "${1:-}" in
  status)
    show_status
    ;;
  update)
    if [[ -n "$(git status --porcelain)" ]]; then
      echo "Refusing to update: local changes are present." >&2
      git status --short
      exit 1
    fi
    branch="$(current_branch)"
    git fetch origin "$branch"
    git pull --ff-only origin "$branch"
    echo "Updated $branch safely."
    ;;
  publish)
    message="${2:-}"
    if [[ -z "$message" ]]; then
      echo "Provide a commit message." >&2
      usage >&2
      exit 1
    fi
    branch="$(current_branch)"
    git add -A
    if git diff --cached --quiet; then
      echo "Nothing to publish."
      exit 0
    fi
    git commit -m "$message"
    git push origin "$branch"
    echo "Published $branch."
    ;;
  *)
    usage >&2
    exit 1
    ;;
esac
