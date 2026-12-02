import { createFileRoute } from "@tanstack/react-router";
import { corsFor } from "@ownauth/core";
import { getAuth } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";
import { trustedOrigins } from "@/lib/config";

/**
 * CORS lives here, on the only cross-origin surface, rather than in a global
 * middleware: the admin UI and health endpoint are same-origin, the auth API is
 * what a customer's site calls. Better Auth itself emits no CORS headers, so
 * without this an embedded component cannot read a single response.
 */
function withCors(request: Request, response: Response): Response {
  const decision = corsFor(request.headers.get("origin"), trustedOrigins());
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(decision.headers)) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

async function handle(request: Request): Promise<Response> {
  await ensureReady();
  return withCors(request, await getAuth().handler(request));
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) => handle(request),
      POST: ({ request }: { request: Request }) => handle(request),
      // Preflight: answer before touching the database so a slow DB cannot make
      // the browser treat the endpoint as unavailable.
      OPTIONS: async ({ request }: { request: Request }) => {
        const decision = corsFor(request.headers.get("origin"), trustedOrigins());
        return new Response(null, { status: decision.allowed ? 204 : 403, headers: decision.headers });
      },
    },
  },
});
