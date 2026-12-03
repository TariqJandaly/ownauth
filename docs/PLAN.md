# ownauth — plan (renumbered, sequential)

Milestones now follow execution order. The old numbers were assigned during planning and then reordered
when the product model changed, which made "M4 before M3" look like a contradiction. It wasn't a
reordering of work — it was a broken numbering scheme. Fixed here.

## Mapping from the old document

| Old | New | Content |
|---|---|---|
| M0 | **M0** | Foundation, config, migrations, container |
| M1 | **M1** | Auth surface: 10 registry components, error map, flow machine, SMTP |
| M2 | **M2** | Accounts: profile, security, sessions, 2FA, passkeys |
| — | **M3** | Embeddable model: CORS, configurable client, preview gating (new milestone, was folded into "M5") |
| M4 | **M4** | Admin console |
| M5 | **M5** | Integration: examples, OpenAPI, schema mode |
| M3 | **M6** | Organizations |
| — | **M7** | Console restructure (new: the landing page and four-route admin were a demo, not a product) |
| M6 | **M8** | Release: docs site, live demo, v0.1 |

## Scope contract (unchanged)

**It is** a self-hosted auth backend + admin console. The customer's site hosts the end-user screens,
installed from the shadcn registry and pointed at the ownauth API. One container, one Postgres,
config-driven, zero telemetry.

**It is not** a hosted multi-tenant SaaS, a control plane holding customer database credentials, or a
billing product.

---

## M0 — Foundation ✅ `tag m0`

Monorepo, Zod config schema with a strict plugin whitelist, boot migrations under a Postgres advisory
lock, Better Auth mounted at `/api/auth/*`, `/api/health`, Docker image + compose stack, shadcn registry
with the `shadcn add` install loop proven.

## M1 — Auth surface ✅ `tag m1`

10 registry components (`auth-provider`, `auth-card`, `provider-buttons`, `otp-input`, `sign-in`,
`sign-up`, `forgot-password`, `reset-password`, `verify-email`, `two-factor-challenge`),
`describeAuthError` (40+ codes → sentences), `nextFlowState` state machine, SMTP provider, `/showcase`.

## M2 — Accounts ✅ `tag m2`

7 more components (`user-avatar`, `user-button`, `account-settings`, `change-password`,
`active-sessions`, `linked-accounts`, `security-settings`), device/relative-time helpers, secret
fingerprint boot guard, security headers, dark mode with a theme-aware accent.

## M3 — Embeddable model ✅ `tag m3`

CORS on `/api/auth/*` reflecting only trusted origins with credentials, `createOwnAuthClient(url)`
(supporting `__OWNAUTH_URL__` / `VITE_OWNAUTH_URL`), `ui.preview` gating the end-user screens
(default off; our instance runs with it on for the demo). Proven with a page on a second origin
signing up and reading its own session.

---

## M4 — Admin console ✅ `tag m4`

The only UI ownauth owns. Everything an operator needs so that managing users never means `psql`.

**Build**
1. `/admin` route guarded by role (Better Auth admin plugin), server-side, no signed-out flash
2. Users: search, filter, paginate; row → detail drawer with sessions, linked accounts, organizations, metadata
3. Actions: ban / unban, revoke one session, revoke all, delete user, impersonate
4. Organizations: list and member overview (read-only until M6)
5. Events: audit feed from `ownauth.audit_event`, every admin mutation written with actor + target
6. **Trust panel**: show resolved `BASE_URL` / `TRUSTED_ORIGINS` and flag mismatches — a mistyped origin currently fails silently in the customer's browser
7. Health surfaced in the console: version, DB latency, plugins, config source

**Done when**
- A banned user's next request returns 401 and the ban is in the audit trail
- Impersonation opens a session as the target user and is logged
- Every admin mutation produces an audit row with actor, target, timestamp
- `/admin` is unreachable (404 or redirect) for a non-admin session
- The trust panel correctly reports a deliberately broken `TRUSTED_ORIGINS`

**Delivered:** `/admin` with users, detail panel (sessions, linked accounts, organizations),
ban/unban with reason and expiry, revoke sessions, role change, delete, impersonation, the audit
trail, and the trust panel. Self-modification refused. Every `/api/admin/*` call re-checks the role.

