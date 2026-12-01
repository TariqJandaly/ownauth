export {
  ConfigSchema,
  CONFIG_VERSION,
  SUPPORTED_PLUGIN_KEYS,
  type OwnAuthConfig,
  type Plugins,
  type SupportedPluginKey,
} from "./schema";
export { ConfigError, explainZodError } from "./errors";
export { loadConfig, parseConfig, interpolate, type LoadedConfig } from "./load";
