import "./global.css";
import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";

export const metadata: Metadata = {
	metadataBase: new URL("https://ownauth.tariqjandaly.com"),
	title: { default: "ownauth", template: "%s · ownauth" },
	description: "Self-hosted authentication you own, with the ergonomics of Clerk.",
	icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }, { url: "/favicon-32.png", sizes: "32x32" }], apple: "/apple-touch-icon.png" },
	openGraph: { images: "/og.png" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className="flex min-h-dvh flex-col">
				<RootProvider
					theme={{ defaultTheme: "dark", attribute: "class", enableSystem: false, disableTransitionOnChange: true }}
				>
					{children}
				</RootProvider>
			</body>
		</html>
	);
}
