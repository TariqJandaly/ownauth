import { describe, expect, it } from "vitest";
import { corsFor, isAllowedOrigin } from "../cors";

const TRUSTED = ["https://app.acme.com", "http://localhost:3001"];

describe("cors", () => {
  it("reflects an exact trusted origin with credentials", () => {
    const decision = corsFor("https://app.acme.com", TRUSTED);
    expect(decision.allowed).toBe(true);
    expect(decision.headers["access-control-allow-origin"]).toBe("https://app.acme.com");
    expect(decision.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("never uses a wildcard", () => {
    const decision = corsFor("https://app.acme.com", TRUSTED);
    expect(Object.values(decision.headers)).not.toContain("*");
  });

  it("rejects an origin that is not listed, even a lookalike", () => {
    expect(corsFor("https://evil.acme.com", TRUSTED).allowed).toBe(false);
    expect(corsFor("https://acme.com.evil.io", TRUSTED).allowed).toBe(false);
    expect(corsFor("https://app.acme.com:8443", TRUSTED).allowed).toBe(false);
  });

  it("rejects a missing origin (same-origin requests need no CORS)", () => {
    expect(corsFor(null, TRUSTED).allowed).toBe(false);
    expect(isAllowedOrigin(null, TRUSTED)).toBe(false);
  });

  it("always varies on origin, allowed or not", () => {
    expect(corsFor("https://app.acme.com", TRUSTED).headers.vary).toBe("Origin");
    expect(corsFor("https://evil.io", TRUSTED).headers.vary).toBe("Origin");
  });

  it("rejects everything when no origins are configured", () => {
    expect(corsFor("https://app.acme.com", []).allowed).toBe(false);
  });
});
