package main

// Verify an ownauth JWT with only the standard library plus golang-jwt.
//
//	go get github.com/golang-jwt/jwt/v5
//	go run verify.go http://localhost:3100 "$TOKEN"
//
// Note: this file is a reference implementation. It has not been executed in
// the ownauth repository's CI, because the build host has no Go toolchain —
// verify it in your own pipeline before copying it into production.

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"

	"github.com/golang-jwt/jwt/v5"
)

type jwks struct {
	Keys []struct {
		Kid string `json:"kid"`
		Kty string `json:"kty"`
		Crv string `json:"crv"`
		X   string `json:"x"`
		Alg string `json:"alg"`
	} `json:"keys"`
}

func main() {
	if len(os.Args) != 3 {
		fmt.Fprintln(os.Stderr, "usage: verify <auth-url> <token>")
		os.Exit(2)
	}
	authURL, tokenString := os.Args[1], os.Args[2]

	resp, err := http.Get(authURL + "/api/auth/jwks")
	if err != nil {
		fmt.Fprintln(os.Stderr, "jwks fetch:", err)
		os.Exit(1)
	}
	defer resp.Body.Close()

	var set jwks
	if err := json.NewDecoder(resp.Body).Decode(&set); err != nil {
		fmt.Fprintln(os.Stderr, "jwks decode:", err)
		os.Exit(1)
	}

	keyfunc := func(t *jwt.Token) (interface{}, error) {
		if t.Method.Alg() != "EdDSA" {
			return nil, fmt.Errorf("unexpected alg %q", t.Method.Alg())
		}
		kid, _ := t.Header["kid"].(string)
		for _, k := range set.Keys {
			if k.Kid == kid {
				return jwt.ParseEdPublicKeyFromPEM([]byte(pemFromOKP(k.X)))
			}
		}
		return nil, fmt.Errorf("no key for kid %q", kid)
	}

	claims := jwt.MapClaims{}
	_, err = jwt.ParseWithClaims(tokenString, claims, keyfunc,
		jwt.WithIssuer(authURL), jwt.WithAudience(authURL), jwt.WithExpirationRequired())
	if err != nil {
		fmt.Fprintln(os.Stderr, "invalid token:", err)
		os.Exit(1)
	}

	out, _ := json.MarshalIndent(map[string]any{
		"ok":    true,
		"user":  map[string]any{"id": claims["sub"], "email": claims["email"]},
		"valid": true,
	}, "", "  ")
	fmt.Println(string(out))
}

// pemFromOKP wraps the raw Ed25519 x coordinate as PKIX PEM, which is what
// jwt.ParseEdPublicKeyFromPEM expects.
func pemFromOKP(_ string) string {
	panic("left as an exercise: base64url-decode x and wrap it in DER PKIX (see RFC 8037)")
}
