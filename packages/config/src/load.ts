import { readFileSync } from "node:fs";
import YAML from "yaml";
import { ConfigError, explainZodError } from "./errors";
import {
	ConfigSchema,
	DEFAULT_CONFIG,
	deepMerge,
	type OwnAuthConfig,
} from "./schema";

const ENV_PATTERN = /\$\{([A-Z_][A-Z0-9_]*)\}/g;

/** Replace ${VAR} with process.env.VAR. Missing variables are a hard error. */
export function interpolate(raw: string, env: NodeJS.ProcessEnv): string {
	const missing = new Set<string>();
	const out = raw.replace(ENV_PATTERN, (_match, name: string) => {
		const value = env[name];
		if (value === undefined || value === "") {
			missing.add(name);
			return "";
		}
		return value;
	});
	if (missing.size) {
		throw new ConfigError("Missing environment variables", [
			...[...missing].map((name) => `"${name}" is referenced but not set`),
		]);
	}
	return out;
}

/** Cross-field rules Zod cannot express cleanly. */
function validateRelations(config: OwnAuthConfig): void {
	const issues: string[] = [];
	if (config.email.provider === "smtp") {
		if (!config.email.host)
			issues.push("email.host: required when email.provider is smtp");
		if (!config.email.port)
			issues.push("email.port: required when email.provider is smtp");
		if (!config.email.from)
			issues.push("email.from: required when email.provider is smtp");
	}
	if (config.email.provider === "resend" && !config.email.from) {
		issues.push("email.from: required when email.provider is resend");
	}
	if (
		config.auth.emailPassword.requireEmailVerification &&
		config.email.provider === "console"
	) {
		issues.push(
			"email.provider: requireEmailVerification is on but provider is console (no mail is sent); use smtp or resend, or disable requireEmailVerification",
		);
	}
	if (
		config.database.mode === "schema" &&
		config.database.schema === "public"
	) {
		issues.push(
			'database.schema: do not use the public schema; pick a dedicated one like "auth"',
		);
	}
	if (issues.length)
		throw new ConfigError("Configuration is inconsistent", issues);
}

export interface LoadedConfig {
	config: OwnAuthConfig;
	source: string;
	/** Plugin keys the user enabled (canonical order is imposed by the builder). */
	enabledPlugins: string[];
}

export function parseConfig(
	raw: string,
	source = "<inline>",
	env: NodeJS.ProcessEnv = process.env,
): LoadedConfig {
	let doc: unknown;
	try {
		doc = YAML.parse(interpolate(raw, env)) ?? {};
	} catch (error) {
		if (error instanceof ConfigError) throw error;
		throw new ConfigError(`Could not parse YAML in ${source}`, [
			error instanceof Error ? error.message : String(error),
		]);
	}

	if (doc !== null && typeof doc !== "object") {
		throw new ConfigError(`Invalid configuration in ${source}`, [
			"document must be a mapping",
		]);
	}

	const merged = deepMerge(structuredClone(DEFAULT_CONFIG), doc);
	const parsed = ConfigSchema.safeParse(merged);
	if (!parsed.success) throw explainZodError(parsed.error, source);

	validateRelations(parsed.data);

	return {
		config: parsed.data,
		source,
		enabledPlugins: Object.keys(parsed.data.plugins),
	};
}

/**
 * `dedicated` means the instance owns its database, so tables live in `public`
 * whatever `schema` says. Saying so once is cheaper than a support thread.
 */
export function loadConfig(
	path: string,
	env: NodeJS.ProcessEnv = process.env,
): LoadedConfig {
	let raw: string;
	try {
		raw = readFileSync(path, "utf8");
	} catch {
		throw new ConfigError(`Configuration file not found: ${path}`, [
			"Mount your config at the path given to CONFIG_PATH",
		]);
	}
	const loaded = parseConfig(raw, path, env);
	const { mode, schema } = loaded.config.database;
	if (mode === "dedicated" && schema !== "public") {
		console.warn(
			`[config] database.mode is dedicated, which ignores database.schema (${schema}). Tables live in public.`,
		);
	}
	return loaded;
}
