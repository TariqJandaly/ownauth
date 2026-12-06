# ownauth

A self-hosted **auth backend and admin console**. One container, one Postgres, one config file.
Better Auth for the engine, TanStack Start for the admin UI, an in-house shadcn registry for the
end-user screens, and no outbound calls to anyone.

**Your users never visit ownauth.** They sign in on the customer's own site using components installed
from the registry; ownauth answers the API calls those components make. The only UI ownauth owns is the
admin console.

```
docker compose up -d   # → http://localhost:3000
```

**Status: 0.6.2, public, and honest about it.** Authentication, accounts, organizations, the admin
console, webhooks, transactional email, metrics and a docs site are built. 25 registry items, 86 tests, and
an install path that was run from a clean machine with an empty Docker config and no account.

It has not yet run anyone else's production traffic. Read it before you trust it with identities.

| Surface | Where | For whom |
|---|---|---|
| Auth API | `/api/auth/*` (CORS-enabled) | the customer's app |
| JWKS | `/api/auth/jwks` | their backend, any language |
| **Admin console** | **`/admin`** | the operator |
| Component showcase | `/showcase` | developers |
| Service health | `/api/health` | containers |
| Preview screens | `/auth/*`, `/profile`, **`ui.preview` only** | development and the demo |

The preview screens exist so components can be built and demonstrated against a live backend. A real
deployment sets `ui.preview: false` and they 404.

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
| Better Auth mounted at `/api/auth/*`, JWKS at `/api/auth/jwks` | ✅ |
| `GET /api/health` (DB latency, plugins, config source) | ✅ |
| Bootstrap admin on first boot | ✅ |
| Plugin assembly with a guaranteed ordering invariant | ✅ |
| Sign in, sign up, verify, reset, 2FA, ten shadcn components | ✅ |
| Error codes mapped to sentences (`describeAuthError`) | ✅ |
| Auth flow state machine (`nextFlowState`) | ✅ |
| Component showcase at `/showcase` | ✅ |
| Email: console, Resend, SMTP | ✅ |
| Profile, avatar, verified email change | ✅ |
| Password change with session revocation | ✅ |
| Active sessions with device parsing and per-session revoke | ✅ |
| Linked providers (link / unlink, keeps one way in) | ✅ |
| TOTP enrolment with QR + recovery codes, passkey management | ✅ |
| Boot guard: refuses to start if `BETTER_AUTH_SECRET` no longer matches | ✅ |
| Dark mode: light / dark / system, persisted, no flash on load | ✅ |
| shadcn registry install loop | ✅ |
| Docker image, compose stack with healthchecks | ✅ |
| Organizations: switcher, members, invitations, runtime roles | ✅ |
| Admin console: users, sessions, organizations, audit, settings | ✅ |
| Audit trail with CSV export, every admin mutation incl. failures | ✅ |
| OpenAPI 3.1 at `/api/openapi.json`, 96 operations | ✅ |
| Webhooks: signed deliveries, retries, replay, delivery log | ✅ |
| Email: console, Resend, SMTP; branded HTML; editable copy and preview | ✅ |
| Metrics: `/api/metrics` as JSON or Prometheus, token or admin session | ✅ |
| Backups: `scripts/backup.sh` restores the dump and compares row counts | ✅ |
| Docs site and registry mirror at ownauth.tariqjandaly.com | ✅ |

## Quick start

```bash
git clone https://github.com/TariqJandaly/ownauth
cd ownauth/docker
cp .env.example .env

# required: a secret and a URL
sed -i "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=$(openssl rand -base64 32)|" .env

docker compose up -d --wait
# then open http://localhost:3000/showcase
```

Building the image yourself: use `./scripts/build.sh`, not `docker compose build`.
Compose routes builds through Bake, which needs the buildx plugin; on hosts without it the
build succeeds and is tagged, then fails afterwards with `Internal: context deadline exceeded`.

