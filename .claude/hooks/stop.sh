#!/usr/bin/env bash
set -uo pipefail

input="$(cat)"
if printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
    exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 1

if ! output="$(npm run lint:fix 2>&1)"; then
    printf 'npm run lint:fix が失敗しました。\n%s\n' "$output" >&2
    exit 2
fi

if ! output="$(npm run test:coverage 2>&1)"; then
    printf 'npm run test:coverage が失敗しました。\n%s\n' "$output" >&2
    exit 2
fi
