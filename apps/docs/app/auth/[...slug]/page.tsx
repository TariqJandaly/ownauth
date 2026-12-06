import Link from "next/link";
import { notFound } from "next/navigation";

/**
 * The live previews render the real components, and their links point at routes
 * that exist on an installed instance, not on this documentation site. Rather
 * than answer 404 for a link a reader can see, say where those screens live.
 */
export default async function AuthScreenFallback({
	params,
}: {
	params: Promise<{ slug: string[] }>;
}) {
	const { slug } = await params;
	const known = ["sign-in", "sign-up", "forgot-password", "reset-password", "verify-email"];
	const screen = slug.join("/");
	const item = known.find((name) => screen.startsWith(name));

	if (!item) notFound();

	return (
		<main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col justify-center gap-4 px-6 py-24">
			<p className="text-muted-foreground text-sm uppercase tracking-wide">Documentation preview</p>
			<h1 className="font-semibold text-2xl">This screen runs on your instance, not here</h1>
			<p className="text-muted-foreground">
				The preview above is the real <code className="text-sm">{item}</code> component, so its links
				point at routes that only exist once you have installed ownauth and set{" "}
				<code className="text-sm">ui.preview</code>. There is nothing to open on this site.
			</p>
			<p>
				<Link className="underline underline-offset-4" href={`/docs/components/${item}`}>
					Read the {item} documentation
				</Link>
				{" · "}
				<Link className="underline underline-offset-4" href="/docs/getting-started/install">
					Install ownauth
				</Link>
			</p>
		</main>
	);
}
