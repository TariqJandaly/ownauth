import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Server-side session check: forward the browser's cookies to ownauth and ask
 * who they belong to. No session library, no shared secret.
 */
async function readSession() {
	const authUrl = (process.env.OWNAUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
	const jar = (await cookies()).getAll();
	const cookieHeader = jar.map((c) => `${c.name}=${c.value}`).join("; ");
	if (!cookieHeader) return null;

	const response = await fetch(`${authUrl}/api/auth/get-session`, {
		headers: { cookie: cookieHeader, accept: "application/json" },
		cache: "no-store",
	});
	if (!response.ok) return null;
	const data = await response.json();
	return data?.user ?? null;
}

export default async function ProtectedPage() {
	const user = await readSession();
	if (!user) redirect("/");

	return (
		<main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 p-6">
			<h1 className="font-semibold text-lg">Protected</h1>
			<p className="text-muted-foreground text-sm">
				Rendered on the server. The session was verified by asking ownauth, not by decoding a
				local cookie.
			</p>
			<dl className="grid grid-cols-[110px_1fr] gap-2 rounded-md border p-4 text-sm">
				<dt className="text-muted-foreground">email</dt>
				<dd className="font-mono">{user.email}</dd>
				<dt className="text-muted-foreground">name</dt>
				<dd>{user.name ?? ", "}</dd>
				<dt className="text-muted-foreground">role</dt>
				<dd className="font-mono">{user.role ?? "user"}</dd>
				<dt className="text-muted-foreground">id</dt>
				<dd className="break-all font-mono text-xs">{user.id}</dd>
			</dl>
			<a className="text-xs underline underline-offset-4" href="/">
				Back
			</a>
		</main>
	);
}
