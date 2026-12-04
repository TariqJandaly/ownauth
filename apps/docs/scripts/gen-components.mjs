// Regenerates the components reference from the registry mirror the site serves,
// with a rendered preview for every item that has one in public/previews.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mirrorDir = path.resolve(here, "../public/r");
const previewDir = path.resolve(here, "../public/previews");
const outPath = path.resolve(here, "../content/docs/reference/components.mdx");

const items = fs
	.readdirSync(mirrorDir)
	.filter((file) => file.endsWith(".json"))
	.map((file) => JSON.parse(fs.readFileSync(path.join(mirrorDir, file), "utf8")))
	// registry.json is the index, not an item
	.filter((item) => item && item.name && Array.isArray(item.files) && item.files.length > 0);

// Which screenshot shows which item. Items without an honest screenshot fall
// back to the table, rather than borrowing an image that would mislead.
const PREVIEWS = {
	"sign-in": "sign-in",
	"sign-up": "sign-up",
	"forgot-password": "forgot-password",
	"reset-password": "reset-password",
	"verify-email": "verify-email",
	"two-factor-challenge": "two-factor-challenge",
	"user-avatar": "user-avatar",
	"user-button": "user-button",
	"account-settings": "account-settings",
	"change-password": "change-password",
	"active-sessions": "active-sessions",
	"linked-accounts": "linked-accounts",
	"security-settings": "security-settings",
	"auth-card": "sign-in",
	"otp-input": "two-factor-challenge",
	"organization-list": "organizations",
	"organization-switcher": "organizations",
	"create-organization": "organizations",
	"organization-members": "organization",
	"organization-invitations": "organization",
	"organization-general": "organization",
	"organization-roles": "organization",
};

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
	const preview = PREVIEWS[item.name];
	const file = preview ? path.join(previewDir, `${preview}.webp`) : null;
	const hasPreview = file && fs.existsSync(file);
	const description = escape(item.description);
	const files = item.files.length;

	if (!hasPreview) {
		return `<div className="oa-item oa-item--text">
  <div className="oa-item__body">
    <code className="oa-item__name">${item.name}</code>
    <p>${description}</p>
    <p className="oa-item__meta">${files} files · <code>/r/${item.name}.json</code></p>
  </div>
</div>`;
	}

	return `<div className="oa-item">
  <div className="oa-item__shot">
    <img src="/previews/${preview}.webp" alt="${escape(item.title ?? item.name)} rendered in a dark admin theme" loading="lazy" />
  </div>
  <div className="oa-item__body">
    <code className="oa-item__name">${item.name}</code>
    <p>${description}</p>
    <p className="oa-item__meta">${files} files · <code>/r/${item.name}.json</code></p>
  </div>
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

const withPreview = Object.keys(PREVIEWS).filter((name) => fs.existsSync(path.join(previewDir, `${PREVIEWS[name]}.webp`))).length;

const body = `---
title: Components
description: Every registry item, rendered, with what it does and how many files it installs.
---

Each item is a source file you install into your own app. The screenshots are the real components,
taken from a running instance, in the dark theme.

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
${items.length} items, ${withPreview} with a preview. Regenerated from the registry mirror on every build.
`;

fs.writeFileSync(outPath, body);
console.log(`components page: ${items.length} items, ${withPreview} previews -> ${path.relative(here, outPath)}`);
