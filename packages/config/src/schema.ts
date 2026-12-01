import { z } from "zod";

export const CONFIG_VERSION = 1 as const;

/**
 * Every plugin a user may enable. This list is the product surface:
 * adding a key here is a breaking-commitment to support it forever.
 */
export const SUPPORTED_PLUGIN_KEYS = [
  "organization",
  "twoFactor",
  "passkey",
  "apiKey",
  "jwt",
] as const;

export type SupportedPluginKey = (typeof SUPPORTED_PLUGIN_KEYS)[number];

const branding = z
  .object({
    name: z.string().min(1).default("ownauth"),
    logo: z.string().url().optional(),
    accent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "accent must be a 6-digit hex colour, e.g. #2563eb")
      .default("#2563eb"),
  })
  .strict()
  .default({});

const database = z
  .object({
    mode: z.enum(["dedicated", "schema"]).default("dedicated"),
    schema: z
      .string()
      .regex(/^[a-z_][a-z0-9_]*$/, "schema must be a lowercase postgres identifier")
      .default("auth"),
  })
  .strict()
  .default({});

const socialProvider = z
  .object({
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
  })
  .strict();

const auth = z
  .object({
    emailPassword: z
      .object({
        enabled: z.boolean().default(true),
        requireEmailVerification: z.boolean().default(true),
      })
      .strict()
      .default({}),
    social: z.record(z.string(), socialProvider).default({}),
    session: z
      .object({
        expiresIn: z.number().int().positive().default(60 * 60 * 24 * 7),
        updateAge: z.number().int().positive().default(60 * 60 * 24),
      })
      .strict()
      .default({}),
  })
  .strict()
  .default({});

const plugins = z
  .object({
    organization: z
      .object({
        teams: z.boolean().default(false),
        defaultRoles: z.array(z.string().min(1)).default(["owner", "admin", "member"]),
      })
      .strict()
      .optional(),
    twoFactor: z
      .object({ issuer: z.string().min(1).default("ownauth") })
      .strict()
      .optional(),
    passkey: z.boolean().optional(),
    apiKey: z.boolean().optional(),
    jwt: z.object({ audience: z.string().min(1).optional() }).strict().optional(),
  })
  .strict()
  .default({});

const email = z
  .object({
    provider: z.enum(["smtp", "resend", "console"]).default("console"),
    host: z.string().optional(),
    port: z.number().int().positive().optional(),
    from: z.string().email().optional(),
  })
  .strict()
  .default({});

export const ConfigSchema = z
  .object({
    version: z.literal(CONFIG_VERSION),
    branding,
    database,
    auth,
    plugins,
    email,
  })
  .strict();

export type OwnAuthConfig = z.infer<typeof ConfigSchema>;
export type Plugins = OwnAuthConfig["plugins"];
