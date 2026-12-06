#!/usr/bin/env bash
# Prove that an upgrade keeps the data it promised to keep.
#
#   bash scripts/upgrade-test.sh [from-tag] [to-tag]
#
# Starts the old release against a fresh database, writes real accounts,
# sessions and an organization through the API, then starts the new release
# against the same database and compares what came back. Exit code is the
# verdict. It never touches docker/.env: a throwaway --env-file is used instead.
set -euo pipefail

FROM=${1:-0.6.0}
TO=${2:-0.6.1}
PORT=${PORT:-3121}
PROJECT=ownauth-upgrade
DIR=$(mktemp -d)
PASS=0
FAIL=0

cd "$(dirname "$0")/.."

cat > "$DIR/test.env" <<EOF
BETTER_AUTH_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=upgrade-test
BASE_URL=http://127.0.0.1:$PORT
TRUSTED_ORIGINS=http://127.0.0.1:$PORT
AUTH_PORT=$PORT
APP_VERSION=$FROM
EOF

COMPOSE="docker compose -p $PROJECT --env-file $DIR/test.env -f docker/compose.yml -f docker/compose.image.yml"

cleanup() {
	OWNAUTH_VERSION=$TO $COMPOSE down -v >/dev/null 2>&1 || true
	rm -rf "$DIR"
}
trap cleanup EXIT

healthy() {
	for _ in $(seq 1 40); do
		code=$(curl -s -o /dev/null -w '%{http_code}' -m 3 "http://127.0.0.1:$PORT/api/health" || true)
		[ "$code" = "200" ] && return 0
		sleep 3
	done
	return 1
}

check() { # label expected actual
	if [ "$2" = "$3" ]; then
		echo "  PASS  $1: $3"
		PASS=$((PASS + 1))
	else
		echo "  FAIL  $1: expected $2, got $3"
		FAIL=$((FAIL + 1))
	fi
}

psql_q() {
	docker exec "$(docker ps -qf "name=${PROJECT}-db-1")" \
		psql -U ownauth -d ownauth -tAq -c "SET search_path TO public; $1"
}

api() { # path method json
	local method=${2:-GET}
	if [ -n "${3:-}" ]; then
		curl -s -X "$method" "http://127.0.0.1:$PORT$1" \
			-H 'content-type: application/json' -H "origin: http://127.0.0.1:$PORT" -d "$3"
	else
		curl -s -X "$method" "http://127.0.0.1:$PORT$1" -H "origin: http://127.0.0.1:$PORT"
	fi
}

echo "== $FROM: fresh install on :$PORT =="
OWNAUTH_VERSION=$FROM $COMPOSE up -d db auth >/dev/null 2>&1
healthy || { echo "FAIL: $FROM never became healthy"; exit 1; }
echo "  healthy"

echo "== seed through the API =="
for i in 1 2 3; do
	api /api/auth/sign-up/email POST \
		"{\"email\":\"up$i@example.com\",\"password\":\"correct-horse-battery-$i\",\"name\":\"Upgrade $i\"}" >/dev/null
done
HEADERS="$DIR/headers"
curl -s -D "$HEADERS" -o /dev/null -X POST "http://127.0.0.1:$PORT/api/auth/sign-in/email" \
	-H 'content-type: application/json' -H "origin: http://127.0.0.1:$PORT" \
	-d '{"email":"up1@example.com","password":"correct-horse-battery-1"}'
COOKIE=$(grep -i '^set-cookie' "$HEADERS" | head -1 | sed 's/^[^:]*: //' | cut -d';' -f1)
curl -s -X POST "http://127.0.0.1:$PORT/api/auth/organization/create" \
	-H 'content-type: application/json' -H "origin: http://127.0.0.1:$PORT" -H "cookie: $COOKIE" \
	-d '{"name":"Upgrade Org","slug":"upgrade-org"}' >/dev/null

sed -i "s|^APP_VERSION=.*|APP_VERSION=$TO|" "$DIR/test.env"
BEFORE_USERS=$(psql_q 'select count(*) from "user"')
BEFORE_SESSIONS=$(psql_q 'select count(*) from session')
BEFORE_ORGS=$(psql_q 'select count(*) from organization')
BEFORE_KID=$(curl -s "http://127.0.0.1:$PORT/api/auth/jwks" | sed 's/.*"kid":"\([^"]*\)".*/\1/')
echo "  users=$BEFORE_USERS sessions=$BEFORE_SESSIONS orgs=$BEFORE_ORGS kid=$BEFORE_KID"

echo "== replace the image with $TO, same database =="
OWNAUTH_VERSION=$TO $COMPOSE up -d --no-deps auth >/dev/null 2>&1
healthy || { echo "FAIL: $TO never became healthy on the old database"; exit 1; }
VERSION=$(curl -s "http://127.0.0.1:$PORT/api/health" | sed 's/.*"version":"\([^"]*\)".*/\1/')
echo "  running $VERSION"

echo "== compare =="
check "users preserved" "$BEFORE_USERS" "$(psql_q 'select count(*) from "user"')"
check "sessions preserved" "$BEFORE_SESSIONS" "$(psql_q 'select count(*) from session')"
check "organizations preserved" "$BEFORE_ORGS" "$(psql_q 'select count(*) from organization')"
check "jwks key unchanged" "$BEFORE_KID" "$(curl -s "http://127.0.0.1:$PORT/api/auth/jwks" | sed 's/.*"kid":"\([^"]*\)".*/\1/')"
check "old password still signs in" "200" \
	"$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/api/auth/sign-in/email" \
		-H 'content-type: application/json' -H "origin: http://127.0.0.1:$PORT" \
		-d '{"email":"up1@example.com","password":"correct-horse-battery-1"}')"
check "ops migration recorded" "1" \
	"$(psql_q "select count(*) from ownauth._migrations where id = '0002_audit_event_created_at_idx'")"

echo
echo "$PASS passed, $FAIL failed (final version $VERSION)"
[ "$FAIL" -eq 0 ]
