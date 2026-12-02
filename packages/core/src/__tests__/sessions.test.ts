import { describe, expect, it } from "vitest";
import { describeUserAgent, formatRelativeTime, initialsOf } from "../sessions";

const CHROME_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const SAFARI_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const FIREFOX_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0";
const EDGE_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0";

describe("device descriptions", () => {
  it("names the browser and OS for a desktop agent", () => {
    const device = describeUserAgent(CHROME_MAC);
    expect(device.browser).toBe("Chrome");
    expect(device.os).toBe("macOS");
    expect(device.form).toBe("desktop");
    expect(device.label).toBe("Chrome on macOS");
  });

  it("detects a phone", () => {
    expect(describeUserAgent(SAFARI_IPHONE)).toMatchObject({ form: "mobile", os: "iOS" });
  });

  it("prefers Edge over Chrome in the same agent string", () => {
    expect(describeUserAgent(EDGE_WINDOWS).browser).toBe("Edge");
  });

  it("falls back without throwing on junk input", () => {
    expect(describeUserAgent("").label).toBe("Unknown device");
    expect(describeUserAgent(null).form).toBe("unknown");
  });

  it("formats a Firefox Windows agent", () => {
    expect(describeUserAgent(FIREFOX_WINDOWS).label).toBe("Firefox on Windows");
  });
});

describe("relative time", () => {
  const now = new Date("2026-06-01T12:00:00Z").getTime();

  it("says just now for a fresh timestamp", () => {
    expect(formatRelativeTime(now - 10_000, now)).toBe("just now");
  });

  it("counts minutes, hours and days", () => {
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(formatRelativeTime(now - 2 * 3_600_000, now)).toBe("2 hours ago");
    expect(formatRelativeTime(now - 3 * 86_400_000, now)).toBe("3 days ago");
  });

  it("singularises one unit", () => {
    expect(formatRelativeTime(now - 61_000, now)).toBe("1 minute ago");
    expect(formatRelativeTime(now - 3_600_000, now)).toBe("1 hour ago");
  });

  it("never returns a negative age for future timestamps", () => {
    expect(formatRelativeTime(now + 60_000, now)).toBe("just now");
  });

  it("returns unknown for an unparseable value", () => {
    expect(formatRelativeTime("not a date", now)).toBe("unknown");
  });
});

describe("initials", () => {
  it("takes first and last initial", () => {
    expect(initialsOf("Tariq Jandaly")).toBe("TJ");
  });

  it("handles a single name", () => {
    expect(initialsOf("Tariq")).toBe("T");
  });

  it("falls back to the email handle", () => {
    expect(initialsOf(null, "tariq@example.com")).toBe("TA");
  });

  it("never returns an empty string", () => {
    expect(initialsOf("", "")).toBe("?");
  });
});
