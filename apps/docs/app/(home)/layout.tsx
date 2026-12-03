import Link from "next/link";

export default function HomeLayout({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex min-h-dvh flex-col">
			<header className="oa-header">
				<div className="oa-header__inner">
					<Link href="/" className="oa-wordmark" aria-label="ownauth">
						<span className="oa-wordmark__own">own</span>
						<span className="oa-wordmark__auth">auth</span>
					</Link>
					<nav className="oa-nav">
						<Link href="/docs">Docs</Link>
						<Link href="/docs/reference/api">API</Link>
						<a href="https://github.com/TariqJandaly/ownauth" rel="noreferrer">
							GitHub
						</a>
					</nav>
				</div>
			</header>
			<main className="flex-1">{children}</main>
			<footer className="oa-footer">
				<div className="oa-footer__inner">
					<p>ownauth · self-hosted authentication</p>
					<p className="oa-footer__meta">
						<span className="oa-dot" /> no telemetry · MIT · Tariq Jandaly
					</p>
				</div>
			</footer>
		</div>
	);
}
