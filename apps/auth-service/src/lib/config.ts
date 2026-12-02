import { existsSync } from "node:fs";
import { ConfigError, loadConfig, parseConfig, type LoadedConfig } from "@ownauth/config";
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
    // CONFIG_PATH wins. Otherwise look next to the app, then at the repo root,
    // so `pnpm dev` and the container resolve the same file.
    const candidates = process.env.CONFIG_PATH
      ? [process.env.CONFIG_PATH]
      : ["./config/auth.config.yaml", "../../config/auth.config.yaml"];
    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) {
      throw new ConfigError("Configuration file not found", [
        `looked in: ${candidates.join(", ")}`,
        "set CONFIG_PATH to the file you want to use",
      ]);
    }
    loaded = loadConfig(found);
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