First boot creates the schema, applies migrations, and (if `BOOTSTRAP_ADMIN_EMAIL` is set) creates an
admin, printing a generated password **once** to the logs.

## Embedding ownauth in your app

This is the intended deployment: the customer's site hosts the UI, ownauth is the backend.

```html
<!-- 1. tell the components where ownauth lives -->
<script>window.__OWNAUTH_URL__ = "https://auth.customer.com";</script>
```

```bash
# 2. install the screens you want (they are yours to edit)
npx shadcn@latest add https://<ownauth-host>/r/sign-in.json
npx shadcn@latest add https://<ownauth-host>/r/sign-up.json
```

```yaml
# 3. let their origin talk to the API, exact match, never a wildcard
TRUSTED_ORIGINS=https://app.customer.com
```

CORS is served by `/api/auth/*` with `Access-Control-Allow-Credentials: true`, reflecting only origins
listed in `TRUSTED_ORIGINS`. Untrusted origins get a 403 preflight and no CORS headers.

**Install ownauth on a subdomain of the customer's domain.** `app.customer.com` calling
`auth.customer.com` shares a first-party cookie; `auth.example.com` serving a site on `customer.com`
would be a third-party cookie, which browsers block regardless of configuration.

## Organizations

A workspace is an organization: members, roles, invitations, and its own slug.
Eight registry components cover it, and the permission decisions come from the
instance, not from the components.

```yaml
plugins:
  organization:
    dynamicAccessControl: true       # owners can create roles at runtime
    allowUserToCreateOrganization: true
    accessControl:                    # the vocabulary roles are expressed in
      board: [create, read, update, delete]
      workspace: [invite, remove, billing]
```

`accessControl` is not optional when runtime roles are on: the server refuses to
start role management with `MISSING_AC_INSTANCE`, and a stored role cannot grant
a permission that is not declared. Built-in roles are derived from it, **owner**
gets everything, **admin** everything except deleting the organization or a role,
**member** reads only, and `roles:` overrides any of them.

| Component | What it does |
|---|---|
| `organization-switcher` | lists the viewer's organizations, switches the active one server-side |
| `organization-list` | every organization with slug and role |
| `create-organization` | name, derived slug, activates the result |
| `organization-general` | rename, change slug, delete (owner only) |
| `organization-members` | members with role menus, removal, owner protected |
| `organization-invitations` | invite, list pending, revoke |
| `organization-roles` | runtime roles and a permission matrix generated from the vocabulary |
| `can` | hides UI the role cannot use |

Two rules the components encode because the API enforces them:

1. **There is no "add member" endpoint.** An existing account joins the same way a
   new one does: invitation → accept. `POST /organization/add-member` is a 404.
2. **The gate is a convenience.** Hiding a button changes nothing; the API refuses
   the same action. A designer inviting a user gets
   `403 YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION` even if they
   craft the request themselves.

## Settings are a file edit

`/admin/settings` writes the same YAML the process boots from. Three consequences
worth knowing before you use it:

- The change is **validated by the boot parser first**. An invalid edit is
  rejected with the field and the reason, and nothing is written.
- It **takes effect on restart**, configuration is read once, at boot.
- The container runs as `node` (uid 1000), so the config directory must be
  writable by that user: `chown -R 1000:1000 config/`. If it is not, the page
  says so and behaves as a viewer instead of pretending to save.

## Documentation

**https://ownauth.tariqjandaly.com**, install, embedding, configuration, components, HTTP API,
upgrade, security and troubleshooting. The site lives in `apps/docs`, built with Fumadocs on
Next 16, so it versions with the product. It also mirrors the registry, which means the install
command in the docs works verbatim:

```bash
npx shadcn@latest add https://ownauth.tariqjandaly.com/r/sign-in.json
```

## Does it actually install?

```bash
bash scripts/cleanroom.sh
```

