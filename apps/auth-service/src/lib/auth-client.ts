import { passkeyClient } from "@better-auth/passkey/client";
import { twoFactorClient } from "better-auth/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Same-origin client: the service serves both the API and this UI, so the
 * browser resolves relative URLs. On the server there is no window, and no
 * component calls the client during SSR.
 */
export const authClient = createAuthClient({
	baseURL:
		typeof window !== "undefined"
			? window.location.origin
			: "http://localhost:3000",
	plugins: [twoFactorClient(), passkeyClient()],
});

export type AuthClient = typeof authClient;
