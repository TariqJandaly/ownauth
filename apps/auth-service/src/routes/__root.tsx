import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { getConfig } from "@/lib/config";
import appCss from "../styles.css?url";

/**
 * Branding is config, not code. Both accents are read on the server and injected
 * as variables: a single hex cannot be readable on a white AND a dark surface.
 */
const readBranding = createServerFn({ method: "GET" }).handler(() => {
	const { config } = getConfig();
	return {
		name: config.branding.name,
		accent: config.branding.accent,
		accentDark: config.branding.accentDark ?? null,
	};
});

export const Route = createRootRoute({
	beforeLoad: async () => ({ branding: await readBranding() }),
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "ownauth" },
		],
		links: [{ rel: "stylesheet", href: appCss }],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	const { branding } = Route.useRouteContext();
	const vars = `:root{--brand:${branding.accent}}${
		branding.accentDark ? `.dark{--brand-dark:${branding.accentDark}}` : ""
	}`;

	return (
		// suppressHydrationWarning: next-themes writes the theme class before hydration
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
				<title>{branding.name}</title>
				<style>{vars}</style>
			</head>
			<body>
				<ThemeProvider>
					<div className="fixed right-4 top-4 z-50">
						<ThemeToggle />
					</div>
					{children}
				</ThemeProvider>
				<Scripts />
			</body>
		</html>
	);
}
