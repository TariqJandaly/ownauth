#!/usr/bin/env node
/**
 * Installs registry items from a running ownauth into this app.
 *
 * The official path is `npx shadcn@latest add <url>/r/<name>.json`, which needs
 * a components.json and the shadcn CLI. This script does the same job with no
 * extra tooling so the example can be reproduced with `node` alone: fetch the
 * item, write its files, report the dependencies to install.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const AUTH = (process.env.OWNAUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
const items = process.argv.slice(2);
if (items.length === 0) items.push("sign-in");

const deps = new Set();

for (const name of items) {
	const url = `${AUTH}/r/${name}.json`;
	const response = await fetch(url);
	if (!response.ok) {
		console.error(`${name}: ${url} -> ${response.status}`);
		process.exitCode = 1;
		continue;
	}

	const item = await response.json();
	for (const dependency of item.dependencies ?? []) deps.add(dependency);

	for (const file of item.files ?? []) {
		const target = join("src", file.path.replace(/^src\//, ""));
		await mkdir(dirname(target), { recursive: true });
		await writeFile(target, file.content, "utf8");
		console.log(`  wrote ${target}`);
	}
	console.log(`${name}: ${item.files?.length ?? 0} files`);
}

if (deps.size) {
	console.log(`\ndependencies: ${[...deps].join(" ")}`);
	console.log("install them with: npm install " + [...deps].join(" "));
}
