import { describe, expect, it } from "vitest";
import { parseConfig } from "../load";
import { ConfigError } from "../errors";

const minimal = `version: 1
email:
  provider: console
auth:
  emailPassword:
    requireEmailVerification: false
`;

describe("config parsing", () => {
  it("applies defaults from a minimal document", () => {
    const { config, enabledPlugins } = parseConfig(minimal);
    expect(config.branding.name).toBe("ownauth");
    expect(config.branding.accent).toBe("#171717");
    expect(config.database.mode).toBe("dedicated");
    expect(config.auth.session.expiresIn).toBe(604800);
    expect(config.plugins).toEqual({});
    expect(enabledPlugins).toEqual([]);
  });

  it("names valid alternatives when a plugin key is unknown", () => {
    const bad = `${minimal}plugins:
  billing: true
`;
    try {
      parseConfig(bad);
      throw new Error("expected throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const message = (error as Error).message;
      expect(message).toContain('"billing"');
      expect(message).toContain("organization");
      expect(message).toContain("passkey");
    }
  });

  it("fails on a missing environment variable and names it", () => {
    const withEnv = `version: 1
auth:
  social:
    google:
      clientId: \${GOOGLE_ID}
      clientSecret: \${GOOGLE_SECRET}
`;
    expect(() => parseConfig(withEnv, "<test>", {})).toThrow(/GOOGLE_ID/);
  });

  it("interpolates environment variables when present", () => {
    const withEnv = `version: 1
auth:
  emailPassword:
    requireEmailVerification: false
  social:
    google:
      clientId: \${GOOGLE_ID}
      clientSecret: \${GOOGLE_SECRET}
`;
    const { config } = parseConfig(withEnv, "<test>", {
      GOOGLE_ID: "id-123",
      GOOGLE_SECRET: "secret-456",
    });
    expect(config.auth.social.google?.clientId).toBe("id-123");
  });

  it("rejects smtp without host/port/from", () => {
    const smtp = `version: 1
email:
  provider: smtp
auth:
  emailPassword:
    requireEmailVerification: false
`;
    expect(() => parseConfig(smtp)).toThrow(/email.host/);
  });

  it("warns that verification cannot work with the console provider", () => {
    const verifyOn = `version: 1
email:
  provider: console
auth:
  emailPassword:
    requireEmailVerification: true
`;
    expect(() => parseConfig(verifyOn)).toThrow(/no mail is sent/);
  });

  it("rejects the public schema in schema mode", () => {
    const shared = `version: 1
database:
  mode: schema
  schema: public
email:
  provider: console
auth:
  emailPassword:
    requireEmailVerification: false
`;
    expect(() => parseConfig(shared)).toThrow(/do not use the public schema/);
  });
});