---

## M5 — Integration ✅ `tag m5`

Proof that a real app can use this, with copyable code.

**Build**
1. `examples/next-app` — components embedded, `__OWNAUTH_URL__` set, sign-up → session → guarded page
2. `examples/express-api` — verifies a JWT via JWKS with **zero** Better Auth packages installed
3. `open-api` plugin wired, spec published at a stable path
4. `database.mode: schema` proven with a real join between `auth."user"` and an app table
5. Docs snippets for Go, Python and Rails JWKS verification

**Done when**
- The Next example signs up and reads a server-side session against a live ownauth
- The Express example authenticates using only `jose`
- The join query returns user + app rows in one statement
- Following the README alone, the examples run on a clean machine

**Delivered:** OpenAPI document at `/api/openapi.json` (89 paths, generated from the live plugin
set) · `examples/next-app` with a registry-installed sign-in and a server-verified `/protected` ·
`examples/express-api` verifying EdDSA tokens with `jose` alone · `examples/schema-mode` proving
`database.mode: schema` with a cross-schema join · Python verifier run against the live instance, Go and
Ruby references.

**Found:** the built registry had not been regenerated since the client gained `__OWNAUTH_URL__`
resolution, so every consumer got a same-origin client and posted to its own host. The registry build
now runs `npx shadcn@latest build` (the script called a binary that was never installed), and the
example installs a working component again.

---

## M6 — Organizations ✅ `tag m6`

Multi-tenancy for customers who sell to teams. Not required for a single-user site.

**Build**
1. Seven components: `organization-switcher`, `organization-list`, `create-organization`,
   `organization-general`, `organization-members`, `organization-invitations`, `organization-roles`
2. Config: `defaultRoles` returns to the schema (removed in M1 because it was accepted and ignored),
   `allowUserToCreateOrganization`, membership limits
3. Role editor — permission matrix, backed by the plugin's `dynamicAccessControl` + role CRUD
   endpoints; verify those on day one before committing to a runtime editor
4. Invitation flow: send, resend, revoke, accept — the accept page lives in the customer's app,
   so this milestone requires a real email provider (today: `console`)
5. Slug handling: auto-derived on create, collision check, `/org/:slug` in the customer's app
6. `<Can permission>` + `requirePermission()` guard, with one example guarded page
7. Admin: deeper org management in the console

**Not in scope:** verified domains / DNS TXT, auto-join by domain, SCIM, per-org SSO.

**Done when**
- Invite → accept → promote → the guarded page flips, revalidating server-side
- A user in two orgs switches contexts and sees org-scoped data only
- Removing a member ends their access to org-scoped resources on the next request

**Delivered:** permission vocabulary in config, derived owner/admin/member grants, runtime roles with
a permission matrix, eight components (`can`, `organization-switcher`, `organization-list`,
`create-organization`, `organization-members`, `organization-invitations`, `organization-general`,
`organization-roles`), `/org` and `/org/$slug` preview pages, and server-side enforcement verified.

**Found:** `dynamicAccessControl` is inert without a pre-defined `ac` instance (`MISSING_AC_INSTANCE`,
501) — a custom `ac` replaces the plugin's defaults rather than extending them, and those defaults omit
`read`, which makes role management impossible for everyone until `member:read` is added back.

---

## M7 — Console ✅ `tag m7`

The product surface, rebuilt as a management system rather than a gallery of components.

**Delivered:** the console is the root (`/` redirects an admin session to `/admin`, everyone else to
sign-in) · a persistent shell with grouped navigation (Manage / Observe / Configure) · a dashboard with a
14-day signup series, live health and failed actions · users with server-side filters, sorting and bulk
ban · organizations with member, role and invitation drill-in · every session on the instance · a
configuration view that states what this deployment is actually doing, including the three ways it is
not production-ready · API keys, which the apiKey plugin had been issuing invisibly all along.

**Found:** the runtime-role table is `"organizationRole"`, not `organization_role` — the console returned
500 until the identifier was quoted correctly. Expiry columns used a past-tense formatter and read
"just now" for future timestamps.

---

## M8 — Release (in progress)

