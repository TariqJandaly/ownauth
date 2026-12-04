#!/usr/bin/env node
/**
 * Captures the screenshots used by /docs/reference/components.
 *
 * Requires a running ownauth instance with demo data and playwright-core:
 *   npm i -g playwright-core        # or: npm i playwright-core --no-save
 *   CHROME=/root/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome \
 *   BASE_URL=http://127.0.0.1:3100 \
 *   OWN_AUTH_EMAIL=admin@example.com OWN_AUTH_PASSWORD=... \
 *   node scripts/capture-previews.cjs
 *
 * Output: public/previews/<name>.webp. The generator picks them up on the next build.
 * Re-run this after a component's markup changes, or the screenshots will show the old one.
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const EXEC = process.env.CHROME;
const OUT = process.env.OUT ?? "/tmp/ownauth-previews";
const EMAIL = process.env.OWN_AUTH_EMAIL;
const PASSWORD = process.env.OWN_AUTH_PASSWORD;

const PAGES = [
	["page-sign-in", "/auth/sign-in", false],
	["page-sign-up", "/auth/sign-up", false],
	["page-forgot-password", "/auth/forgot-password", false],
	["page-profile", "/profile", false],
	["page-organizations", "/org", true],
];

(async () => {
	fs.mkdirSync(OUT, { recursive: true });
	const browser = await chromium.launch({ executablePath: EXEC, args: ["--no-sandbox"] });

	// signed out screens
	const anon = await browser.newContext({
		viewport: { width: 1280, height: 860 },
		deviceScaleFactor: 2,
		colorScheme: "dark",
	});
	const anonPage = await anon.newPage();
	for (const [name, route, fullPage] of PAGES.slice(0, 3)) {
		await anonPage.goto(BASE + route, { waitUntil: "networkidle", timeout: 45000 });
		await anonPage.waitForTimeout(1200);
		await anonPage.screenshot({ path: path.join(OUT, `${name}.png`), fullPage });
		console.log("page", name);
	}
	await anon.close();

	// signed in: components mounted on /showcase, plus the real pages
	const ctx = await browser.newContext({
		viewport: { width: 1400, height: 1000 },
		deviceScaleFactor: 2,
		colorScheme: "dark",
	});
	const login = await ctx.request.post(`${BASE}/api/auth/sign-in/email`, {
		data: { email: EMAIL, password: PASSWORD },
		headers: { Origin: BASE, "content-type": "application/json" },
	});
	if (login.status() !== 200) throw new Error(`sign-in failed: ${login.status()}`);

	const page = await ctx.newPage();
	await page.goto(`${BASE}/showcase`, { waitUntil: "networkidle" });
	await page.waitForTimeout(2000);

	for (const handle of await page.$$("body code")) {
		const name = ((await handle.textContent()) || "").trim();
		if (!/^[a-z][a-z0-9-]+$/.test(name)) continue;
		const container = await handle.evaluateHandle((node) => {
			let element = node.parentElement;
			for (let i = 0; i < 4 && element; i += 1) {
				if (element.className && String(element.className).includes("flex-col")) return element;
				element = element.parentElement;
			}
			return null;
		});
		const element = container.asElement();
		if (!element) continue;
		const box = await element.boundingBox();
		if (!box || box.height < 60) continue;
		await element.screenshot({ path: path.join(OUT, `component-${name}.png`) });
		console.log("component", name);
	}

	for (const [name, route, fullPage] of PAGES.slice(3)) {
		await page.goto(BASE + route, { waitUntil: "networkidle" });
		await page.waitForTimeout(1200);
		await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage });
		console.log("page", name);
	}

	const list = await ctx.request.get(`${BASE}/api/auth/organization/list`, { headers: { Origin: BASE } });
	const orgs = await list.json().catch(() => []);
	if (Array.isArray(orgs) && orgs[0]?.slug) {
		await page.goto(`${BASE}/org/${orgs[0].slug}`, { waitUntil: "networkidle" });
		await page.waitForTimeout(1200);
		await page.screenshot({ path: path.join(OUT, "page-organization.png"), fullPage: true });
		console.log("page page-organization");
	}

	await browser.close();
	console.log(`screenshots in ${OUT}`);
})().catch((error) => {
	console.error("capture failed:", error.message);
	process.exit(1);
});
