import type { OwnAuthConfig } from "@ownauth/config";
import {
  COOKIES_PLUGIN_ID,
  PLUGIN_BUILDERS,
  PLUGIN_ORDER,
  isEnabledPluginKey,
  tanstackStartCookies,
  type AuthPlugin,
} from "./plugins";

export class PluginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PluginConfigError";
  }
}

export interface BuiltPlugins {
  plugins: AuthPlugin[];
  /** Enabled plugin keys in canonical order (see PLUGIN_ORDER). */
  enabled: string[];
  /** The plugin that must always be last. */
  terminator: string;
}

/**
 * Assemble the plugin array from declarative config.
 *
 * INVARIANT: the TanStack Start cookie plugin is always the final element.
 * Users declare *which* plugins and *their options*; sequence is ours.
 * If this ever becomes user-controllable, sign-out silently stops clearing
 * cookies and the failure looks like a browser bug.
 */
export function buildPlugins(
  config: OwnAuthConfig,
  cookiesPlugin: () => AuthPlugin = tanstackStartCookies,
): BuiltPlugins {
  const declared = Object.keys(config.plugins ?? {});

  for (const key of declared) {
    if (!isEnabledPluginKey(key)) {
      throw new PluginConfigError(
        `Plugin "${key}" is not supported. Supported: ${Object.keys(PLUGIN_BUILDERS).join(", ")}`,
      );
    }
  }

  const ordered = PLUGIN_ORDER.filter((key) => declared.includes(key));
  const plugins = ordered.map((key) => {
    const build = PLUGIN_BUILDERS[key as keyof typeof PLUGIN_BUILDERS] as (
      options: unknown,
    ) => AuthPlugin;
    return build((config.plugins as Record<string, unknown>)[key]);
  });

  const terminatorPlugin = cookiesPlugin();
  if (plugins.some((plugin) => plugin.id === terminatorPlugin.id)) {
    throw new PluginConfigError(
      "The cookie plugin is added by the builder and must not be declared in config",
    );
  }
  plugins.push(terminatorPlugin);

  return { plugins, enabled: [...ordered], terminator: terminatorPlugin.id };
}

/** Cheap structural assertion used by the service at boot. */
export function assertOrderingInvariant(built: BuiltPlugins): void {
  const last = built.plugins.at(-1);
  if (!last || last.id !== COOKIES_PLUGIN_ID) {
    throw new PluginConfigError(
      `Plugin ordering invariant violated: expected "${COOKIES_PLUGIN_ID}" last, got "${last?.id ?? "nothing"}"`,
    );
  }
}
