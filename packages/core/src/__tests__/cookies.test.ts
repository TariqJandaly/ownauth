import { describe, expect, it } from "vitest";
import { deriveCookieConfig, isIpLiteral, registrableDomain } from "../cookies";

describe("cookie derivation", () => {
  it("never sets a domain for an IP address", () => {
    const result = deriveCookieConfig("http://192.168.68.200:3100", [
      "http://192.168.68.200:3100",
      "http://127.0.0.1:3100",
    ]);
    expect(result.crossSubDomainCookies.enabled).toBe(false);
    expect(result.crossSubDomainCookies.domain).toBeUndefined();
    expect(result.warnings.join(" ")).toContain("host-only");
  });

  it("never sets a domain for localhost", () => {
    const result = deriveCookieConfig("http://localhost:3000", ["http://localhost:3001"]);
    expect(result.crossSubDomainCookies.enabled).toBe(false);
    expect(result.crossSubDomainCookies.domain).toBeUndefined();
  });

  it("shares the cookie across subdomains of one registrable domain", () => {
    const result = deriveCookieConfig("https://auth.acme.com", ["https://app.acme.com"]);
    expect(result.crossSubDomainCookies).toEqual({ enabled: true, domain: ".acme.com" });
    expect(result.warnings).toEqual([]);
  });

  it("stays host-only when nothing needs sharing", () => {
    const result = deriveCookieConfig("https://auth.acme.com", ["https://auth.acme.com"]);
    expect(result.crossSubDomainCookies.enabled).toBe(false);
  });

  it("warns about origins on another registrable domain instead of widening", () => {
    const result = deriveCookieConfig("https://auth.acme.com", ["https://other.test"]);
    expect(result.crossSubDomainCookies.enabled).toBe(false);
    expect(result.warnings.join(" ")).toContain("cannot share");
  });

  it("warns when BASE_URL is missing", () => {
    expect(deriveCookieConfig("", []).warnings.length).toBe(1);
  });

  it("recognises IP literals and extracts registrable domains", () => {
    expect(isIpLiteral("192.168.68.200")).toBe(true);
    expect(isIpLiteral("::1")).toBe(true);
    expect(isIpLiteral("auth.acme.com")).toBe(false);
    expect(registrableDomain("auth.acme.com")).toBe("acme.com");
    expect(registrableDomain("acme.com")).toBe("acme.com");
  });
});
