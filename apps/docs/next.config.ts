import { readFileSync } from "node:fs";
import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

// Version of the product, kept in step with the repository by
// scripts/sync-docs-version.mjs (CI fails when it drifts).
function docsVersion(): string {
	try {
		return (JSON.parse(readFileSync(new URL("./lib/version.json", import.meta.url), "utf8")) as {
			version?: string;
		}).version ?? "dev";
	} catch {
		return "dev";
	}
}

const version = docsVersion();

const config: NextConfig = {
	reactStrictMode: true,
	env: { NEXT_PUBLIC_OWNAUTH_VERSION: version },
	output: "standalone",
	// The Starlight site served docs at the root; keep those URLs working.
	async redirects() {
		return [
			...["getting-started", "guides", "reference", "operations"].map((section) => ({
				source: `/${section}/:path*`,
				destination: `/docs/${section}/:path*`,
				permanent: true,
			})),
			// the card grid was replaced by one page per component
			{
				source: "/docs/reference/components",
				destination: "/docs/components",
				permanent: true,
			},
		];
	},
};

export default createMDX()(config);
