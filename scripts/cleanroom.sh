#!/usr/bin/env bash
# Clean-room acceptance: clone the repo as a stranger would, start it against an
# empty database with a real password, and prove the instance is usable.
#
#   bash scripts/cleanroom.sh [port]
#
# Requires: git, docker, a working git remote. Destroys nothing outside the
# `cleanroom` compose project and /tmp/cleanroom.
set -uo pipefail

PORT=${1:-3102}
WORK=/tmp/cleanroom
PROJECT=cleanroom
BRANCH=${BRANCH:-main}
REPO=${REPO:-$(git config --get remote.origin.url)}

pass=0
fail=0
check() { # label expected actual
	if [ "$2" = "$3" ]; then printf '  PASS  %-46s %s\n' "$1" "$3"; pass=$((pass + 1));
	else printf '  FAIL  %-46s expected %s, got %s\n' "$1" "$2" "$3"; fail=$((fail + 1)); fi
}

echo "== reset =="
[ -d "$WORK" ] && ( cd "$WORK/docker" 2>/dev/null && docker compose -p "$PROJECT" down -v --remove-orphans >/dev/null 2>&1 )
docker ps -aq --filter "label=com.docker.compose.project=$PROJECT" | xargs -r docker rm -f >/dev/null 2>&1
docker volume ls -q | grep -E "^${PROJECT}_" | xargs -r docker volume rm -f >/dev/null 2>&1
rm -rf "$WORK" /tmp/cleanroom-override.yml

echo "== clone $REPO ($BRANCH) =="
git clone --depth 1 --branch "$BRANCH" "$REPO" "$WORK" >/dev/null 2>&1 || { echo "clone failed"; exit 1; }
check "registry artifacts are not committed" "0" "$(ls "$WORK/apps/auth-service/public/r" 2>/dev/null | wc -l | tr -d ' ')"

echo "== fresh environment (real password, not the default) =="
cat > "$WORK/docker/.env" <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 12)
BETTER_AUTH_SECRET=$(openssl rand -base64 32)
BASE_URL=http://127.0.0.1:$PORT
TRUSTED_ORIGINS=http://127.0.0.1:$PORT
APP_VERSION=cleanroom
ENV

cat > /tmp/cleanroom-override.yml <<YML
services:
  auth:
    ports: !override
      - "$PORT:3000"
YML

echo "== build and start =="
( cd "$WORK/docker" && docker compose -p "$PROJECT" -f compose.yml -f /tmp/cleanroom-override.yml up -d --build --wait >/tmp/cleanroom.log 2>&1 )
for _ in $(seq 1 60); do
	st=$(docker inspect --format '{{.State.Health.Status}}' "${PROJECT}-auth-1" 2>/dev/null || echo missing)
	[ "$st" = "healthy" ] && break
	sleep 5
done
check "container healthy" "healthy" "$st"
[ "$st" = "healthy" ] || { tail -20 /tmp/cleanroom.log; exit 1; }

B="http://127.0.0.1:$PORT"
O="Origin: $B"

echo "== first run =="
check "health" "200" "$(curl -s -o /dev/null -w '%{http_code}' -m 8 "$B/api/health")"
check "needs setup" '{"needsSetup":true}' "$(curl -s -m 8 "$B/api/setup")"
check "root redirects to /setup" "307" "$(curl -s -o /dev/null -w '%{http_code}' -m 8 "$B/")"
check "registry item served" "200" "$(curl -s -o /dev/null -w '%{http_code}' -m 8 "$B/r/sign-in.json")"
check "openapi served" "200" "$(curl -s -o /dev/null -w '%{http_code}' -m 8 "$B/api/openapi.json")"

echo "== create the first administrator =="
EMAIL="owner-$(date +%s)@example.com"
rm -f /tmp/cr.txt
check "setup endpoint" "200" "$(curl -s -c /tmp/cr.txt -o /dev/null -w '%{http_code}' -X POST "$B/api/setup" \
	-H 'content-type: application/json' -H "$O" \
	-d "{\"name\":\"Owner\",\"email\":\"$EMAIL\",\"password\":\"owner-password-123\"}")"
check "session issued" "1" "$(grep -c better-auth /tmp/cr.txt)"
check "console reachable" "200" "$(curl -s -b /tmp/cr.txt -o /dev/null -w '%{http_code}' "$B/admin")"
check "admin api reachable" "200" "$(curl -s -b /tmp/cr.txt -o /dev/null -w '%{http_code}' "$B/api/admin")"

echo "== setup closes =="
check "needs setup now false" '{"needsSetup":false}' "$(curl -s -m 8 "$B/api/setup")"
check "second setup refused" "409" "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/api/setup" \
	-H 'content-type: application/json' -H "$O" -d '{"email":"x@example.com","password":"xxxxxxxxx"}')"
check "setup page gone" "404" "$(curl -s -o /dev/null -w '%{http_code}' "$B/setup")"

echo "== the instance works =="
check "organization create" "200" "$(curl -s -b /tmp/cr.txt -o /dev/null -w '%{http_code}' -X POST "$B/api/auth/organization/create" \
	-H 'content-type: application/json' -H "$O" -d '{"name":"Owner Studio","slug":"owner-studio"}')"
check "sign in works" "200" "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/api/auth/sign-in/email" \
	-H 'content-type: application/json' -H "$O" -d "{\"email\":\"$EMAIL\",\"password\":\"owner-password-123\"}")"

echo
echo "  $pass passed, $fail failed"
echo "  (the instance is left running for inspection: docker compose -p $PROJECT down -v to remove)"
rm -f /tmp/cr.txt
[ "$fail" -eq 0 ]
