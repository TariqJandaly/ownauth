import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const config: NextConfig = {
	reactStrictMode: true,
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
