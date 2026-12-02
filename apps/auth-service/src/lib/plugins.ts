import { apiKey } from "@better-auth/api-key";
import { passkey } from "@better-auth/passkey";
import type { AuthPlugin, PluginFactories } from "@ownauth/core";
import {
	admin,
	jwt,
	openAPI,
	organization,
	twoFactor,
} from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

type Opt = Record<string, unknown> | undefined;

/**
 * The real bindings. Core validates config and owns ordering; this file is the
 * only place that knows where each plugin lives.
 *
 * Only options that are actually applied appear here. If an option cannot be
 * honoured it is absent from the schema rather than silently dropped.
 */
export const pluginFactories = {
	organization: (options: Opt) => {
		const teams = Boolean(options?.teams);
		return organization({ teams } as unknown as Parameters<
			typeof organization
		>[0]);
	},

	admin: (options: Opt) => {
		const adminRoles = (options?.adminRoles as string[] | undefined) ?? [
			"admin",
		];
		const defaultRole = (options?.defaultRole as string | undefined) ?? "user";
		const impersonationSessionDuration =
			options?.impersonationSessionDuration as number | undefined;
		return admin({
			adminRoles,
			defaultRole,
			...(impersonationSessionDuration ? { impersonationSessionDuration } : {}),
		} as Parameters<typeof admin>[0]);
	},

	twoFactor: (options: Opt) => {
		const issuer = (options?.issuer as string | undefined) ?? "ownauth";
		return twoFactor({ issuer } as Parameters<typeof twoFactor>[0]);
	},

	passkey: () => passkey(),

	apiKey: () => apiKey(),

	jwt: () => jwt(),

	openAPI: () => openAPI(),
} as unknown as PluginFactories;

export function cookiesPlugin(): AuthPlugin {
	return tanstackStartCookies() as unknown as AuthPlugin;
}
