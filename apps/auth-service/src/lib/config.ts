import { loadConfig, parseConfig, type LoadedConfig } from "@ownauth/config";
import { state } from "./state";

/**
 * Config comes from a mounted YAML file, or inline via CONFIG_YAML (useful for
 * orchestrators that inject secrets without mounting files).
 */
export function getConfig(): LoadedConfig {
  const shared = state();
  const cached = shared.config as LoadedConfig | undefined;
  if (cached) return cached;

  const inline = process.env.CONFIG_YAML;
  let loaded: LoadedConfig;
  if (inline && inline.trim().length > 0) {
    loaded = parseConfig(inline, "CONFIG_YAML");
  } else {
    loaded = loadConfig(process.env.CONFIG_PATH ?? "./config/auth.config.yaml");
  }

  shared.config = loaded;
  return loaded;
}

export function trustedOrigins(): string[] {
  return (process.env.TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}
