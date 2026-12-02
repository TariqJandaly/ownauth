import type { Plugins } from "@ownauth/config";

/** Minimal structural shape of a Better Auth plugin. */
export interface AuthPlugin {
	id: string;
	options?: Record<string, unknown>;
}

/**
 * The whitelist. A plugin exists in config only because it exists here.
 * Adding a key is a permanent support commitment.
 */
export const PLUGIN_KEYS = [
	"organization",
	"admin",
	"twoFactor",
	"passkey",
	"apiKey",
	"jwt",
	"openAPI",
] as const;

export type EnabledPluginKey = (typeof PLUGIN_KEYS)[number];

/**
 * Canonical build order. Not configurable, and not derived from YAML or Zod
 * (Zod normalises object keys to schema order, so "declared order" is a lie).
 */
export const PLUGIN_ORDER = [
	"organization",
	"admin",
	"jwt",
	"twoFactor",
	"passkey",
	"apiKey",
	"openAPI",
] as const satisfies readonly EnabledPluginKey[];

/** Real Better Auth plugin ids, asserted in tests and at boot. */
export const BETTER_AUTH_PLUGIN_IDS: Record<EnabledPluginKey, string> = {
	organization: "organization",
	openAPI: "open-api",
	admin: "admin",
	twoFactor: "two-factor",
	passkey: "passkey",
	apiKey: "api-key",
	jwt: "jwt",
};

export type PluginFactory = (options: unknown) => AuthPlugin;

/**
 * Factories are injected, not imported: core stays free of better-auth so the
 * assembly rules can be tested without a framework or a database. The service
 * supplies the real ones from better-auth/plugins and the standalone packages.
 */
export type PluginFactories = Record<EnabledPluginKey, PluginFactory>;

export function isEnabledPluginKey(key: string): key is EnabledPluginKey {
	return (PLUGIN_KEYS as readonly string[]).includes(key);
}

/** Not a Better Auth plugin: framework cookie glue that MUST come last. */
export const COOKIES_PLUGIN_ID = "tanstack-start-cookies";

export function tanstackStartCookies(): AuthPlugin {
	return { id: COOKIES_PLUGIN_ID };
}

export type PluginsConfig = Plugins;
