# ownauth, plan

Status: 0.6.2, public. This file is the plan as it stands, not a history of how the numbering got here.

## Where the product is

Self-hosted authentication you own: a container, a Postgres, a YAML config, and a registry of shadcn
components the customer installs into their own app. The operator's console is `/admin`; the end user
never visits this service.

| Milestone | Shipped | Notes |
|---|---|---|
| M0 | ✅ | Foundation: config schema, plugin builder, migrations under an advisory lock, container |
| M1 | ✅ | Auth block: registry components, error map, flow machine, console/Resend/SMTP mail |
| M2 | ✅ | Accounts: profile, security, sessions, 2FA, passkeys, linked providers |
| M3 | ✅ | Embeddable model: CORS, configurable client, preview gating |
| M4 | ✅ | Admin console: users, sessions, audit, impersonation |
| M5 | ✅ | OpenAPI, Express and Next.js examples, Python JWKS verifier, schema mode proof |
| M6 | ✅ | Organizations as registry components, runtime roles, invitations |
| M7 | ✅ | Console restructure, settings that edit the boot file, security report |
| M8 | ✅ | Docs site, registry mirror, per-component pages, generated API reference |
| 0.2 | ✅ | Webhooks: signed deliveries, retries, replay, delivery log |
| 0.3 | ✅ | Test coverage pass, 86 tests |
| 0.4 | ✅ | Branded HTML email, invitation mail that actually sends |
| 0.5 | ✅ | Metrics, audit CSV export, backups that restore and verify |
| 0.6 | ✅ | Console metrics page, email copy editor with preview, public 0.6.1 |

## What is deliberately not built

- **Billing.** No pricing model, and Stripe integration without one is theatre.
- **SSO / SAML.** Worth building when a customer with Okta asks, not before.
- **A demo whiteboard app** to exercise organizations. Deferred; the organization components are the
  proof for now.
- **Passkey-first onboarding.** Passkeys exist as an additional method; making them the primary flow is
  a product decision, not a gap.

## What 1.0 needs

1. **An operator who is not the author.** Someone installs it, hits the documentation, and either
   succeeds or files what broke. Everything below is guesswork until that happens.
2. **A restore drill on real data.** `scripts/backup.sh` proves the dump restores into a scratch
   database; nobody has yet restored a production instance under pressure.
3. **Rate-limit and abuse tuning** for a public deployment, not localhost.
4. **A second mail provider tested against a real inbox**, with SPF and DKIM documented end to end.

## Standing invitations

Issues are enabled. A reproducible bug report with the version from `/api/health` and the response body
is worth more than a feature request.

## Decisions worth remembering

These were expensive to learn; they are enforced in code so they do not have to be remembered.

1. Better Auth is the engine, not a dependency to wrap in another abstraction.
2. Plugin order is builder-owned, and the whitelist is closed.
3. Config is validated by the same parser at boot and at save.
4. The registry bundles its shared files, so an install is self-contained.
5. Never set a cookie `domain` for an IP or localhost.
6. Pin `search_path` on every connection; `dedicated` mode means `public`.
7. Admin mutations go through Better Auth's own endpoints and are audited, including failures.
8. Docs are generated from artifacts (registry mirror, OpenAPI), so a page cannot describe what does
   not exist.
9. An upgrade test needs a real schema change to prove anything; restart idempotency proves nothing.
10. Version is baked into the image at build; `/api/health` must say what is actually running.
