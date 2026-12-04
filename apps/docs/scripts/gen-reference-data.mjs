// Builds the data behind /docs/reference/components.
// Sources: the registry mirror (what a user installs) and the installed
// component sources (their prop interfaces). Output: lib/reference-data.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const mirror = path.join(root, "public/r");
const sources = path.join(root, "components/auth");
const out = path.join(root, "lib/reference-data.json");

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

/** Reads `export interface XProps { ... }` and returns its props. */
function readProps(file) {
	const text = fs.readFileSync(file, "utf8");
	const match = text.match(/export interface \w+Props\s*\{([\s\S]*?)\n\}/);
	if (!match) return [];

	const body = match[1];
	const props = [];
	let doc = [];

	for (const raw of body.split("\n")) {
		const line = raw.trim();
		if (line.startsWith("/**") || line.startsWith("*") || line.startsWith("//")) {
			const cleaned = line
				.replace(/\/\*\*/g, "")
				.replace(/\*\//g, "")
				.replace(/^\*+/, "")
				.replace(/^\/\/+/, "")
				.trim();
			if (cleaned) doc.push(cleaned);
			continue;
		}
		const prop = line.match(/^(\w+)(\?)?:\s*(.+?);?$/);
		if (!prop) continue;
		props.push({
			name: prop[1],
			type: prop[3].replace(/;$/, ""),
			required: !prop[2],
			description: doc.join(" ").replace(/\s+/g, " ").trim(),
		});
		doc = [];
	}
	return props;
}

const items = fs
	.readdirSync(mirror)
	.filter((file) => file.endsWith(".json") && file !== "registry.json")
	.map((file) => JSON.parse(fs.readFileSync(path.join(mirror, file), "utf8")))
	.filter((item) => item?.name && Array.isArray(item.files) && item.files.length > 0);

const grouped = new Set(GROUPS.flatMap((group) => group.names));

const byName = new Map(
	items.map((item) => {
		const source = path.join(sources, `${item.name}.tsx`);
		return [
			item.name,
			{
				name: item.name,
				title: item.title ?? item.name,
				description: item.description ?? "",
				files: item.files.length,
				path: `/r/${item.name}.json`,
				dependencies: item.dependencies ?? [],
				props: fs.existsSync(source) ? readProps(source) : [],
			},
		];
	}),
);

const groups = GROUPS.map((group) => ({
	title: group.title,
	blurb: group.blurb,
	items: group.names.map((name) => byName.get(name)).filter(Boolean),
}));

const leftovers = [...byName.values()].filter((item) => !grouped.has(item.name));
if (leftovers.length) {
	groups.push({ title: "Other", blurb: "", items: leftovers });
}

fs.writeFileSync(out, JSON.stringify({ groups, total: byName.size }, null, "\t"));
const withProps = [...byName.values()].filter((item) => item.props.length).length;
console.log(`reference data: ${byName.size} items, ${withProps} with props -> ${path.relative(root, out)}`);
