// One page per registry item, in the shape shadcn uses: preview on top with a
// code tab, then installation, usage and props. The component source is inlined
// at build time so the code tab needs no client-side fetch.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const mirror = path.join(root, "public/r");
const sources = path.join(root, "components/auth");
const outDir = path.join(root, "content/docs/components");

const GROUPS = [
	["Authentication screens", ["sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "two-factor-challenge"]],
	["Account and security", ["account-settings", "change-password", "active-sessions", "linked-accounts", "security-settings", "user-avatar", "user-button"]],
	["Organizations", ["organization-switcher", "organization-list", "create-organization", "organization-members", "organization-invitations", "organization-general", "organization-roles", "can"]],
	["Primitives", ["auth-provider", "auth-card", "otp-input", "provider-buttons", "loading-button", "theme-toggle"]],
];

const LIVE = new Set([
	"sign-in", "sign-up", "forgot-password", "reset-password", "verify-email", "two-factor-challenge",
	"provider-buttons", "user-avatar", "user-button", "account-settings", "change-password",
	"active-sessions", "linked-accounts", "security-settings", "organization-switcher",
	"organization-list", "create-organization", "organization-members", "organization-invitations",
	"organization-general", "organization-roles", "can",
]);

const items = fs
	.readdirSync(mirror)
	.filter((file) => file.endsWith(".json") && file !== "registry.json")
	.map((file) => JSON.parse(fs.readFileSync(path.join(mirror, file), "utf8")))
	.filter((item) => item?.name && Array.isArray(item.files) && item.files.length > 0);

const known = new Set(items.map((item) => item.name));
fs.mkdirSync(outDir, { recursive: true });

// remove pages for items that no longer exist
for (const file of fs.readdirSync(outDir)) {
	// keep the index; it is written by hand, not by this script
	if (file === "index.mdx") continue;
	if (file.endsWith(".mdx") && !known.has(file.replace(/\.mdx$/, ""))) {
		fs.unlinkSync(path.join(outDir, file));
	}
}

const title = (name) =>
	name
		.split("-")
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

const fence = (source) => {
	const longest = Math.max(...[...source.matchAll(/`+/g)].map((match) => match[0].length), 0);
	const ticks = "`".repeat(Math.max(3, longest + 1));
	return `${ticks}tsx\n${source.trim()}\n${ticks}`;
};

let written = 0;
for (const item of items) {
	let sourcePath = path.join(sources, `${item.name}.tsx`);
	if (!fs.existsSync(sourcePath)) sourcePath = path.join(root, "components/ui", `${item.name}.tsx`);
	if (!fs.existsSync(sourcePath)) sourcePath = path.join(root, "components", `${item.name}.tsx`);
	if (!fs.existsSync(sourcePath)) continue;
	const source = fs.readFileSync(sourcePath, "utf8").replace(/^"use client";\n\n/, "");

	const preview = LIVE.has(item.name)
		? `<Tabs items={["Preview", "Code"]}>\n<Tab value="Preview">\n<div className="oa-preview">\n<Live name="${item.name}" />\n</div>\n</Tab>\n<Tab value="Code">\n${fence(source)}\n</Tab>\n</Tabs>`
		: `${fence(source)}`;

	const usage = `\`\`\`tsx\nimport { ${source.match(/export function (\w+)/)?.[1] ?? "Component"} } from "@/components/auth/${item.name}";\n\n<${source.match(/export function (\w+)/)?.[1] ?? "Component"} />\n\`\`\``;

	const body = `---
title: ${title(item.name)}
description: ${(item.description ?? "").replace(/"/g, '\\"')}
---

${preview}

## Installation

\`\`\`bash
npx shadcn@latest add https://auth.example.com/r/${item.name}.json
\`\`\`

${item.files.length} files. Add the runtime packages with your package manager:

\`\`\`bash
${(item.dependencies ?? []).length ? `pnpm add ${(item.dependencies ?? []).join(" ")}` : "# no runtime dependencies beyond React"}
\`\`\`

## Usage

${usage}

## Props

<ComponentProps name="${item.name}" />
`;

	fs.writeFileSync(path.join(outDir, `${item.name}.mdx`), body);
	written += 1;
}

// sidebar order and section titles
const writtenNames = fs.readdirSync(outDir).filter((f) => f.endsWith(".mdx") && f !== "index.mdx").map((f) => f.replace(/\.mdx$/, ""));
const meta = { title: "Components", pages: ["index", ...GROUPS.flatMap(([, names]) => names.filter((name) => writtenNames.includes(name)))] };
fs.writeFileSync(path.join(outDir, "meta.json"), `${JSON.stringify(meta, null, "\t")}\n`);

console.log(`component pages: ${written} written, ${meta.pages.length} in the sidebar`);
