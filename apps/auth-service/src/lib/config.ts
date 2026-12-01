import { loadConfig, parseConfig, type LoadedConfig } from "@ownauth/config";

let cached: LoadedConfig | undefined;

/**
 * Config comes from a mounted YAML file, or inline via CONFIG_YAML (useful for
 * orchestrators that inject secrets without mounting files).
 */
export function getConfig(): LoadedConfig {
  if (cached) return cached;

  const inline = process.env.CONFIG_YAML;
  if (inline && inline.trim().length > 0) {
    cached = parseConfig(inline, "CONFIG_YAML");
    return cached;
  }

  const path = process.env.CONFIG_PATH ?? "./config/auth.config.yaml";
  cached = loadConfig(path);
  return cached;
}

export function trustedOrigins(): string[] {
  return (process.env.TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}
