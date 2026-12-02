"use client";

import { SignIn } from "@/components/auth/sign-in";
import { AuthProvider } from "@/components/auth/auth-provider";
import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Home() {
	const router = useRouter();

	return (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-muted/30 p-6">
			<div className="text-center">
				<h1 className="font-semibold text-lg">Customer app</h1>
				<p className="text-muted-foreground text-sm">
					This page is not ownauth. The form below was installed from its registry and talks
					to a self-hosted instance.
				</p>
			</div>

			<AuthProvider
				client={authClient}
				redirectTo="/protected"
				onSuccess={() => router.push("/protected")}
			>
				<SignIn />
			</AuthProvider>

			<Link className="text-muted-foreground text-xs underline underline-offset-4" href="/protected">
				/protected — a server-guarded page
			</Link>
		</main>
	);
}
