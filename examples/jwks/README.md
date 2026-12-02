# Verifying an ownauth token in any language

The token from `GET /api/auth/token` is a **JWT signed with EdDSA (Ed25519)**.
Its public keys are at `/api/auth/jwks`. That is the whole integration surface:
no SDK, no shared secret, no database access.

| Runtime | File | Status |
|---|---|---|
| Python | `verify.py` | **verified** against a live instance |
| Go | `verify.go` | reference; the build host has no Go toolchain |
| Ruby | `verify.rb` | reference; the build host has no Ruby toolchain |

The Go file is deliberately honest about its gap: `pemFromOKP` is not
implemented, because the correct conversion (base64url-decode `x`, wrap in DER
PKIX per RFC 8037) is a dozen lines you should write with your own toolchain in
front of you rather than inherit half-tested. If you need it and would rather
not write it, use `github.com/MicahParks/keyfunc`, which resolves a JWKS URL and
handles OKP keys directly.

## Claims

| Claim | Meaning |
|---|---|
| `sub` | user id |
| `email`, `name`, `role`, `emailVerified` | snapshot at issue time |
| `iss`, `aud` | your ownauth `BASE_URL` — check both |
| `exp` | 15 minutes after issue |
| `iat` | issued at |

Because `email`/`role` are snapshots, a role change is not reflected in a token
that was already issued. Verify short-lived authorization from the session
(`/api/auth/get-session`) or accept up to `exp` staleness — a real trade-off, not
an oversight.
