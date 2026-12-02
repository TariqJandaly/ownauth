import { deriveCookieConfig } from "@ownauth/core";
import { trustedOrigins } from "@/lib/config";
import { type HealthReport, health } from "@/lib/health";

/**
 * The panel that exists because of a real failure: a mistyped origin shows up
 * in the customer's browser as a silent CORS rejection, and nothing on the
 * server side ever complains. Here the operator can see what was resolved.
 */
export interface TrustOrigin {
	origin: string;
	valid: boolean;
	https: boolean;
	sameSite: boolean;
	note: string;
}

export interface TrustReport {
	baseUrl: string | null;
	origins: TrustOrigin[];
	cookies: { enabled: boolean; domain: string | null; warnings: string[] };
	health: HealthReport;
	problems: string[];
}

function hostOf(value: string): string | null {
	try {
		return new URL(value).hostname;
	} catch {
		return null;
	}
}

function registrable(host: string): string {
	const labels = host.split(".").filter(Boolean);
	if (labels.length <= 2) return host;
	return labels.slice(-2).join(".");
}

export async function trustReport(): Promise<TrustReport> {
	const baseUrl = process.env.BASE_URL ?? null;
	const origins = trustedOrigins();
	const cookies = deriveCookieConfig(baseUrl ?? "", origins);
	const baseHost = baseUrl ? hostOf(baseUrl) : null;
	const problems: string[] = [];

	if (!baseUrl) problems.push("BASE_URL is not set");
	if (baseUrl && !baseUrl.startsWith("https://")) {
		problems.push(
			"BASE_URL is not https — session cookies are sent in clear text",
		);
	}
	if (origins.length === 0) {
		problems.push(
			"TRUSTED_ORIGINS is empty — no browser origin can call the API",
		);
	}

	const rows: TrustOrigin[] = origins.map((origin) => {
		const host = hostOf(origin);
		const valid = host !== null;
		const https = origin.startsWith("https://");
		const sameSite = Boolean(
			baseHost && host && registrable(host) === registrable(baseHost),
		);

		let note = "shares the session cookie";
		if (!valid) note = "not a valid URL";
		else if (!sameSite) {
			note =
				"different registrable domain — cross-origin calls work, but the session cookie will not follow";
		} else if (
			!https &&
			origin.startsWith("http://") &&
			!host?.startsWith("192.168.")
		) {
			note = "plain http — fine for local development only";
		}

		if (!valid) problems.push(`TRUSTED_ORIGINS entry is not a URL: ${origin}`);
		return { origin, valid, https, sameSite, note };
	});

	return {
		baseUrl,
		origins: rows,
		cookies: {
			enabled: cookies.crossSubDomainCookies.enabled,
			domain: cookies.crossSubDomainCookies.domain ?? null,
			warnings: cookies.warnings,
		},
		health: await health(),
		problems: [...problems, ...cookies.warnings],
	};
}
