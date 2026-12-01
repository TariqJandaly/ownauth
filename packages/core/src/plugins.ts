import type { OwnAuthConfig, Plugins } from "@ownauth/config";

/** Minimal shape of a Better Auth plugin until the real dependency is wired in M0.7. */
export interface AuthPlugin {
  id: string;
  options?: Record<string, unknown>;
}

type PluginBuilders = {
  [K in keyof Plugins]-?: (options: NonNullable<Plugins[K]>) => AuthPlugin;
};

/**
 * The whitelist. A plugin appears in config only because it appears here.
 * Options are passed through; ordering is never user-controlled.
 */
export const PLUGIN_BUILDERS: PluginBuilders = {
  organization: (options) => ({ id: "organization", options: { ...options } }),
  twoFactor: (options) => ({ id: "two-factor", options: { ...options } }),
  passkey: () => ({ id: "passkey" }),
  apiKey: () => ({ id: "api-key" }),
  jwt: (options) => ({ id: "jwt", options: { ...options } }),
};

export type EnabledPluginKey = keyof typeof PLUGIN_BUILDERS;

export function isEnabledPluginKey(key: string): key is EnabledPluginKey {
  return Object.prototype.hasOwnProperty.call(PLUGIN_BUILDERS, key);
}

export const PLUGIN_KEYS = Object.keys(PLUGIN_BUILDERS) as EnabledPluginKey[];

/**
 * Canonical build order. Not configurable, and not derived from YAML or Zod
 * (Zod normalises object keys to schema order, so "declared order" is a lie).
 * Deterministic order keeps the plugin array reproducible and diffable.
 */
export const PLUGIN_ORDER = [
  "organization",
  "jwt",
  "twoFactor",
  "passkey",
  "apiKey",
] as const satisfies readonly EnabledPluginKey[];

/** Not a Better Auth plugin: framework cookie glue that MUST come last. */
export const COOKIES_PLUGIN_ID = "tanstack-start-cookies";

export function tanstackStartCookies(): AuthPlugin {
  return { id: COOKIES_PLUGIN_ID };
}
