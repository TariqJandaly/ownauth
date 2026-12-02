# Express API that trusts ownauth

An API with **no ownauth dependency**. It verifies the bearer token against
`<OWN auth>/api/auth/jwks` using `jose`, and nothing else.

```bash
npm install
OWNAUTH_URL=http://localhost:3100 npm start
```

Get a token from ownauth and call the API:

```bash
# 1. sign in, keeping the session cookie
curl -c /tmp/oa.txt -X POST $OWNAUTH/api/auth/sign-in/email \
  -H 'content-type: application/json' \
  -d '{"email":"demo.one@example.com","password":"demo-password-123"}'

# 2. exchange the session for a short-lived JWT (15 minutes)
TOKEN=$(curl -s -b /tmp/oa.txt $OWNAUTH/api/auth/token | jq -r .token)

# 3. call your own API
curl -H "authorization: Bearer $TOKEN" http://localhost:3015/me
```

```json
{
  "user": {
    "id": "KFk6FodshVyMEFVDTBOZwmmUMgcKdbTi",
    "email": "demo.one@example.com",
    "name": "Demo One",
    "role": "user",
    "emailVerified": false
  },
  "expiresAt": "2026-12-02T15:25:47.000Z",
  "signature": { "alg": "EdDSA", "kid": "kHW8QioB0FI2GZxtK20QEZTG1zKnlXlG" }
}
```

What the verification checks, and why each matters:

| Check | Failure it prevents |
|---|---|
| signature against JWKS | forged tokens |
| `iss` equals your ownauth URL | a token minted by a different ownauth instance |
| `aud` equals your ownauth URL | replaying a token issued for another audience |
| `exp` (jose enforces it) | a token that should have stopped working |

A tampered token returns `401 {"error":"invalid token"}`; so does one signed by
another instance, because the key is not in your key set.

**Same job in other runtimes:** `examples/jwks/` has the equivalent in Go,
Python and Ruby.
