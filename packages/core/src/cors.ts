/**
 * Cross-origin support for the embeddable model: the customer's app runs on
 * their domain, the auth service on another, and the browser refuses to read
 * responses that do not name the exact origin — never "*" when credentials
 * (cookies) are involved.
 */
export interface CorsDecision {
  allowed: boolean;
  origin: string | null;
  headers: Record<string, string>;
}

const DEFAULT_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const DEFAULT_HEADERS = "content-type,authorization,x-requested-with,x-csrf-token";

export function isAllowedOrigin(origin: string | null, trustedOrigins: string[]): boolean {
  if (!origin) return false;
  return trustedOrigins.some((allowed) => allowed === origin);
}

/**
 * Vary is always set, allowed or not, so a shared cache cannot serve one
 * origin's CORS response to another.
 */
export function corsFor(
  origin: string | null,
  trustedOrigins: string[],
  options: { methods?: string; headers?: string; maxAgeSeconds?: number } = {},
): CorsDecision {
  const base = { vary: "Origin" };

  if (!isAllowedOrigin(origin, trustedOrigins)) {
    return { allowed: false, origin: null, headers: base };
  }

  return {
    allowed: true,
    origin,
    headers: {
      ...base,
      "access-control-allow-origin": origin as string,
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": options.methods ?? DEFAULT_METHODS,
      "access-control-allow-headers": options.headers ?? DEFAULT_HEADERS,
      "access-control-max-age": String(options.maxAgeSeconds ?? 600),
    },
  };
}
