#!/usr/bin/env bash
# Build the ownauth image deterministically.
#
# Why this wrapper exists:
#   `docker compose build` routes through Bake in recent Compose versions. Bake
#   needs the buildx plugin. On hosts without it (e.g. CT109), the build actually
#   succeeds — layers export, the image is tagged — and THEN the bake metadata
#   step fails with "Internal: context deadline exceeded". The image is fine, but
#   the exit code screams failure and CI treats a good build as broken.
#   COMPOSE_BAKE=false forces the classic builder path.
set -euo pipefail
cd "$(dirname "$0")/../docker"
exec env COMPOSE_BAKE=false docker compose build "$@"
