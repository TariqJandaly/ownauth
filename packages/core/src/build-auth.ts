import type { OwnAuthConfig } from "@ownauth/config";
import {
  COOKIES_PLUGIN_ID,
  PLUGIN_KEYS,
  PLUGIN_ORDER,
  isEnabledPluginKey,
  tanstackStartCookies,
  type AuthPlugin,
  type PluginFactories,
} from "./plugins";

export class PluginConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PluginConfigError";
  }
}

export interface BuiltPlugins {
  plugins: AuthPlugin[];
  /** Enabled plugin keys in canonical order. */
  enabled: string[];
  /** Id of the plugin guaranteed to be last. */
  terminator: string;
}

/**
 * Assemble the plugin array from declarative config.
 *
 * INVARIANT: the TanStack Start cookie plugin is always the final element.
 * Users declare *which* plugins and *their options*; sequence is ours. If this
 * ever becomes user-controllable, sign-out silently stops clearing cookies and
 * the failure presents as a browser bug.
 */
export function buildPlugins(
  config: OwnAuthConfig,
  factories: PluginFactories,
  cookiesPlugin: () => AuthPlugin = tanstackStartCookies,
): BuiltPlugins {
  const declared = Object.keys(config.plugins ?? {});
  const options = (config.plugins ?? {}) as Record<string, unknown>;

  for (const key of declared) {
    if (!isEnabledPluginKey(key)) {
      throw new PluginConfigError(
        `Plugin "${key}" is not supported. Supported: ${PLUGIN_KEYS.join(", ")}`,
      );
    }
  }

  const ordered = PLUGIN_ORDER.filter((key) => declared.includes(key));

  const plugins = ordered.map((key) => {
    const factory = factories[key];
    if (typeof factory !== "function") {
      throw new PluginConfigError(
        `No factory registered for plugin "${key}". The service must supply every plugin it advertises.`,
      );
    }
    return factory(options[key]);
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

/** Structural assertion used by the service at boot, before the DB is touched. */
export function assertOrderingInvariant(built: BuiltPlugins): void {
  const last = built.plugins.at(-1);
  if (!last || last.id !== COOKIES_PLUGIN_ID) {
    throw new PluginConfigError(
      `Plugin ordering invariant violated: expected "${COOKIES_PLUGIN_ID}" last, got "${last?.id ?? "nothing"}"`,
    );
  }
}
