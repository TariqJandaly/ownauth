# Next.js app with ownauth

An ordinary Next.js app. It owns its pages, its styling and its data; the only
thing it does not own is the account system, which runs as a separate ownauth
instance.

```bash
cp .env.example .env.local     # point both URLs at your ownauth
npm install

# pull the components from your ownauth registry
OWNAUTH_URL=http://192.168.68.200:3100 node scripts/install-components.mjs sign-in

npm run dev                    # http://localhost:3020
```

With the shadcn CLI, the same step is:

```bash
npx shadcn@latest add http://192.168.68.200:3100/r/sign-in.json
```

## What to look at

| Path | Server or client | What it proves |
|---|---|---|
| `/` | client | the sign-in form came from ownauth's registry and posts to the ownauth instance named in `NEXT_PUBLIC_OWNAUTH_URL` |
| `/protected` | **server** | the session is verified by calling ownauth's `get-session` with the browser's cookies; no shared secret, no local session table |

The cookie is set by ownauth on its own origin. For the browser to send it back,
ownauth must be on the same registrable domain as this app (`app.example.com` ↔
`auth.example.com`), and this app's origin must be in ownauth's
`TRUSTED_ORIGINS`. On a LAN IP that means both must be the same host, which is
why the example works on `:3020` against `:3100`.

## Signing out and session changes

Nothing here caches the session. `/protected` asks ownauth on every request, so
a ban, a revoked session, or a deleted account takes effect on the next page
load — which is the argument for verifying server-side rather than trusting a
client-side context.
