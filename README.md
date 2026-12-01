# ownauth

A standalone, self-hosted authentication service. One container, one Postgres, one config file.
Better Auth for the engine, TanStack Start for the UI, an in-house shadcn registry for the components,
and no outbound calls to anyone.

```
docker compose up -d   # → http://localhost:3000
```

**Status: M0 (foundation) — boots, migrates, and serves. No UI yet.** The sign-in surface lands in M1.

---

## Why

Hosted auth gives you great DX and someone else's copy of your users. Library auth gives you your data
and a week of plumbing. ownauth is the middle: the ergonomics of a hosted product, with every user row
in a Postgres you own, and nothing phoning home.

## What works today

| Capability | State |
|---|---|
| YAML config: Zod-validated, strict, human error messages | ✅ |
| Boot migrations under a Postgres advisory lock | ✅ |
| Better Auth mounted at `/api/auth/*` | ✅ |
| `GET /api/health` (DB latency, plugins, config source) | ✅ |
| Bootstrap admin on first boot | ✅ |
| Plugin assembly with a guaranteed ordering invariant | ✅ |
| shadcn registry + `shadcn add` install loop | ✅ |
| Docker image (245 MB), compose stack with healthchecks | ✅ |
| Sign-in / sign-up / account / orgs / admin UI | M1–M4 |
| JWKS + OpenAPI for non-Node backends | M5 |

## Quick start

```bash
git clone https://github.com/TariqJandaly/ownauth
cd ownauth/docker
cp .env.example .env

# required: a secret and a URL
sed -i "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(openssl rand -base64 32)|" .env

docker compose up -d --wait
curl -s localhost:3000/api/health | jq
```

Building the image yourself: use `./scripts/build.sh`, not `docker compose build`.
Compose routes builds through Bake, which needs the buildx plugin; on hosts without it the
build succeeds and is tagged, then fails afterwards with `Internal: context deadline exceeded`.

First boot creates the schema, applies migrations, and (if `BOOTSTRAP_ADMIN_EMAIL` is set) creates an
admin, printing a generated password **once** to the logs:

```bash
docker compose logs auth | grep "bootstrap admin"
```

## Configuration

`config/auth.config.yaml` is mounted read-only. Unknown keys fail the boot with the supported list —
config mistakes never degrade into silent behaviour changes.

```yaml
version: 1
branding:  { name: ACME, accent: "#2563eb" }
database:  { mode: dedicated, schema: auth }
auth:
  emailPassword: { enabled: true, requireEmailVerification: false }
  social: {}
  session: { expiresIn: 604800, updateAge: 86400 }
plugins:
  organization: { teams: false, defaultRoles: [owner, admin, member] }
  twoFactor:    { issuer: ACME }
  passkey: true
  apiKey:  true
  jwt:     { audience: acme-app }
email: { provider: console }
```

### Database modes

**`dedicated`** (default) — the service has its own database and volume. Cleanest isolation.

**`schema`** — point `DATABASE_URL` at the database your app already uses and auth tables land in their
own schema, so you can join identity to application data in one query:

```yaml
database: { mode: schema, schema: auth }
```

```sql
select u.email, p.title from auth."user" u join public.posts p on p.author_id = u.id;
```

Our own tables always live in the `ownauth` schema, never mixed with yours.

## Architecture invariants

These are enforced in code, not convention — each one is a bug that is expensive to find later.

1. **Plugin order is builder-owned.** The TanStack Start cookie plugin is always appended last. If it
   drifts, sign-out stops clearing cookies and presents as a browser bug.
2. **Canonical plugin order, not config order.** Zod normalises object keys to schema order, so
   "declared order" is not a real thing. `PLUGIN_ORDER` decides.
3. **Closed plugin whitelist.** A plugin exists in config only because it exists in `PLUGIN_KEYS`.
4. **Plugins are injected factories.** `packages/core` never imports `better-auth`, so assembly rules
   are testable without a framework or a database.
5. **One migration owner per step, one lock.** Advisory lock → schema → Better Auth tables → ops tables
   → bootstrap admin. Two replicas cannot race.
6. **Process state lives on `globalThis`.** The bundler emits one chunk per route; a module-level
   singleton is initialised once per chunk (observed: duplicate instances, duplicate pools).
7. **Ops tables are always `ownauth.*`.** Never in `public`, never in your schema.

## Repository layout

```
apps/auth-service/     TanStack Start: auth API, pages, /admin, registry.json
packages/config/       Zod schema, defaults merge, env interpolation, error formatting
packages/core/         plugin whitelist + ordering, cookie-domain derivation
docker/                Dockerfile, compose stack, .env.example
config/                the file users edit
```

## Development

```bash
pnpm install
pnpm -r test          # 15 unit tests
pnpm -r typecheck
pnpm --filter @ownauth/auth-service dev
```

Requires Node 22 and a Postgres 16 for the service to boot.

## Roadmap

| Milestone | Scope |
|---|---|
| M0 ✅ | Foundation, config, migrations, container |
| M1 | Auth block: sign-in, sign-up, reset, verify (7 registry components) |
| M2 | Account block: profile, security, sessions, 2FA, passkeys |
| M3 | Organizations: switcher, members, invitations, roles |
| M4 | Admin dashboard |
| M5 | JWKS + OpenAPI, any-language integration examples |
| M6 | Docs site, live demo, v0.1 release |

## Licence

MIT
