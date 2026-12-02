import { parseConfig } from "@ownauth/config";
import { describe, expect, it } from "vitest";
import {
	assertOrderingInvariant,
	buildPlugins,
	PluginConfigError,
} from "../build-auth";
import {
	BETTER_AUTH_PLUGIN_IDS,
	COOKIES_PLUGIN_ID,
	type EnabledPluginKey,
	PLUGIN_KEYS,
	type PluginFactories,
} from "../plugins";

const base = `version: 1
email:
  provider: console
auth:
  emailPassword:
    requireEmailVerification: false
`;

function configWith(pluginsYaml: string) {
	return parseConfig(`${base}${pluginsYaml}`).config;
}

/** Stubs that mimic what the service injects in production. */
const factories = Object.fromEntries(
	PLUGIN_KEYS.map((key: EnabledPluginKey) => [
		key,
		(options: unknown) => ({
			id: BETTER_AUTH_PLUGIN_IDS[key],
			options: options as never,
		}),
	]),
) as unknown as PluginFactories;

describe("plugin assembly", () => {
	it("always places the cookie plugin last, regardless of config order", () => {
		const config = configWith(`plugins:
  twoFactor: { issuer: ACME }
  passkey: true
  organization: { teams: true }
`);
		const built = buildPlugins(config, factories);
		expect(built.plugins).toHaveLength(4);
		expect(built.plugins.at(-1)?.id).toBe(COOKIES_PLUGIN_ID);
		expect(built.enabled).toEqual(["organization", "twoFactor", "passkey"]);
	});

	it("places admin after organization and before jwt", () => {
		const built = buildPlugins(
			configWith(`plugins:
  jwt: true
  admin:
    adminRoles: [owner]
  organization: {}
`),
			factories,
		);
		expect(built.enabled).toEqual(["organization", "admin", "jwt"]);
	});

	it("passes admin roles through untouched", () => {
		const built = buildPlugins(
			configWith(`plugins:
  admin:
    adminRoles: [owner, staff]
    defaultRole: member
`),
			factories,
		);
		const plugin = built.plugins.find((p) => p.id === "admin");
		expect(plugin?.options).toMatchObject({
			adminRoles: ["owner", "staff"],
			defaultRole: "member",
		});
	});

	it("puts the cookie plugin last even with no plugins enabled", () => {
		const built = buildPlugins(configWith(""), factories);
		expect(built.plugins.map((p) => p.id)).toEqual([COOKIES_PLUGIN_ID]);
	});

	it("maps config keys to real Better Auth plugin ids", () => {
		const built = buildPlugins(
			configWith(`plugins:
  twoFactor: { issuer: ACME }
  apiKey: true
`),
			factories,
		);
		expect(built.plugins.map((p) => p.id)).toEqual([
			"two-factor",
			"api-key",
			COOKIES_PLUGIN_ID,
		]);
	});

	it("passes options through to the factory", () => {
		const built = buildPlugins(
			configWith(`plugins:
  organization: { teams: true }
`),
			factories,
		);
		expect(built.plugins[0]?.options).toMatchObject({ teams: true });
	});

	it("refuses a factory that collides with the cookie plugin id", () => {
		const colliding = {
			...factories,
			passkey: () => ({ id: COOKIES_PLUGIN_ID }),
		} as unknown as PluginFactories;
		expect(() =>
			buildPlugins(configWith("plugins:\n  passkey: true\n"), colliding),
		).toThrow(/must not be declared/);
	});

	it("rejects an unsupported plugin key at build time", () => {
		const config = { ...configWith(""), plugins: { billing: true } } as never;
		expect(() => buildPlugins(config, factories)).toThrow(/not supported/);
	});

	it("fails when the service forgets to register a factory", () => {
		const partial = { ...factories } as Record<string, unknown>;
		delete partial.passkey;
		expect(() =>
			buildPlugins(configWith("plugins:\n  passkey: true\n"), partial as never),
		).toThrow(/No factory registered/);
	});

	it("asserts the ordering invariant structurally", () => {
		expect(() =>
			assertOrderingInvariant({
				plugins: [{ id: "passkey" }],
				enabled: [],
				terminator: "x",
			}),
		).toThrow(PluginConfigError);
	});
});
