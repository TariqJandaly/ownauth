// Regenerates the components reference from the registry mirror the site serves.
// Run before next build so the page cannot drift from the installable items.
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
	// registry.json is the index, not an item
	.filter((item) => item && item.name && Array.isArray(item.files) && item.files.length > 0);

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

const row = (item) => {
	const description = (item.description ?? "").replace(/\|/g, "\\|");
	const files = Array.isArray(item.files) ? item.files.length : 0;
	return `| \`${item.name}\` | ${description} | ${files} | \`/r/${item.name}.json\` |`;
};

const section = (group) => {
	const rows = group.names.map((name) => byName.get(name)).filter(Boolean).map(row);
	if (!rows.length) return "";
	return `## ${group.title}\n\n${group.blurb}\n\n| Item | What it does | Files | Path |\n|---|---|---|---|\n${rows.join("\n")}\n`;
};

const body = `---
title: Components
description: Every registry item, what it does, and how many files it installs.
---

Registry items are source files. Install one against your own instance:

\`\`\`bash
npx shadcn@latest add https://auth.example.com/r/sign-in.json
\`\`\`

The path column is the part after your \`BASE_URL\`. Each item declares its dependencies, so the CLI also
installs the shadcn primitives it needs. Add the runtime packages with your package manager.

<Callout type="info">

Items are self contained. Better Auth and the shared client are bundled into each one, because the
ownauth packages are not published to npm. Nothing resolves against a private registry.

</Callout>

${GROUPS.map(section).join("\n")}${leftovers.length ? section({ title: "Other", blurb: "", names: leftovers }) : ""}
${items.length} items, regenerated from the registry mirror on every build.
`;

fs.writeFileSync(outPath, body);
console.log(`components page: ${items.length} items -> ${path.relative(here, outPath)}`);
