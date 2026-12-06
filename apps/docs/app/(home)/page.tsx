import Link from "next/link";
import rootPackage from "../../../../package.json";

const VERSION = rootPackage.version;

const SPEC = [
	["API", "/api/auth/*", "accounts, sessions, 2FA, passkeys, organizations, JWKS"],
	["Console", "/admin", "users, bans, audit trail, configuration, operators only"],
	["Screens", "your app", "installed from the registry, on your domain"],
	["Storage", "your Postgres", "no copy, no mirror, no vendor"],
];

const PRINCIPLES = [
	{
		term: "The users stay yours",
		detail:
			"Accounts are rows in your database. Remove this container and the rows are still there. There is no export step, because there is nothing to export.",
	},
	{
		term: "Screens are source files",
		detail:
			"Sign-in, profile and organization pages install into your app. No iframe, no redirect to a vendor domain, no SDK version to keep up with.",
	},
	{
		term: "Checks run server-side",
		detail:
			"A banned account is refused on its next request, not on its next page load. Sessions are revoked in the database you already read from.",
	},
	{
		term: "It refuses to start broken",
		detail:
			"Invalid config stops the boot. A rotated secret stops the boot. The console names the parts of the deployment that are not ready for production.",
	},
];

export default function Home() {
	return (
		<div className="oa-wrap">
			<section className="oa-hero">
				<div className="oa-hero__text">
					<p className="oa-kicker">self-hosted auth, v{VERSION}</p>
					<h1>
						Authentication
						<br />
						<span className="oa-accent">you own.</span>
					</h1>
					<p className="oa-lede">
						Better Auth running on your server, against your Postgres, with an admin console beside
						it. The sign-in screens install into your own app, so your users never leave your domain.
					</p>

					<div className="oa-actions">
						<Link className="oa-btn oa-btn--primary" href="/docs/getting-started/install">
							Install it
						</Link>
						<Link className="oa-btn" href="/docs/guides/embedding">
							Embed the screens
						</Link>
					</div>
				</div>

				<aside className="oa-hero__panel" aria-label="Terminal">
					<div className="oa-terminal">
						<div className="oa-terminal__bar">
							<span className="oa-terminal__dot" />
							<span className="oa-terminal__dot" />
							<span className="oa-terminal__dot" />
							<span className="oa-terminal__title">cleanroom.sh</span>
						</div>
						<pre>
							<code>
								{`$ bash scripts/cleanroom.sh

== clone and install ==
  PASS  container healthy
  PASS  needs setup        {"needsSetup":true}
  PASS  registry item served            200
  PASS  openapi served                  200
  PASS  setup endpoint                  200
  PASS  console reachable               200
  PASS  second setup refused            409
  PASS  organization create             200

  16 passed, 0 failed`}
							</code>
						</pre>
					</div>
					<p className="oa-terminal__note">
						Every release gets installed from scratch, on an empty database, before it ships.
					</p>
				</aside>
			</section>

			<section className="oa-spec" aria-label="What runs where">
				<div className="oa-spec__head">
					<h2>Four surfaces. One is public.</h2>
					<p>This page and the registry beside it are the only things exposed to the internet.</p>
				</div>
				<dl className="oa-spec__rows">
					{SPEC.map(([label, where, what]) => (
						<div key={label} className="oa-spec__row">
							<dt>{label}</dt>
							<dd className="oa-spec__where">{where}</dd>
							<dd className="oa-spec__what">{what}</dd>
						</div>
					))}
				</dl>
			</section>

			<section className="oa-principles" aria-label="Principles">
				{PRINCIPLES.map((item, index) => (
					<article key={item.term}>
						<span className="oa-index">{String(index + 1).padStart(2, "0")}</span>
						<h3>{item.term}</h3>
						<p>{item.detail}</p>
					</article>
				))}
			</section>

			<section className="oa-cta">
				<div>
					<h2>Five minutes, then check it yourself.</h2>
					<p>
						Clone the repo, set three values, run <code>docker compose up -d</code>. Open{" "}
						<code>/setup</code> and the first account becomes the administrator.
					</p>
				</div>
				<Link className="oa-btn oa-btn--primary" href="/docs/getting-started/install">
					Install guide
				</Link>
			</section>
		</div>
	);
}
