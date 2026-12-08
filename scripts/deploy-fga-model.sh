#!/usr/bin/env bash
# Deploys fga/fga.mod to the configured FGA store, reading credentials from
# .env.local. Run this yourself from the project root:
#   ./scripts/deploy-fga-model.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env.local ]; then
  echo "Error: .env.local not found in $(pwd)" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env.local
set +a

if [ -z "${FGA_STORE_ID:-}" ]; then
  echo "Error: FGA_STORE_ID is not set in .env.local" >&2
  exit 1
fi

args=(--store-id "$FGA_STORE_ID" --file fga/fga.mod)

if [ -n "${FGA_CLIENT_ID:-}" ] && [ -n "${FGA_CLIENT_SECRET:-}" ]; then
  args+=(--client-id "$FGA_CLIENT_ID" --client-secret "$FGA_CLIENT_SECRET")
fi
if [ -n "${FGA_API_URL:-}" ]; then
  args+=(--api-url "$FGA_API_URL")
fi
if [ -n "${FGA_API_TOKEN_ISSUER:-}" ]; then
  args+=(--api-token-issuer "$FGA_API_TOKEN_ISSUER")
fi
if [ -n "${FGA_API_AUDIENCE:-}" ]; then
  args+=(--api-audience "$FGA_API_AUDIENCE")
fi

echo "Deploying fga/fga.mod to store $FGA_STORE_ID ..."
fga model write "${args[@]}"