Clones the repository into /tmp, builds the image, starts it against an empty
database with a random password, and asserts the whole first run: setup screen,
administrator creation, console reachable, setup closed afterwards, registry and
OpenAPI served, organization creation working. It is the release gate, and it has caught a regression in
every release so far.

## Examples

Four runnable proofs, each answering one question:

| Directory | Question it answers | Status |
|---|---|---|
| `examples/next-app` | can a Next.js app own its UI and still use this as its accounts? | **runs**, registry component installed, `/protected` verifies server-side |
| `examples/express-api` | can a non-Better-Auth backend trust the tokens? | **runs**, `jose` only, no ownauth dependency |
| `examples/schema-mode` | do the auth tables live in *my* database, joinable to my tables? | **runs**, one query joins `auth."user"` to `public.app_note` |
| `examples/jwks` | what does a Go/Python/Ruby service need to implement? | Python **verified**; Go and Ruby are references, toolchains absent here |

Each has its own README with the exact commands. The public API surface they
exercise is documented in machine-readable form at `/api/openapi.json`.

## The console

`/admin`, served by this instance, for the operator only, and it is the root: `/`
redirects an admin session here, and anyone else to sign-in. A session without a
role listed in `plugins.admin.adminRoles` gets a 404, not a redirect.

```
Manage     Overview · Users · Organizations · Sessions
Observe    Metrics · Events
Configure  Settings · Configuration · API keys · Webhooks · Security
```

| Page | What it does |
|---|---|
| `/admin` | 14-day signup series, live health, counts, recent and failed admin actions |
| `/admin/users` | filters (verified, unverified, banned, admin), sorting, bulk ban, detail drawer |
| `/admin/organizations` | every workspace with owner, member count and a drill-in of members, roles, invitations |
| `/admin/sessions` | every session on the instance, impersonations flagged, revoke per user |
| `/admin/metrics` | counts, webhook failures, database latency, and the Prometheus scrape snippet |
| `/admin/events` | every admin mutation with actor, target, and outcome, plus **Export CSV** |
| `/admin/settings` | **edits** the config file: branding, session lifetimes, email transport and copy, organization limits, validated by the boot parser, with the previous file kept as `.bak` |
| `/admin/configuration` | the resolved config, and the three ways this deployment is not production-ready |
| `/admin/api-keys` | create and revoke the keys the apiKey plugin issues |
| `/admin/webhooks` | endpoints, signing secret, enable/disable, test delivery, delivery log |
| `/admin/trust` | what this instance resolved: `BASE_URL`, origins, cookie domain, schema, `search_path` |

Actions: ban (with reason and optional expiry), unban, revoke sessions, set
role, delete, impersonate. All but impersonation go through Better Auth's own
admin endpoints, so its invariants hold; each one writes to
`ownauth.audit_event`, including failures, which is what you want when a ban
"did not work".

Two deliberate refusals:

- An admin cannot ban, delete, or re-role their own account over this API.
- The console never trusts the client: every `/api/admin/*` call re-reads the
  session and re-checks the role. The route guard is a convenience.

### Admin API

Same endpoints the console uses, so they can be driven from a script:

```
GET  /api/admin                     overview
GET  /api/admin/users?q=&page=      listing
GET  /api/admin/users/:id           detail (sessions, accounts, orgs, audit)
GET  /api/admin/events              audit trail
GET  /api/admin/events/export       the same rows as CSV
GET  /api/admin/trust               resolved origins, cookies, schema
GET  /api/admin/settings            the editable config subset
POST /api/admin/settings            validated patch, written to the YAML
GET  /api/metrics                   counts, JSON or ?format=prometheus
POST /api/admin/users/:id/ban       { reason, days }
POST /api/admin/users/:id/unban
POST /api/admin/users/:id/revoke-sessions
POST /api/admin/users/:id/role      { role }
POST /api/admin/users/:id/impersonate
POST /api/admin/users/:id/delete
```

