# Changelog

## 0.6.0

The console catches up with the docs it ships.

- New `/admin/metrics` page under Observe: users, sessions, organizations, pending invitations, webhook
  endpoints and 24h deliveries, audit volume and database latency, plus the scrape snippet. It reads the
  same snapshot as `/api/metrics`, so the console and a Prometheus scraper cannot disagree.
- Settings gains an **Email copy** card: subject, heading and intro for the verification, reset and
  invitation messages, with the placeholder list inline and a Preview link per message.
  Empty fields are not written to the file, so clearing a field restores the default copy.
- The settings read/write layer carries `email.templates` through the same YAML round-trip as everything
  else, validated by the boot parser before the file is replaced.
- `reference/console.mdx` rewritten against the real navigation: Metrics, Webhooks and the audit CSV
  export were missing from the page table, and the email section is now documented.
- Verified end to end: saving `heading: One click, {name}` and `intro: Use the button within {expires}.`
  writes the YAML, survives a restart, and renders in the preview as "One click, ownauth" and
  "Use the button within 60 minutes."; clearing the fields removes the block.

## 0.5.0

Operating an instance: the numbers, the export, and a backup that proves itself.

- `GET /api/metrics` returns counts for users, sessions, organizations, API keys, webhook deliveries and
  audit volume. No personal data. Closed unless the caller presents `METRICS_TOKEN` or an administrator
  session; `?format=prometheus` returns text exposition for a scrape config.
- `GET /api/admin/events/export` returns the audit log as CSV, with filters and a ceiling of 10,000 rows.
  The export itself is audited. The console has an Export CSV button on the events page.
- `scripts/backup.sh` dumps the database, restores the dump into a scratch database, and compares row
  counts before calling it a backup. Wrong counts mean exit 1, which is what a cron alert needs.
- Email copy is now overridable per message: `email.templates.{verify,reset,invitation}` with
  `subject`, `heading`, `intro`. Placeholders `{name}` `{url}` `{org}` `{inviter}` `{role}` `{expires}`;
  unknown ones stay visible so a typo shows up in the preview rather than vanishing.
- `GET /api/admin/email-preview?kind=verify|reset|invitation` renders what the recipient will get.
- Fix: the backup script counted rows in `public` while the instance wrote them elsewhere, and reported a
  passing restore because both sides of the comparison were wrong together. It now derives the effective
  schema from `database.mode`, and the loader warns when `dedicated` mode overrides `database.schema`.
- 7 new tests (86 total): copy overrides and placeholder filling.

## 0.4.0

Transactional email, and invitations that actually reach the person invited.

- Verification, reset and invitation messages are now branded HTML with a plain-text alternative, built
  from `branding.name` and `branding.accent`. Every value from a user or an operator is escaped, and an
  accent that is not a colour falls back to a neutral instead of being injected into the markup.
- `sendInvitationEmail` is wired into the organization plugin. Before this release an invitation was
  created and nobody was told.
- New config field `email.invitationUrl` with a `<built-in function id>` placeholder, because the recipient belongs in your
  app, not in this instance.
- `sendMail` gained an HTML body: Resend and SMTP send both parts, the console provider prints the text.
- 9 new tests covering the templates: known links, escaping of names and organizations, accent fallback,
  missing inviter, expiry text.

## 0.3.1

Test coverage for the webhook primitives, which 0.3.0 shipped without.

- `signPayload`, `signatureHeader`, `verifySignature`, `RETRY_SCHEDULE` and `nextDelivery` moved to
  `packages/core`, where the test runner lives.
- 15 tests: a fixed signature vector computed outside this codebase, tampered body, wrong secret,
  timestamp freshness, malformed headers, the full retry schedule, and the give-up case.
- The service now imports those primitives instead of its own copies, so the tested code is the code
  that sends.

## 0.3.0

Webhooks. The service can now tell your application that something happened.

