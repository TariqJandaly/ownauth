export { ConfigError, explainZodError } from "./errors";
export {
	interpolate,
	type LoadedConfig,
	loadConfig,
	parseConfig,
} from "./load";
export {
	CONFIG_VERSION,
	ConfigSchema,
	type OwnAuthConfig,
	type Plugins,
	SUPPORTED_PLUGIN_KEYS,
	type SupportedPluginKey,
} from "./schema";