## Using the components in your own app

Every component is published to the registry. Install one and its shared files come with it:

```bash
npx shadcn@latest add https://<your-host>/r/sign-in.json
```

That writes `components/auth/sign-in.tsx`, the shared `auth-provider` / `auth-card` / `provider-buttons`,
and the `lib/auth-errors.ts` + `lib/auth-flow.ts` copies, plus whatever shadcn primitives it needs.

| Component | Purpose |
|---|---|
| `auth-provider` | Context: client, redirect target, error handler |
| `auth-card` | Card shell every screen shares |
| `provider-buttons` | Social sign-in with pending state |
| `otp-input` | Segmented code input on shadcn InputOTP |
| `sign-in` | Email/password + social, mapped errors |
| `sign-up` | Creation, parks in the verification state |
| `forgot-password` | Neutral response, never reveals an account |
| `reset-password` | Emailed token → new password |
| `verify-email` | Verifies on mount |
| `two-factor-challenge` | TOTP + recovery code toggle |
| `user-avatar` | Avatar with initials fallback |
| `user-button` | Account dropdown with sign-out |
| `account-settings` | Name, avatar URL, verified email change |
| `change-password` | Password update, optional session revocation |
| `active-sessions` | Device list, relative times, revoke |
| `linked-accounts` | Connected providers, link and unlink |
| `security-settings` | 2FA enrolment (QR + codes) and passkeys |

| `theme-toggle` | Light / dark / system switcher |

See `docs/component-contract.md` for the five rules every component obeys.

### Theming

`ThemeProvider` (next-themes) puts `.dark` on `<html>`; the token block in `src/styles.css` does the rest.
The choice is stored in `localStorage` and the class is applied before paint, so a reload does not flash white.

A single accent hex cannot be readable on both a white and a near-black surface, so the accent is
theme-aware: `branding.accent` drives `--brand` in light mode, and `branding.accentDark` drives
`--brand-dark` in dark mode. Omit `accentDark` and dark mode keeps the neutral light primary instead of
inheriting a dark accent that would render an invisible button.

## Configuration

`config/auth.config.yaml` is mounted read-only. Unknown keys fail the boot with the supported list, 
config mistakes never degrade into silent behaviour changes.

```yaml
version: 1
branding:
  name: ACME
  accent: "#171717"      # light surfaces
  # accentDark: "#a3a3a3"  # optional; omit for the theme's light neutral

database:  { mode: dedicated, schema: auth }
auth:
  emailPassword: { enabled: true, requireEmailVerification: false }
  social: {}
  session: { expiresIn: 604800, updateAge: 86400 }
plugins:
  organization: { teams: false }   # role configuration lands with M3
  twoFactor:    { issuer: ACME }
  passkey: true
  apiKey:  true
  jwt:     true
email: { provider: console }   # console | resend | smtp
```

### Email providers

| Provider | Behaviour |
|---|---|
| `console` | Prints the verification/reset link to the service log. Development only. |
| `resend` | Sends via Resend; requires `RESEND_API_KEY` and `email.from`. |
| `smtp` | Sends via any SMTP server; requires `email.host`, `port`, `from`; optional `SMTP_USER` / `SMTP_PASSWORD`. |

`console` with `requireEmailVerification: true` is refused at boot, you cannot demand verification
through a provider that only writes to stdout.

### Database modes

**`dedicated`** (default), the service has its own database and volume.

**`schema`**, point `DATABASE_URL` at the database your app already uses and auth tables land in their
own schema, so you can join identity to application data in one query:

```sql
select u.email, p.title from auth."user" u join public.posts p on p.author_id = u.id;
```

Our own tables always live in the `ownauth` schema.

## Security posture

Verified by probe, not by assertion:

