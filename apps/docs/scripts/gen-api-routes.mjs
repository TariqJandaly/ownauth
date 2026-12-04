// Generates a route index from the OpenAPI document the service publishes.
// public/openapi.json is refreshed alongside the registry mirror before a release.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const specPath = path.resolve(here, "../public/openapi.json");
const outPath = path.resolve(here, "../content/docs/reference/api-routes.mdx");

if (!fs.existsSync(specPath)) {
	console.error("openapi.json missing; skipping route index");
	process.exit(0);
}

const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const paths = spec.paths ?? {};
const serverUrl = spec.servers?.[0]?.url ?? "/api/auth";
const prefix = (serverUrl.startsWith("http") ? new URL(serverUrl).pathname : serverUrl).replace(/\/$/, "");

const METHOD_ORDER = ["get", "post", "put", "patch", "delete"];

// Better Auth publishes no tags, so group by the resource the path starts with.
const GROUPS = [
	{ title: "Admin", match: /^\/admin\// },
	{ title: "Organizations", match: /^\/organization\// },
	{ title: "API keys", match: /^\/api-key\// },
	{ title: "Passkeys", match: /^\/passkey\// },
	{ title: "Two factor", match: /^\/two-factor\// },
	{ title: "JWKS", match: /^\/jwks/ },
];

const humanize = (value) =>
	value
		// camelCase and kebab-case both become words
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/[-_/]+/g, " ")
		.trim()
		.replace(/^./, (char) => char.toUpperCase());

const groups = new Map();
let rows = 0;

for (const [route, methods] of Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))) {
	const group = GROUPS.find((candidate) => candidate.match.test(route))?.title ?? "Authentication";
	for (const method of METHOD_ORDER) {
		const operation = methods[method];
		if (!operation) continue;
		const summary =
			operation.summary ||
			(operation.description ? operation.description.split("\n")[0] : "") ||
			humanize(operation.operationId || route);
		const safe = String(summary).replace(/\|/g, "\\|").replace(/\{/g, "\\{").replace(/\}/g, "\\}");
		const entry = `| \`${method.toUpperCase()}\` | \`${prefix}${route}\` | ${safe} |`;
		if (!groups.has(group)) groups.set(group, []);
		groups.get(group).push(entry);
		rows += 1;
	}
}

const section = ([title, entries]) =>
	`## ${title}\n\n| Method | Path | Operation |\n|---|---|---|\n${entries.join("\n")}\n`;

const body = `---
title: API routes
description: Every route this instance publishes, generated from its OpenAPI document.
---

The service publishes its own document at \`/api/openapi.json\`. This page is generated from it at build
time, so it describes the release you are running instead of a list someone forgot to update.

${[...groups.entries()].map(section).join("\n")}
${rows} operations across ${Object.keys(paths).length} paths.
`;

fs.writeFileSync(outPath, body);
console.log(`api routes: ${rows} operations, ${Object.keys(paths).length} paths, prefix ${prefix}`);
