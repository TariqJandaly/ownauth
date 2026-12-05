import { readFile, rename, writeFile } from "node:fs/promises";
import { parseConfig } from "@ownauth/config";
import YAML from "yaml";
import { getConfig } from "@/lib/config";

/**
 * A null in a patch means "leave this alone". The schema rejects null for these
 * fields, so a cleared input would otherwise fail validation on an unrelated
 * field. The UI states this rather than pretending null clears a value.
 */
function stripNulls<T>(value: T): T {
	if (Array.isArray(value)) return value as T;
	if (value && typeof value === "object") {
		const out: Record<string, unknown> = {};
		for (const [key, inner] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (inner === null || inner === undefined) continue;
			out[key] = typeof inner === "object" ? stripNulls(inner) : inner;
		}
		return out as T;
	}
	return value;
}

/**
 * The console edits the same YAML the process boots from. There is no second
 * source of truth: a settings change is a file change, validated by the same
 * parser that guards boot, and it takes effect on restart.
 *
 * Validation runs before the write and the previous file is kept as .bak, so a
 * rejected edit cannot leave the instance unable to start.
 */
export interface EditableSettings {
	branding: { name: string; accent: string; accentDark: string | null };
	ui: { preview: boolean };
	auth: { session: { expiresInHours: number; updateAgeHours: number } };
	email: {
		provider: "console" | "smtp" | "resend";
		from: string | null;
		host: string | null;
		port: number | null;
		templates: Record<
			"verify" | "reset" | "invitation",
			{ subject: string | null; heading: string | null; intro: string | null }
		>;
	};
	organization: {
		allowUserToCreateOrganization: boolean;
		membershipLimit: number | null;
	};
}

function configPath(): string {
	const path = process.env.CONFIG_PATH;
	if (!path)
		throw new Error(
			"CONFIG_PATH is not set; this instance cannot be edited from the console",
		);
	return path;
}

async function readRaw(): Promise<string> {
	return readFile(configPath(), "utf8");
}

function hours(seconds: number): number {
	return Math.round((seconds / 3600) * 10) / 10;
}

export async function readSettings(): Promise<{
	settings: EditableSettings;
	writable: boolean;
}> {
	const { config } = getConfig();
	let writable = true;
	try {
		// Probe rather than guess: the mount is read-only in some deployments.
		const { access, constants } = await import("node:fs/promises");
		await access(configPath(), constants.W_OK);
	} catch {
		writable = false;
	}

	return {
		settings: {
			branding: {
				name: config.branding.name,
				accent: config.branding.accent,
				accentDark: config.branding.accentDark ?? null,
			},
			ui: { preview: config.ui.preview },
			auth: {
				session: {
					expiresInHours: hours(config.auth.session.expiresIn),
					updateAgeHours: hours(config.auth.session.updateAge),
				},
			},
			email: {
				provider: config.email.provider,
				from: config.email.from ?? null,
				host: config.email.host ?? null,
				port: config.email.port ?? null,
				templates: {
					verify: copyOf(config.email.templates?.verify),
					reset: copyOf(config.email.templates?.reset),
					invitation: copyOf(config.email.templates?.invitation),
				},
			},
			organization: {
				allowUserToCreateOrganization:
					config.plugins.organization?.allowUserToCreateOrganization ?? true,
				membershipLimit: config.plugins.organization?.membershipLimit ?? null,
			},
		},
		writable,
	};
}

type TemplateCopy = {
	subject: string | null;
	heading: string | null;
	intro: string | null;
};

function copyOf(value?: {
	subject?: string;
	heading?: string;
	intro?: string;
}): TemplateCopy {
	return {
		subject: value?.subject ?? null,
		heading: value?.heading ?? null,
		intro: value?.intro ?? null,
	};
}

/** Empty strings mean "use the default copy", so they are not written to the file. */
function cleanTemplates(
	input: Record<string, TemplateCopy>,
): Record<string, Record<string, string>> {
	const out: Record<string, Record<string, string>> = {};
	for (const [kind, copy] of Object.entries(input)) {
		const fields: Record<string, string> = {};
		for (const field of ["subject", "heading", "intro"] as const) {
			const value = copy?.[field];
			if (typeof value === "string" && value.trim() !== "")
				fields[field] = value;
		}
		if (Object.keys(fields).length > 0) out[kind] = fields;
	}
	return out;
}

function asObject(value: unknown): Record<string, unknown> {
	return typeof value === "object" && value !== null
		? (value as Record<string, unknown>)
		: {};
}

function applyPatch(
	doc: Record<string, unknown>,
	patch: Partial<EditableSettings>,
): void {
	if (patch.branding) {
		doc.branding = { ...asObject(doc.branding), ...patch.branding };
	}
	if (patch.auth?.session) {
		const auth = asObject(doc.auth);
		const session = patch.auth.session;
		auth.session = {
			...asObject(auth.session),
			expiresIn: Math.round(session.expiresInHours * 3600),
			updateAge: Math.round(session.updateAgeHours * 3600),
		};
		doc.auth = auth;
	}
	if (patch.email) {
		const { templates, ...rest } = patch.email;
		const email: Record<string, unknown> = { ...asObject(doc.email), ...rest };
		if (templates) {
			const cleaned = cleanTemplates(templates);
			if (Object.keys(cleaned).length > 0) {
				email.templates = cleaned;
			} else {
				delete email.templates;
			}
		}
		doc.email = email;
	}
	if (patch.organization) {
		const plugins = asObject(doc.plugins);
		plugins.organization = {
			...asObject(plugins.organization),
			...patch.organization,
		};
		doc.plugins = plugins;
	}
}

export interface SaveResult {
	restartRequired: boolean;
	warnings: string[];
}

export async function saveSettings(
	patch: Partial<EditableSettings>,
): Promise<SaveResult> {
	const path = configPath();
	const raw = await readRaw();
	const doc = (YAML.parse(raw) ?? {}) as Record<string, unknown>;

	applyPatch(doc, stripNulls(patch));

	const next = YAML.stringify(doc, { lineWidth: 0 });

	// The same validator the process uses at boot. A patch that would not start is
	// not written at all.
	parseConfig(next);

	const backup = `${path}.bak`;
	await writeFile(backup, raw, "utf8");
	const temporary = `${path}.tmp`;
	await writeFile(temporary, next, "utf8");
	await rename(temporary, path);

	return {
		restartRequired: true,
		warnings: [
			"Restart the container to apply: the configuration is read once, at boot.",
			"An invalid change is rejected before writing, and the previous file is kept as auth.config.yaml.bak.",
		],
	};
}
