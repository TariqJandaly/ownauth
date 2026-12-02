/**
 * Session cookies must be shared between the auth service and the app that
 * trusts it — but only when that is actually possible.
 *
 * A cookie with `domain=.68.200` is rejected by every browser, silently: the
 * user is created, the Set-Cookie is dropped, and every later request is
 * anonymous. IP addresses and localhost therefore never get a domain at all.
 */
export interface CookieConfig {
  crossSubDomainCookies: { enabled: boolean; domain?: string };
  /** Non-fatal problems worth logging at boot. */
  warnings: string[];
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function isIpLiteral(host: string): boolean {
  return IPV4.test(host) || host.includes(":");
}

export function isLocalhost(host: string): boolean {
  return host === "localhost" || host.endsWith(".localhost");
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

  let baseHost: string;
  try {
    baseHost = new URL(baseUrl).hostname;
  } catch {
    return {
      crossSubDomainCookies: { enabled: false },
      warnings: [`BASE_URL is not a valid URL: ${baseUrl}`],
    };
  }

  // Host-only cookies are the only correct answer for an IP or localhost.
  if (isIpLiteral(baseHost) || isLocalhost(baseHost)) {
    return {
      crossSubDomainCookies: { enabled: false },
      warnings: [
        `BASE_URL host ${baseHost} cannot carry a shared cookie domain; using host-only cookies. ` +
          "Set BASE_URL to a real domain (e.g. https://auth.example.com) if the app must share the session.",
      ],
    };
  }

  const baseDomain = registrableDomain(baseHost);
  const sharers: string[] = [];
  const foreign: string[] = [];

  for (const origin of trustedOrigins) {
    let host: string;
    try {
      host = new URL(origin).hostname;
    } catch {
      warnings.push(`TRUSTED_ORIGINS contains an invalid URL: ${origin}`);
      continue;
    }
    if (host === baseHost) continue;
    if (registrableDomain(host) === baseDomain && !isIpLiteral(host) && !isLocalhost(host)) {
      sharers.push(origin);
    } else {
      foreign.push(origin);
    }
  }

  if (foreign.length) {
    warnings.push(
      `These trusted origins cannot share a session cookie with ${baseHost}: ${foreign.join(", ")}. ` +
        `Use a subdomain of ${baseDomain} for the app, or bearer tokens.`,
    );
  }

  return {
    crossSubDomainCookies: sharers.length
      ? { enabled: true, domain: `.${baseDomain}` }
      : { enabled: false },
    warnings,
  };
}
