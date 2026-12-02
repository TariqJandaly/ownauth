// Bundled copy of packages/core/src/sessions.ts — shipped so registry consumers
// need no dependency on an unpublished package. Keep the two identical.
/**
 * Sessions arrive as a user-agent string and a timestamp. Users need "Chrome on
 * macOS" and "2 hours ago". Kept pure and unit-tested so every surface — the
 * account page, the future admin table — renders the same words.
 */
export interface DeviceDescription {
  browser: string;
  os: string;
  form: "desktop" | "mobile" | "tablet" | "unknown";
  /** One-line summary, e.g. "Chrome on macOS". */
  label: string;
}

const BROWSERS: Array<[RegExp, string]> = [
  [/Edg\//i, "Edge"],
  [/OPR\/|Opera/i, "Opera"],
  [/Firefox\//i, "Firefox"],
  [/Chrome\//i, "Chrome"],
  [/Safari\//i, "Safari"],
];

const SYSTEMS: Array<[RegExp, string]> = [
  [/iPhone|iPad|iPod/i, "iOS"],
  [/Android/i, "Android"],
  [/Windows NT/i, "Windows"],
  [/Mac OS X|Macintosh/i, "macOS"],
  [/CrOS/i, "ChromeOS"],
  [/Linux/i, "Linux"],
];

export function describeUserAgent(userAgent?: string | null): DeviceDescription {
  if (!userAgent) {
    return { browser: "Unknown", os: "Unknown", form: "unknown", label: "Unknown device" };
  }

  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "Unknown browser";
  const os = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "Unknown OS";

  const form: DeviceDescription["form"] = /iPad|Tablet/i.test(userAgent)
    ? "tablet"
    : /Mobile|Android|iPhone|iPod/i.test(userAgent)
      ? "mobile"
      : /Windows NT|Macintosh|X11|CrOS|Linux/i.test(userAgent)
        ? "desktop"
        : "unknown";

  return { browser, os, form, label: `${browser} on ${os}` };
}

const MINUTE = 60;
const HOUR = MINUTE * 60;
const DAY = HOUR * 24;

function plural(value: number, unit: string): string {
  return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
}

/** Deterministic relative time: pass `now` in tests. */
export function formatRelativeTime(input: Date | string | number, now: number = Date.now()): string {
  const timestamp = input instanceof Date ? input.getTime() : new Date(input).getTime();
  if (Number.isNaN(timestamp)) return "unknown";

  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 45) return "just now";
  if (seconds < HOUR) return plural(Math.round(seconds / MINUTE), "minute");
  if (seconds < DAY) return plural(Math.round(seconds / HOUR), "hour");
  if (seconds < DAY * 30) return plural(Math.round(seconds / DAY), "day");
  if (seconds < DAY * 365) return plural(Math.round(seconds / (DAY * 30)), "month");
  return plural(Math.round(seconds / (DAY * 365)), "year");
}

/** Initials for an avatar fallback. Never returns an empty string. */
export function initialsOf(name?: string | null, email?: string | null): string {
  const source = (name ?? "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? "";
    const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
    return (first + last).toUpperCase() || "?";
  }
  const handle = (email ?? "").split("@")[0] ?? "";
  return handle.slice(0, 2).toUpperCase() || "?";
}
