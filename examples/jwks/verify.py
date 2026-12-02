#!/usr/bin/env python3
"""Verify an ownauth JWT with nothing but PyJWT and the JWKS endpoint.

    pip install "pyjwt[crypto]"
    python verify.py "http://localhost:3100" "$TOKEN"

Exit code 0 and a JSON object on success; non-zero with a reason on failure.
"""
import json
import sys

import jwt
from jwt import PyJWKClient


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2

    auth_url = sys.argv[1].rstrip("/")
    token = sys.argv[2]

    # Fetched once and cached; PyJWKClient selects the key by `kid`.
    jwks = PyJWKClient(f"{auth_url}/api/auth/jwks")

    try:
        key = jwks.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key.key,
            algorithms=["EdDSA"],
            issuer=auth_url,
            audience=auth_url,
        )
    except jwt.PyJWTError as error:
        print(json.dumps({"ok": False, "error": type(error).__name__, "detail": str(error)}))
        return 1

    print(json.dumps({
        "ok": True,
        "user": {
            "id": claims.get("sub"),
            "email": claims.get("email"),
            "role": claims.get("role"),
        },
        "expiresAt": claims.get("exp"),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
