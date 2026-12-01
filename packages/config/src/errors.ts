import { z } from "zod";
import { SUPPORTED_PLUGIN_KEYS } from "./schema";

export class ConfigError extends Error {
  readonly issues: string[];
  constructor(summary: string, issues: string[] = []) {
    super([summary, ...issues.map((i) => `  - ${i}`)].join("\n"));
    this.name = "ConfigError";
    this.issues = issues;
  }
}

/** Turn a ZodError into lines a human can act on. */
export function explainZodError(error: z.ZodError, source: string): ConfigError {
  const issues = error.issues.map((issue) => {
    const path = issue.path.length ? issue.path.join(".") : "(root)";
    // Unknown plugin key: name the valid alternatives instead of "Unrecognized key".
    if (
      issue.code === "unrecognized_keys" &&
      issue.path[0] === "plugins"
    ) {
      const bad = (issue as z.ZodIssue & { keys?: string[] }).keys ?? [];
      return `plugins: unknown key${bad.length > 1 ? "s" : ""} ${bad
        .map((k) => `"${k}"`)
        .join(", ")}. Supported: ${SUPPORTED_PLUGIN_KEYS.join(", ")}`;
    }
    return `${path}: ${issue.message}`;
  });
  return new ConfigError(`Invalid configuration in ${source}`, issues);
}
