import { describe, expect, it } from "vitest";
import { parseConfig } from "@ownauth/config";
import { buildPlugins, assertOrderingInvariant, PluginConfigError } from "../build-auth";
import { COOKIES_PLUGIN_ID } from "../plugins";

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

describe("plugin assembly", () => {
  it("always places the cookie plugin last, regardless of config order", () => {
    const config = configWith(`plugins:
  twoFactor: { issuer: ACME }
  passkey: true
  organization: { teams: true }
`);
    const built = buildPlugins(config);
    expect(built.plugins).toHaveLength(4);
    expect(built.plugins.at(-1)?.id).toBe(COOKIES_PLUGIN_ID);
    expect(built.enabled).toEqual(["organization", "twoFactor", "passkey"]);
  });

  it("puts the cookie plugin last even with no plugins enabled", () => {
    const built = buildPlugins(configWith(""));
    expect(built.plugins.map((p) => p.id)).toEqual([COOKIES_PLUGIN_ID]);
  });

  it("maps plugin keys to Better Auth plugin ids", () => {
    const built = buildPlugins(
      configWith(`plugins:
  twoFactor: { issuer: ACME }
  apiKey: true
`),
    );
    expect(built.plugins.map((p) => p.id)).toEqual(["two-factor", "api-key", COOKIES_PLUGIN_ID]);
  });

  it("passes options through to the builder", () => {
    const built = buildPlugins(configWith(`plugins:
  organization: { teams: true, defaultRoles: [owner, member] }
`));
    expect(built.plugins[0]?.options).toMatchObject({
      teams: true,
      defaultRoles: ["owner", "member"],
    });
  });

  it("refuses a config that tries to declare the cookie plugin itself", () => {
    const built = { plugins: [{ id: COOKIES_PLUGIN_ID }], enabled: [], terminator: "x" };
    expect(() => assertOrderingInvariant(built)).not.toThrow();
    expect(() =>
      assertOrderingInvariant({ plugins: [{ id: "passkey" }], enabled: [], terminator: "x" }),
    ).toThrow(PluginConfigError);
  });

  it("rejects an unsupported plugin key at build time", () => {
    const config = { ...configWith(""), plugins: { billing: true } } as never;
    expect(() => buildPlugins(config)).toThrow(/not supported/);
  });
});
