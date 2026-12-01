/**
 * Session cookies must be shared between the auth service and the app that
 * trusts it. That only works when both live under the same registrable domain.
 */
export interface CookieConfig {
  crossSubDomainCookies: { enabled: boolean; domain?: string };
  /** Non-fatal problems worth logging at boot. */
  warnings: string[];
}

/** Naive registrable-domain extraction: last two labels. Enough for *.example.com. */
export function registrableDomain(host: string): string {
  const clean = host.split(":")[0] ?? host;
  const labels = clean.split(".").filter(Boolean);
  if (labels.length <= 2) return clean;
  return labels.slice(-2).join(".");
}

export function deriveCookieConfig(baseUrl: string, trustedOrigins: string[]): CookieConfig {
  const warnings: string[] = [];
  if (!baseUrl) {
    return {
      crossSubDomainCookies: { enabled: false },
      warnings: ["BASE_URL is not set; cookies will be host-only and cross-subdomain sign-in will not work"],
    };
  }

  const baseHost = new URL(baseUrl).hostname;
  const baseDomain = registrableDomain(baseHost);

  const foreign: string[] = [];
  for (const origin of trustedOrigins) {
    let host: string;
    try {
      host = new URL(origin).hostname;
    } catch {
      warnings.push(`TRUSTED_ORIGINS contains an invalid URL: ${origin}`);
      continue;
    }
    if (registrableDomain(host) !== baseDomain) foreign.push(origin);
  }

  if (foreign.length) {
    warnings.push(
      `These trusted origins are on a different registrable domain and cannot share a session cookie: ${foreign.join(", ")}. Use a subdomain of ${baseDomain} for the app, or bearer tokens.`,
    );
  }

  // Only widen the cookie when something actually needs to share it.
  const needsSharing = trustedOrigins.some((origin) => {
    try {
      return new URL(origin).hostname !== baseHost;
    } catch {
      return false;
    }
  });

  return {
    crossSubDomainCookies: needsSharing
      ? { enabled: true, domain: baseDomain.startsWith("localhost") ? undefined : `.${baseDomain}` }
      : { enabled: false },
    warnings,
  };
}