- 12 events across accounts, sessions and organizations, delivered as signed POSTs with HMAC-SHA256.
- Endpoints are managed from the console at `/admin/webhooks`: create, enable, disable, delete, send a
  test event, and replay a failed delivery.
- Retries with backoff over six attempts (1m, 5m, 30m, 2h, 6h), then the delivery is marked failed and
  stays in the log.
- Every endpoint change is written to the audit log.
- New ops migration `0003_webhooks` adds `ownauth.webhook_endpoint` and `ownauth.webhook_delivery`.
- Docs: a reference page with the event table, the payload, signature verification for Node and the retry
  schedule.

## 0.2.0

Breaking, but only for two items nobody should have been using as auth components.

- **Removed `theme-toggle` and `loading-button` from the registry.** Neither renders authentication
  state. `theme-toggle` is generic shadcn surface; `loading-button` was the M0 proof that the
  publish-install loop worked. If you installed either, the file still works: keep it, or copy it from
  `/admin` (theme toggle) and the repository (loading button). The registry now has 25 items.
- The console keeps its own theme toggle; it is no longer something you install.
- Docs match: one page per component, a live preview and a code tab on every page, and an API route
  index generated from the published OpenAPI document.

## 0.1.1

Proves the upgrade path, and makes the release installable without a toolchain.

- Ops migrations now have a ledger: `ownauth._migrations` records each one, so a restart is a no-op and
  a release is a forward step. The first entry adds an index on `ownauth.audit_event (created_at)`.
- `scripts/upgrade-test.sh` installs 0.1.0, writes accounts, a session and an organization into it, then
  runs 0.1.1 against the same database and asserts nothing was lost.
- The image is published to `ghcr.io/tariqjandaly/ownauth` with `0.1.1`, `0.1` and `0` tags.
- `docker/compose.image.yml` runs the published image instead of building.

## 0.1.0

First release. A Better Auth backend, an operator console, and a component registry you install into
your own application. Everything runs against your own Postgres.

### Service

- Better Auth 1.7 with email and password, email verification, password reset, two factor, passkeys and
  API keys, each enabled per plugin in `config/auth.config.yaml`.
- Organizations with a configurable access control vocabulary, runtime roles and per-permission checks.
- JWT issuance with a JWKS endpoint, so other runtimes verify tokens without calling back.
- Migration runner with an advisory lock, a separate ops schema for audit rows, and a one time
  administrator bootstrap.
- Mail through `console`, `resend` or `smtp`. The console provider is refused when verification is
  required, because it sends nothing.
- Configuration is validated before boot. Impossible combinations fail with the reason, not a stack
  trace.
- Secret fingerprint guard: JWKS material is encrypted with `BETTER_AUTH_SECRET` and the process
  refuses to start if the secret changed under an existing database.
- Dedicated database or `database.mode: schema`, with `search_path` pinned per connection so both modes
  read the tables they created.

### Console

- Overview with user, session and organization counts, a signup series and database latency.
- Users with filters, sorting, bulk ban, impersonation and session revocation.
- Sessions, organizations, events and an audit trail that records failures as well as successes.
- Configuration editing against the same YAML the service boots from, validated, backed up, applied on
  restart.
- Every admin action goes through Better Auth's own endpoints, so the engine's invariants hold.

### Registry

- 28 items installable with `npx shadcn@latest add https://ownauth.tariqjandaly.com/r/<name>.json`.
- Sign in, sign up, verify, reset, two factor, profile, security, sessions, connections, organizations,
  members, invitations, roles and a permission helper.
- Each item is self contained. Shared files are bundled, so there is no unpublished package to resolve.

### Docs

- 13 pages at `https://ownauth.tariqjandaly.com/docs`, with search and a registry mirror beside them.
- Install, first run, embedding, organizations, token verification, configuration reference, console,
  upgrade, security model, troubleshooting.

### Known gaps

- Billing and webhooks are not implemented.
- The HTTP reference is a summary. Per endpoint pages are not written yet.
- The AWS, Go and Ruby verifier examples are untested references. Python and Node are exercised.
