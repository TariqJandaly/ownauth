import { z } from "zod";

export const CONFIG_VERSION = 1 as const;

/**
 * Every plugin a user may enable. This list is the product surface:
 * adding a key here is a commitment to support it forever.
 */
export const SUPPORTED_PLUGIN_KEYS = [
	"organization",
	"twoFactor",
	"passkey",
	"apiKey",
	"jwt",
] as const;

export type SupportedPluginKey = (typeof SUPPORTED_PLUGIN_KEYS)[number];

const hexColour = z
	.string()
	.regex(
		/^#[0-9a-fA-F]{6}$/,
		"accent must be a 6-digit hex colour, e.g. #171717",
	);
const identifier = z
	.string()
	.regex(/^[a-z_][a-z0-9_]*$/, "must be a lowercase postgres identifier");

export const BrandingSchema = z.strictObject({
	name: z.string().min(1),
	logo: z.url().optional(),
	accent: hexColour,
	/** Optional accent for dark mode. Without it, dark mode uses a light neutral. */
	accentDark: hexColour.optional(),
});

export const DatabaseSchema = z.strictObject({
	mode: z.enum(["dedicated", "schema"]),
	schema: identifier,
});

const socialProvider = z.strictObject({
	clientId: z.string().min(1),
	clientSecret: z.string().min(1),
});

export const AuthSchema = z.strictObject({
	emailPassword: z.strictObject({
		enabled: z.boolean(),
		requireEmailVerification: z.boolean(),
	}),
	social: z.record(z.string(), socialProvider),
	session: z.strictObject({
		expiresIn: z.number().int().positive(),
		updateAge: z.number().int().positive(),
	}),
});

/**
 * Only options this build actually applies are accepted. Role configuration and
 * JWT audience are deliberately absent until the milestones that implement them
 * (M3 organizations, M5 token contracts), an accepted-but-ignored option is a
 * silent behaviour bug, not a convenience.
 */
export const PluginsSchema = z.strictObject({
	organization: z
		.strictObject({
			teams: z.boolean().optional(),
			/** Whether members may create organizations, or only invited ones exist. */
			allowUserToCreateOrganization: z.boolean().optional(),
			/** Members per organization. Absent means unlimited. */
			membershipLimit: z.number().int().positive().optional(),
			/** How long an invitation stays valid, in seconds. */
			invitationExpiresIn: z.number().int().positive().optional(),
			/**
			 * Runtime roles: owners can create roles and edit their permissions.
			 * The console's role editor has no meaning without this.
			 */
			dynamicAccessControl: z.boolean().optional(),
			/**
			 * The permission vocabulary. Dynamic access control refuses to start
			 * without one: a runtime role cannot grant what is not declared here.
			 */
			accessControl: z.record(z.string().min(1), z.array(z.string().min(1))).optional(),
			/** Overrides for the derived owner/admin/member grants. */
			roles: z
				.record(z.string().min(1), z.record(z.string().min(1), z.array(z.string())))
				.optional(),
		})
		.optional(),
	admin: z
		.strictObject({
			/** Roles allowed into /admin. */
			adminRoles: z.array(z.string().min(1)).min(1).optional(),
			/** Role assigned to every new sign-up. */
			defaultRole: z.string().min(1).optional(),
			/** Seconds an impersonation session may live. */
			impersonationSessionDuration: z.number().int().positive().optional(),
		})
		.optional(),
	twoFactor: z
		.strictObject({ issuer: z.string().min(1).optional() })
		.optional(),
	passkey: z.boolean().optional(),
	apiKey: z.boolean().optional(),
	jwt: z.boolean().optional(),
	/** Serves the generated OpenAPI document at /api/openapi.json. */
	openAPI: z.boolean().optional(),
});

/**
 * The service's own UI. `preview` exposes the end-user screens (/auth/*,
 * /profile) for development and the demo; a real deployment leaves it off and
 * ships those screens inside the customer's app via the registry.
 */
export const UiSchema = z.strictObject({
	preview: z.boolean(),
});

const EmailTemplateOverride = z.strictObject({
	/** Placeholders: {name} {url} {org} {inviter} {role} {expires} */
	subject: z.string().optional(),
	heading: z.string().optional(),
	intro: z.string().optional(),
});

export type EmailTemplateOverride = z.infer<typeof EmailTemplateOverride>;

export const EmailSchema = z.strictObject({
	provider: z.enum(["smtp", "resend", "console"]),
	host: z.string().optional(),
	port: z.number().int().positive().optional(),
	from: z.email().optional(),
	/** Where an invitation link points. {id} is replaced with the invitation id. */
	invitationUrl: z.string().optional(),
	/** Copy overrides. The layout, links and plain-text fallback stay ours. */
	templates: z
		.strictObject({
			verify: EmailTemplateOverride.optional(),
			reset: EmailTemplateOverride.optional(),
			invitation: EmailTemplateOverride.optional(),
		})
		.optional(),
});

export const ConfigSchema = z.strictObject({
	version: z.literal(CONFIG_VERSION),
	branding: BrandingSchema,
	database: DatabaseSchema,
	auth: AuthSchema,
	plugins: PluginsSchema,
	email: EmailSchema,
	ui: UiSchema,
});

export type OwnAuthConfig = z.infer<typeof ConfigSchema>;
export type Plugins = OwnAuthConfig["plugins"];

/**
 * The single source of defaults. Applied by merging before validation, so every
 * default is visible in one object instead of scattered across schema nodes.
 * (Zod 4's .default() returns its literal without parsing, which silently drops
 * nested defaults, the reason this approach exists.)
 */
export const DEFAULT_CONFIG = {
	version: CONFIG_VERSION,
	branding: { name: "ownauth", accent: "#171717" },
	database: { mode: "dedicated", schema: "auth" },
	auth: {
		emailPassword: { enabled: true, requireEmailVerification: true },
		social: {},
		session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
	},
	plugins: {},
	email: { provider: "console" },
	ui: { preview: false },
} as const satisfies Record<string, unknown>;

type PlainObject = Record<string, unknown>;

export function isPlainObject(value: unknown): value is PlainObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Recursive merge: objects merge, everything else (arrays included) replaces. */
export function deepMerge<T>(base: T, override: unknown): T {
	if (!isPlainObject(base) || !isPlainObject(override))
		return (override ?? base) as T;
	const out: PlainObject = { ...base };
	for (const [key, value] of Object.entries(override)) {
		if (value === undefined) continue;
		out[key] = key in out ? deepMerge(out[key], value) : value;
	}
	return out as T;
}
