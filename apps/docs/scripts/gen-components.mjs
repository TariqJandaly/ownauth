// Regenerates the components reference from the registry mirror the site serves.
// Each item renders live from the installed registry source; nothing is a screenshot.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mirrorDir = path.resolve(here, "../public/r");
const outPath = path.resolve(here, "../content/docs/reference/components.mdx");

const items = fs
	.readdirSync(mirrorDir)
	.filter((file) => file.endsWith(".json"))
	.map((file) => JSON.parse(fs.readFileSync(path.join(mirrorDir, file), "utf8")))
	.filter((item) => item && item.name && Array.isArray(item.files) && item.files.length > 0);

// kept in step with components/live-preview.tsx
const LIVE = new Set([
	"sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "two-factor-challenge",
	"provider-buttons", "user-avatar", "user-button", "account-settings", "change-password",
	"active-sessions", "linked-accounts", "security-settings", "organization-switcher",
	"organization-list", "create-organization", "organization-members", "organization-invitations",
	"organization-general", "organization-roles", "can",
]);

const GROUPS = [
	{
		title: "Authentication screens",
		blurb: "The pages a user sees. Each one calls the API directly and reports errors in plain language.",
		names: ["sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "two-factor-challenge"],
	},
	{
		title: "Account and security",
		blurb: "Profile, password, sessions, connected accounts, two factor and passkeys.",
		names: [
			"account-settings",
			"change-password",
			"active-sessions",
			"linked-accounts",
			"security-settings",
			"user-avatar",
			"user-button",
		],
	},
	{
		title: "Organizations",
		blurb: "Switching, creating, membership, invitations, roles and per-permission rendering.",
		names: [
			"organization-switcher",
			"organization-list",
			"create-organization",
			"organization-members",
			"organization-invitations",
			"organization-general",
			"organization-roles",
			"can",
		],
	},
	{
		title: "Primitives",
		blurb: "Shared pieces the screens are built from. Install these when you write your own screen.",
		names: ["auth-provider", "auth-card", "otp-input", "provider-buttons", "loading-button", "theme-toggle"],
	},
];

const byName = new Map(items.map((item) => [item.name, item]));
const grouped = new Set(GROUPS.flatMap((group) => group.names));
const leftovers = items.filter((item) => !grouped.has(item.name)).map((item) => item.name);

const escape = (value) => String(value ?? "").replace(/([<>{}])/g, "\\$1");

const card = (item) => {
	const files = item.files.length;
	const meta = `<p className="oa-item__meta">${files} files · <code>/r/${item.name}.json</code></p>`;
	const head = `<div className="oa-item__head"><code className="oa-item__name">${item.name}</code><p>${escape(item.description)}</p></div>`;

	if (!LIVE.has(item.name)) {
		return `<div className="oa-item oa-item--text">
${head}
${meta}
</div>`;
	}

	return `<div className="oa-item">
<div className="oa-item__head"><code className="oa-item__name">${item.name}</code><p>${escape(item.description)}</p></div>
<div className="oa-item__live" data-component="${item.name}"><Live name="${item.name}" /></div>
${meta}
</div>`;
};

const section = (group) => {
	const entries = group.names.map((name) => byName.get(name)).filter(Boolean).map(card);
	if (!entries.length) return "";
	return `## ${group.title}

${group.blurb}

<div className="oa-grid">
${entries.join("\n")}
</div>
`;
};

const liveCount = items.filter((item) => LIVE.has(item.name)).length;

const body = `---
title: Components
description: Every registry item, rendered live, with what it does and how many files it installs.
---

Each item below is rendered from the registry source in this page, against a stub client that supplies a
session and one organization. In your app the same components call your own instance.

\`\`\`bash
npx shadcn@latest add https://auth.example.com/r/sign-in.json
\`\`\`

The path under each item is the part after your \`BASE_URL\`. Items declare their dependencies, so the CLI
pulls the shadcn primitives they need; add the runtime packages with your package manager.

<Callout type="info">

Items are self contained. Better Auth and the shared client are bundled into each one, because the
ownauth packages are not published to npm. Nothing resolves against a private registry.

</Callout>

${GROUPS.map(section).join("\n")}${leftovers.length ? section({ title: "Other", blurb: "", names: leftovers }) : ""}
${items.length} items, ${liveCount} rendered live. Regenerated from the registry mirror on every build.
`;

fs.writeFileSync(outPath, body);
console.log(`components page: ${items.length} items, ${liveCount} live -> ${path.relative(here, outPath)}`);
