import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: (
				<span className="oa-wordmark">
					<span className="oa-wordmark__own">own</span>
					<span className="oa-wordmark__auth">auth</span>
				</span>
			),
		},
		links: [
			{ text: "Docs", url: "/docs" },
			{ text: "Registry", url: "/docs/reference/components" },
			{ text: "GitHub", url: "https://github.com/TariqJandaly/ownauth", external: true },
		],
		githubUrl: "https://github.com/TariqJandaly/ownauth",
	};
}
