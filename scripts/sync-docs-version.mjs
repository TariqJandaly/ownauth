#!/usr/bin/env node
// Keep the docs app's version file in step with the repository version.
//
//   node scripts/sync-docs-version.mjs          # write
//   node scripts/sync-docs-version.mjs --check  # fail if out of date
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const target = path.join(root, "apps/docs/lib/version.json");
const body = `${JSON.stringify({ version }, null, 2)}\n`;
const check = process.argv.includes("--check");

let current = "";
try {
	current = readFileSync(target, "utf8");
} catch {
	current = "";
}

if (check) {
	if (current !== body) {
		console.error(
			`apps/docs/lib/version.json is ${current.trim() || "missing"}, expected ${JSON.stringify({ version })}.`,
		);
		console.error("Run: node scripts/sync-docs-version.mjs");
		process.exit(1);
	}
	console.log(`docs version in sync: ${version}`);
} else {
	writeFileSync(target, body);
	console.log(`docs version set to ${version}`);
}
