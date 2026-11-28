#!/usr/bin/env bash
# Runs ON the target machine. Called over SSH by the pipeline.
# Usage: deploy.sh <env: dev|prod> <image-prefix> <image-tag>
set -euo pipefail

ENV_NAME="$1"; IMAGE_PREFIX="$2"; IMAGE_TAG="$3"
cd "$(dirname "$0")"

# Registry login: the token comes from stdin (REGISTRY_USER is set by the caller).
if [ -n "${REGISTRY_USER:-}" ]; then
  docker login ghcr.io -u "$REGISTRY_USER" --password-stdin
fi

export IMAGE_PREFIX IMAGE_TAG
COMPOSE=(docker compose --env-file ".env.${ENV_NAME}")

"${COMPOSE[@]}" pull
"${COMPOSE[@]}" up -d --remove-orphans --wait --wait-timeout 90
"${COMPOSE[@]}" ps

# Smoke test: the frontend must answer and reach the backend through the proxy.
set -a; . "./.env.${ENV_NAME}"; set +a
for i in 1 2 3 4 5 6; do
  if curl -fsS "http://127.0.0.1:${FRONTEND_PORT}/api/hello"; then echo; echo "smoke test ok"; exit 0; fi
  sleep 5
done
echo "smoke test FAILED" >&2
exit 1
