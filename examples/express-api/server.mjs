import express from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * The point of this example: an API that trusts ownauth without installing it.
 * No Better Auth, no shared secret, no database — only the public keys at
 * /api/auth/jwks. Any runtime that can fetch a URL and verify a signature can
 * do the same, which is what makes ownauth a backend rather than a framework.
 */
const AUTH_URL = (process.env.OWNAUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
const PORT = Number(process.env.PORT ?? 3015);

const jwks = createRemoteJWKSet(new URL(`${AUTH_URL}/api/auth/jwks`));

const app = express();

app.get("/health", (_req, res) => {
	res.json({ ok: true, authUrl: AUTH_URL });
});

app.get("/me", async (req, res) => {
	const header = req.get("authorization") ?? "";
	const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
	if (!token) {
		return res.status(401).json({ error: "missing bearer token" });
	}

	try {
		// The key set is fetched once and cached; rotation is picked up on failure.
		const { payload, protectedHeader } = await jwtVerify(token, jwks, {
			issuer: AUTH_URL,
			audience: AUTH_URL,
		});

		return res.json({
			user: {
				id: payload.sub,
				email: payload.email ?? null,
				name: payload.name ?? null,
				role: payload.role ?? null,
				emailVerified: payload.emailVerified ?? false,
			},
			expiresAt: new Date(payload.exp * 1000).toISOString(),
			signature: { alg: protectedHeader.alg, kid: protectedHeader.kid },
		});
	} catch (error) {
		const code = error?.code ?? error?.name ?? "verification_failed";
		return res.status(401).json({ error: "invalid token", code });
	}
});

app.listen(PORT, () => {
	console.log(`example api listening on http://localhost:${PORT}`);
	console.log(`trusting ${AUTH_URL}/api/auth/jwks`);
});
