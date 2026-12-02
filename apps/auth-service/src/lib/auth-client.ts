import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/plugins";

/**
 * Same-origin client: the service serves both the API and this UI, so the
 * browser resolves relative URLs. On the server there is no window, and no
 * component calls the client during SSR.
 */
export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
  plugins: [twoFactorClient()],
});

export type AuthClient = typeof authClient;
