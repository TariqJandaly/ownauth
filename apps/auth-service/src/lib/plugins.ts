import { apiKey } from "@better-auth/api-key";
import { passkey } from "@better-auth/passkey";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { jwt, organization, twoFactor } from "better-auth/plugins";
import type { AuthPlugin, PluginFactories } from "@ownauth/core";

/**
 * The real bindings. Core validates config and owns ordering; this file is the
 * only place that knows where each plugin lives.
 *
 * NOTE: option shapes below were NOT verified against the installed plugin
 * types in M0. Anything that is accepted by config but not yet applied is
 * logged, never silently dropped. Each plugin's options are verified in the
 * milestone that builds its UI (organization -> M3, twoFactor/passkey -> M2,
 * jwt -> M5).
 */
type Opt = Record<string, unknown> | undefined;

function warnUnapplied(plugin: string, options: Opt, applied: string[]): void {
  if (!options) return;
  const ignored = Object.keys(options).filter((key) => !applied.includes(key));
  if (ignored.length) {
    console.warn(
      `[ownauth] plugin "${plugin}": options not applied in this build: ${ignored.join(", ")}`,
    );
  }
}

export const pluginFactories = {
  organization: (options: Opt) => {
    const o = (options ?? {}) as { teams?: boolean; defaultRoles?: string[] };
    warnUnapplied("organization", o, ["teams"]);
    return organization({ teams: o.teams ?? false } as unknown as Parameters<
      typeof organization
    >[0]);
  },

  twoFactor: (options: Opt) => {
    const o = (options ?? {}) as { issuer?: string };
    return twoFactor({ issuer: o.issuer ?? "ownauth" } as Parameters<typeof twoFactor>[0]);
  },

  passkey: () => passkey(),

  apiKey: () => apiKey(),

  jwt: (options: Opt) => {
    const o = (options ?? {}) as { audience?: string };
    warnUnapplied("jwt", o, []);
    return jwt();
  },
} as unknown as PluginFactories;

export function cookiesPlugin(): AuthPlugin {
  return tanstackStartCookies() as unknown as AuthPlugin;
}
