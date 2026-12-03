import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
	site: "https://ownauth.tariqjandaly.com",
	integrations: [
		starlight({
			title: "ownauth",
			description: "Self-hosted authentication you own, with the ergonomics of Clerk.",
			logo: { src: "./src/assets/logo.svg", replacesTitle: false },
			social: [{ icon: "github", label: "GitHub", href: "https://github.com/TariqJandaly/ownauth" }],
			editLink: { baseUrl: "https://github.com/TariqJandaly/ownauth/edit/main/apps/docs/" },
			lastUpdated: true,
			sidebar: [
				{ label: "Start here", items: [{ label: "What ownauth is", slug: "index" }, { label: "Install", slug: "getting-started/install" }, { label: "First run", slug: "getting-started/first-run" }] },
				{ label: "Guides", items: [{ label: "Embedding in your app", slug: "guides/embedding" }, { label: "Organizations and roles", slug: "guides/organizations" }, { label: "Verifying tokens elsewhere", slug: "guides/tokens" }] },
				{ label: "Reference", items: [{ label: "Configuration", slug: "reference/configuration" }, { label: "Components", slug: "reference/components" }, { label: "HTTP API", slug: "reference/api" }, { label: "Console", slug: "reference/console" }] },
				{ label: "Operations", items: [{ label: "Upgrade", slug: "operations/upgrade" }, { label: "Security model", slug: "operations/security" }, { label: "Troubleshooting", slug: "operations/troubleshooting" }] }
			],
		}),
	],
});
