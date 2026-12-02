import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
	title: "ownauth example app",
	description: "A Next.js app whose auth is a self-hosted ownauth instance.",
};

/** Read at build/run time; the components resolve it from the global. */
const authUrl = process.env.NEXT_PUBLIC_OWNAUTH_URL ?? "http://localhost:3100";

export default function RootLayout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en">
			<head>
				{/* Before any client bundle runs: the components read this global. */}
				<script
					{...{ dangerouslySetInnerHTML: { __html: `window.__OWNAUTH_URL__=${JSON.stringify(authUrl)}` } }}
				/>
			</head>
			<body className="antialiased">{children}</body>
		</html>
	);
}
