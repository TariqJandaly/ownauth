#!/usr/bin/env bash
# Dump the database, then prove the dump restores.
#
#   bash scripts/backup.sh [output-directory]
#
# A backup nobody restored is a guess. This writes the dump, restores it into a
# scratch database inside the same Postgres container, compares row counts, and
# only then calls it a backup.
set -euo pipefail

cd "$(dirname "$0")/.."
OUT=${1:-backups}
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
FILE="$OUT/ownauth-$STAMP.sql.gz"
SCRATCH="restore_check_$(date +%s)"
COMPOSE="docker compose -f docker/compose.yml"

# Which schema holds the tables. Read from the config so a non-default instance
# is backed up and verified by the same script.
AUTH_MODE=$(grep -E "^[[:space:]]*mode:" config/auth.config.yaml 2>/dev/null | head -1 | awk '{print $2}')
AUTH_SCHEMA=${AUTH_SCHEMA:-$(grep -E "^[[:space:]]*schema:" config/auth.config.yaml 2>/dev/null | head -1 | awk '{print $2}')}
# dedicated means its own database, so the tables live in public whatever the
# schema field says. schema mode is the shared-database case and honours it.
if [ "${AUTH_MODE:-dedicated}" = "dedicated" ]; then AUTH_SCHEMA=public; fi
AUTH_SCHEMA=${AUTH_SCHEMA:-public}

mkdir -p "$OUT"

counts() { # database
	$COMPOSE exec -T db psql -U ownauth -d "$1" -tAq -v ON_ERROR_STOP=1 \
		-c "SET search_path TO \"$AUTH_SCHEMA\", public" \
		-c "SELECT (SELECT count(*) FROM \"user\") || ',' ||
		           (SELECT count(*) FROM session) || ',' ||
		           (SELECT count(*) FROM organization) || ',' ||
		           (SELECT count(*) FROM ownauth.audit_event)"
}

echo "== source (schema $AUTH_SCHEMA) =="
BEFORE=$(counts ownauth)
echo "  users,sessions,orgs,audit = $BEFORE"

echo "== dump =="
$COMPOSE exec -T db pg_dump -U ownauth -d ownauth --no-owner --clean --if-exists \
	| gzip -9 > "$FILE"
echo "  $FILE ($(du -h "$FILE" | cut -f1))"

echo "== restore into a scratch database =="
$COMPOSE exec -T db psql -U ownauth -d postgres -q -c "DROP DATABASE IF EXISTS $SCRATCH"
$COMPOSE exec -T db psql -U ownauth -d postgres -q -c "CREATE DATABASE $SCRATCH"

set +e
gunzip -c "$FILE" | $COMPOSE exec -T db psql -U ownauth -d "$SCRATCH" -q > "/tmp/restore-$$.log" 2>&1
STATUS=$?
set -e

if [ "$STATUS" -ne 0 ]; then
	echo "  restore failed, see /tmp/restore-$$.log"
	$COMPOSE exec -T db psql -U ownauth -d postgres -q -c "DROP DATABASE IF EXISTS $SCRATCH" || true
	exit 1
fi

AFTER=$(counts "$SCRATCH")
echo "  restored: users,sessions,orgs,audit = $AFTER"

$COMPOSE exec -T db psql -U ownauth -d postgres -q -c "DROP DATABASE IF EXISTS $SCRATCH"

if [ "$BEFORE" = "$AFTER" ]; then
	echo
	echo "OK: $FILE restores with matching row counts."
else
	echo
	echo "MISMATCH: source $BEFORE, restored $AFTER" >&2
	exit 1
fi