| Control | State |
|---|---|
| CSRF / origin check on state-changing endpoints | foreign `Origin` → **403 `INVALID_ORIGIN`** |
| Rate limiting on auth endpoints | 25 rapid sign-ins → **1×401 then 24×429** |
| Security headers (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) | set by the app |
| Secrets | only in `.env` (gitignored); nothing hardcoded |
| Session verification | signed cookies; JWKS keys encrypted with `BETTER_AUTH_SECRET` |
| Secret rotation | refused at boot on mismatch, with instructions |

Two things are deliberately left to the deployment: **HSTS** and a **Content-Security-Policy**, because both
depend on the real hostnames and the proxy in front. Set them at nginx/Caddy:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

`/api/health` is unauthenticated by design (containers need it) and discloses the plugin list, database mode
and config source path, no secrets, no user data. Put it behind the proxy's access rules if that is still
too much.

## Architecture invariants

Enforced in code, not convention, each is a bug that is expensive to find later.

1. **Plugin order is builder-owned.** `tanstackStartCookies()` is always appended last.
2. **Canonical plugin order, not config order.** Zod normalises keys to schema order.
3. **Closed plugin whitelist.** A plugin exists in config only because it exists in `PLUGIN_KEYS`.
4. **Plugins are injected factories.** `packages/core` never imports `better-auth`.
5. **One migration owner per step, one lock.** Schema → Better Auth → ops tables → bootstrap admin.
6. **Process state lives on `globalThis`.** The bundler emits one chunk per route.
7. **Ops tables are always `ownauth.*`.**
8. **Errors are described, never printed raw.** `describeAuthError` maps codes to sentences.
9. **Multi-step auth is a state machine.** `nextFlowState` owns transitions; illegal events park.
10. **The secret is fingerprinted at boot.** JWKS keys are encrypted with `BETTER_AUTH_SECRET`; a changed
    secret means unreadable keys and 500s on every session check, so the service refuses to start and
    says why instead.

## Repository layout

```
apps/auth-service/     TanStack Start: auth API, /auth screens, /showcase, registry.json
packages/config/       Zod schema, defaults merge, env interpolation, error formatting
packages/core/         plugin assembly, cookie derivation, error descriptions, flow machine
apps/docs/             Fumadocs site: install, guides, components, API reference
examples/              Next.js, Express, schema-mode and JWKS proofs
scripts/               build, clean-room install, verified backup
docker/                Dockerfile, compose stack, .env.example
config/                the file users edit
docs/                  plans and the component contract
```

## Development

```bash
pnpm install
pnpm dev              # auth service on :3000
pnpm test             # 86 unit tests
pnpm typecheck
pnpm registry:build   # rebuild public/r/*.json
```

Config resolves from `CONFIG_PATH`, then `./config/auth.config.yaml`, then
`../../config/auth.config.yaml`, so `pnpm dev` and the container agree on one file at the repo root.

The shadcn primitives import `cn` from the `cn` package (shadcn's own clsx + tailwind-merge
replacement), not from a local `lib/utils.ts`. Do not add a second `cn` helper.

## Roadmap

| Milestone | Scope |
|---|---|
| M0 ✅ | Foundation, config, migrations, container |
| M1 ✅ | Auth block: registry components, errors, flow machine, mail |
| M2 ✅ | Account block: profile, security, sessions, 2FA, passkeys |
| M3 ✅ | Organizations: switcher, members, invitations, runtime roles |
| M4 ✅ | Admin console: users, sessions, audit, impersonation |
| M5 ✅ | OpenAPI, Express and Next.js examples, Python JWKS verifier |
| M6 ✅ | Organizations shipped as registry components |
| M7 ✅ | Console rebuilt: overview, filters, settings, security report |
| M8 ✅ | Docs site, registry mirror, per-component pages, generated API reference |
| 0.6 ✅ | Webhooks, email templates, metrics, audit export, verified backups |
| next | wait for an operator who is not me; fix what they hit |

## License

MIT. See [LICENSE](LICENSE).
