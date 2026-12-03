import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

export default defineConfig({
	site: "https://ownauth.tariqjandaly.com",
	integrations: [
		starlight({
			title: "ownauth",
			description: "Self-hosted authentication you own, with the ergonomics of Clerk.",
			logo: { src: "./src/assets/logo.svg", replacesTitle: true },
			favicon: "/favicon.svg",
			customCss: ["./src/styles/theme.css"],
			components: {
				Hero: "./src/components/Hero.astro",
				social: [{ icon: "github", label: "GitHub", href: "https://github.com/TariqJandaly/ownauth" }],
			},
			editLink: { baseUrl: "https://github.com/TariqJandaly/ownauth/edit/main/apps/docs/" },
			lastUpdated: true,
			head: [
				// Dark first: Starlight reads this key before its theme bootstrap runs.
				{
					tag: "script",
					content:
						"try{if(!localStorage.getItem('starlight-theme'))localStorage.setItem('starlight-theme','dark')}catch(e){}",
				},
				{ tag: "meta", attrs: { name: "theme-color", content: "#0b0b0c" } },
				{ tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
				{ tag: "meta", attrs: { property: "og:image", content: "https://ownauth.tariqjandaly.com/og.png" } },
				{ tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" } },
			],
			sidebar: [
				{
					label: "Start here",
					items: [
						{ label: "What ownauth is", slug: "index" },
						{ label: "Install", slug: "getting-started/install" },
						{ label: "First run", slug: "getting-started/first-run" },
					],
				},
				{
					label: "Guides",
					items: [
						{ label: "Embedding in your app", slug: "guides/embedding" },
						{ label: "Organizations and roles", slug: "guides/organizations" },
						{ label: "Verifying tokens elsewhere", slug: "guides/tokens" },
					],
				},
				{
					label: "Reference",
					items: [
						{ label: "Configuration", slug: "reference/configuration" },
						{ label: "Components", slug: "reference/components" },
						{ label: "HTTP API", slug: "reference/api" },
						{ label: "Console", slug: "reference/console" },
					],
				},
				{
					label: "Operations",
					items: [
						{ label: "Upgrade", slug: "operations/upgrade" },
						{ label: "Security model", slug: "operations/security" },
						{ label: "Troubleshooting", slug: "operations/troubleshooting" },
					],
				},
			],
		}),
	],
});
