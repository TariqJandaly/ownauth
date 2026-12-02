#!/usr/bin/env bash
# Proves database.mode: schema — auth tables and app tables in one database,
# joined in one query.
set -uo pipefail
BASE=${BASE:-http://127.0.0.1:3101}
O="Origin: $BASE"
PSQL() { docker exec -i docker-db-1 psql -U ownauth -d ownauth -tAc "$1"; }

echo "== instance =="
curl -s -m 5 "$BASE/api/health" | head -c 200; echo

echo "== sign up a user through the schema-mode instance =="
EMAIL="schema-proof-$(date +%s)@example.com"
curl -s -o /dev/null -w "sign-up %{http_code}\n" -X POST "$BASE/api/auth/sign-up/email" \
  -H 'content-type: application/json' -H "$O" \
  -d "{\"name\":\"Schema Proof\",\"email\":\"$EMAIL\",\"password\":\"schema-proof-password\"}"

UID_=$(PSQL "select id from auth.\"user\" where email='$EMAIL';")
if [ -z "$UID_" ]; then
  echo "FAIL: user not found in schema auth"
  exit 1
fi
echo "user id in auth schema: ${UID_:0:12}…"

echo "== the app's own table, in public =="
PSQL "CREATE TABLE IF NOT EXISTS public.app_note (
        id bigserial PRIMARY KEY,
        user_id text NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now());" >/dev/null
PSQL "DELETE FROM public.app_note WHERE user_id = '$UID_';" >/dev/null
PSQL "INSERT INTO public.app_note (user_id, body) VALUES ('$UID_', 'note written by the app');" >/dev/null

echo "== one query, both schemas =="
docker exec -i docker-db-1 psql -U ownauth -d ownauth -c \
"SELECT u.email,
        u.role,
        n.body,
        n.created_at::date AS noted
   FROM auth.\"user\" u
   JOIN public.app_note n ON n.user_id = u.id;"

ROWS=$(PSQL "SELECT count(*) FROM auth.\"user\" u JOIN public.app_note n ON n.user_id = u.id;")
echo "joined rows: $ROWS"
[ "$ROWS" -ge 1 ] && echo "PASS" || { echo "FAIL"; exit 1; }

echo "== clean up the app row (the account stays) =="
PSQL "DELETE FROM public.app_note WHERE user_id = '$UID_';" >/dev/null
echo "done"