**Delivered so far:** a clean-room acceptance script (`scripts/cleanroom.sh`, 16 checks) that found and fixed
seven install defects — no administrator on a fresh install, a hardcoded database password, self-calls
through `BASE_URL`, a registry missing from the image, hardcoded container names, the schema-mode demo
starting by default, and a committed config backup. Also: a first-run `/setup` screen, the Fumadocs
docs site in `apps/docs` (ported from Starlight for the design), and its deployment to Coolify at
ownauth.tariqjandaly.com, which
also mirrors the registry so the documented install command works verbatim.

**Build**
1. Docs site: install, config reference, embedding guide, security model, upgrade path
2. Live demo on a real domain with TLS: `auth.demo.*` + `app.demo.*` proving cross-subdomain cookies
3. README with a 60-second walkthrough, GH Actions building the image to ghcr
4. CI gate: tests, typecheck, biome, `docker build`
5. `v0.1.0` tag and announcement drafts

**Done when**
- A stranger installs in under five minutes from the README
- CI is green on a clean clone
- The demo shows a customer app on one subdomain authenticated against ownauth on another

---

## Timeline

22.5 working days remaining. This covers the milestone list only — the product sketched at the end of
this document is not in it.

| | 4 days/week | 5 days/week |
|---|---|---|
| M4 admin console | Dec 3 → Dec 10 | Dec 3 → Dec 9 |
| M5 integration | Dec 11 → Dec 17 | Dec 10 → Dec 15 |
| M6 organizations | Dec 18 → Jan 4 | Dec 16 → Dec 28 |
| M7 release | Jan 5 → Jan 12 | Dec 29 → Jan 4 |
| **v0.1** | **Jan 12** | **Jan 4** |

Both assume no break. A holiday week at the end of December pushes v0.1 to roughly Jan 19 (4d/wk) —
worth planning for rather than discovering.

## Invariants (unchanged, enforced in code)

1. `tanstackStartCookies()` is always the last plugin; ordering is builder-owned
2. Canonical `PLUGIN_ORDER`; config declares which plugins and their options, never sequence
3. Closed plugin whitelist; unknown key fails boot listing the supported set
4. `packages/core` never imports `better-auth` — factories are injected
5. One migration owner per step under one advisory lock
6. Process state on `globalThis`
7. Ops tables always `ownauth.*`
8. Errors are described, never printed raw
9. Multi-step auth is a state machine
10. The secret is fingerprinted at boot; a changed secret refuses to start
11. CORS reflects exact origins only, never `*` with credentials
12. Only config options this build applies are accepted

---

## After v0.1 — a product built on ownauth (parked, not scheduled)

**Not part of the milestones above and not counted in the timeline.** Recorded so the idea is not lost and so
nothing starts before v0.1 ships.

### What

A free, self-hosted collaborative whiteboard — Miro-shaped: infinite canvas, realtime presence, workspaces,
share links. Free means no Liveblocks, PartyKit or per-seat service.

### Why it belongs in this plan at all

It is the only honest test of the parts of ownauth that a preview page cannot exercise:

| ownauth capability | How the product exercises it |
|---|---|
| organizations | a workspace *is* an organization; boards belong to orgs, not users |
| roles | owner / admin / member / viewer enforced on the WebSocket handshake, not just in the UI |
| invitations | signup is an invite → accept flow, not a separate form |
| sessions across transports | the socket authenticates the same cookie the HTTP API issues |
| impersonation | "I can't see my board" is diagnosable from `/admin` |

Anything the product needs that ownauth cannot do is a defect in ownauth, not a feature request for the app.
That is the point: it turns M6 from a build into a validation.

### Sketch (decisions deliberately not made)

- Canvas: Excalidraw (MIT) embedded, rather than a hand-built renderer
- Realtime: Yjs + self-hosted `y-websocket` in the same Node process
- App: TanStack Start, Postgres for boards and periodic snapshots
- Auth: ownauth for identity, organizations, roles, invites

### First-cut non-goals

AI, video, third-party integrations, mobile apps, version history beyond snapshots, templates gallery.

### Trigger to start

v0.1 released, **or** a real user asks for teams. Whichever comes first. Not before.
