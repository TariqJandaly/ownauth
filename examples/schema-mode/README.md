# `database.mode: schema` — ownauth inside your existing database

The default is `mode: dedicated`: ownauth gets its own database. `mode: schema`
puts the auth tables in a schema of your database instead, so an app query can
join accounts to your own tables in one statement.

This directory proves it, and keeps the proof runnable.

```bash
# 1. start a second instance pointed at the same database, in schema mode
docker compose -f docker/compose.yml --profile schema-mode up -d auth-schema

# 2. run the proof
bash examples/schema-mode/prove.sh
```

What `prove.sh` does:

1. signs a user up through the schema-mode instance (`:3101`)
2. creates an app-owned table with a row referencing that user
3. joins `auth."user"` to the app table in **one** query
4. asserts the row came back, then removes the app-table row

## Why it matters

Self-hosting is usually an argument about ownership. This is the version of it
that a developer can check in ten seconds:

```sql
SELECT u.email, n.body
  FROM auth."user" u
  JOIN public.app_note n ON n.user_id = u.id;
```

No sync job, no webhook, no copy of the user table. The account row is in the
same Postgres as the data it belongs to.

## What mode: schema actually does

| | `dedicated` | `schema` |
|---|---|---|
| Target | its own database (`DATABASE_URL`) | one schema in your database |
| `search_path` | pinned to `public` | pinned to the configured schema |
| Ops tables | `ownauth.*` | `ownauth.*` (always, both modes) |
| Manual schema setup | not needed | **not needed** — created at boot |
| Join with app tables | across databases, impossible | one query |

The schema must not be `public`: dumping auth tables into an application's
public schema is rejected at config load, because the collision would show up
later as a mysterious type conflict.
