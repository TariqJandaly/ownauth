import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// The components talk to ownauth from the browser, so nothing is proxied here.
	// This app only owns its own pages.
	reactStrictMode: true,
};

export default nextConfig;
