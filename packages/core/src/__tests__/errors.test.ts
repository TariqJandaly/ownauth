import { describe, expect, it } from "vitest";
import { describeAuthError, KNOWN_ERROR_CODES } from "../errors";

describe("error descriptions", () => {
  it("maps a known code to a sentence", () => {
    const described = describeAuthError({ code: "INVALID_EMAIL_OR_PASSWORD", status: 400 });
    expect(described.code).toBe("INVALID_EMAIL_OR_PASSWORD");
    expect(described.message).toContain("not correct");
  });

  it("is case insensitive on the code", () => {
    expect(describeAuthError({ code: "invalid_email" }).code).toBe("INVALID_EMAIL");
  });

  it("falls back on status when the code is unknown", () => {
    const described = describeAuthError({ code: "SOMETHING_NEW", status: 403 });
    expect(described.message).toContain("permission");
    expect(described.terminal).toBe(true);
  });

  it("treats a thrown fetch failure as a retryable network error", () => {
    const described = describeAuthError(new TypeError("Failed to fetch"));
    expect(described.code).toBe("NETWORK");
    expect(described.terminal).toBe(false);
  });

  it("never renders undefined for an unrecognised payload", () => {
    const described = describeAuthError({ status: 418 });
    expect(described.message.length).toBeGreaterThan(10);
    expect(described.message).not.toContain("undefined");
  });

  it("prefers the server message when nothing else matches", () => {
    const described = describeAuthError({ code: "BRAND_NEW", message: "Custom reason", status: 200 });
    expect(described.message).toBe("Custom reason");
  });

  it("explains an origin rejection instead of blaming permissions", () => {
    const described = describeAuthError({ code: "INVALID_ORIGIN", status: 403 });
    expect(described.message).toMatch(/BASE_URL|TRUSTED_ORIGINS/);
    expect(described.message).not.toMatch(/permission/i);
  });

  it("covers every documented code with a non-empty sentence", () => {
    for (const code of KNOWN_ERROR_CODES) {
      const described = describeAuthError({ code, status: 400 });
      expect(described.message.length).toBeGreaterThan(8);
    }
  });
});
