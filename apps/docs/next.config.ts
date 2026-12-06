import { readFileSync } from "node:fs";
import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

// One source of truth: the version at the repository root. A build that only
// has this directory mounted falls back to "dev" instead of failing.
function rootVersion(): string {
	try {
		const pkg = JSON.parse(
			readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
		) as { version?: string };
		return pkg.version ?? "dev";
	} catch {
		return "dev";
	}
}

const version = rootVersion();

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
