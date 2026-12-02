import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/")({
	head: () => ({ meta: [{ title: "ownauth" }] }),
	component: Home,
});

function Home() {
	return (
		<main className="min-h-dvh bg-muted/30 px-4 py-16">
			<div className="mx-auto flex max-w-3xl flex-col gap-8">
				<header className="flex flex-col gap-3">
					<div className="flex items-center gap-2">
						<h1 className="text-3xl font-semibold tracking-tight">ownauth</h1>
						<Badge variant="secondary">M6</Badge>
					</div>
					<p className="text-muted-foreground">
						Self-hosted auth backend and admin console. Your users sign in on
						your site; this instance holds the accounts.
					</p>
				</header>

				<Separator />

				<div className="grid gap-4 sm:grid-cols-2">
					<Card className="sm:col-span-2">
						<CardHeader>
							<CardTitle className="text-base">Admin console</CardTitle>
							<CardDescription>
								Users, sessions, bans, impersonation, the audit trail, and what
								this instance resolved for origins and cookies.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<Button asChild size="sm">
								<a href="/admin">Open console</a>
							</Button>
						</CardContent>
					</Card>

					<Card className="sm:col-span-2">
						<CardHeader>
							<CardTitle className="text-base">Organizations</CardTitle>
							<CardDescription>
								Workspaces, members, invitations, and runtime roles. The
								permission vocabulary is config; roles are created at runtime
								and enforced by the API.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-wrap gap-2">
							<Button asChild size="sm">
								<a href="/org">Open organizations</a>
							</Button>
							<Button asChild size="sm" variant="outline">
								<a href="/r/organization-members.json">Registry item</a>
							</Button>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="text-base">
								Auth screens{" "}
								<span className="text-muted-foreground text-xs">(preview)</span>
							</CardTitle>
							<CardDescription>
								Sign in, sign up, reset, verify, 2FA.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-wrap gap-2">
							<Button asChild size="sm">
								<a href="/auth/sign-in">Sign in</a>
							</Button>
							<Button asChild size="sm" variant="outline">
								<a href="/auth/sign-up">Sign up</a>
							</Button>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="text-base">Component showcase</CardTitle>
							<CardDescription>
								Every registry component on one page.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<Button asChild size="sm" variant="outline">
								<a href="/showcase">Open showcase</a>
							</Button>
						</CardContent>
					</Card>
				</div>

				<footer className="flex flex-wrap gap-4 text-sm text-muted-foreground">
					<a className="underline underline-offset-4" href="/api/health">
						Service health
					</a>
					<a className="underline underline-offset-4" href="/showcase">
						Components
					</a>
					<a className="underline underline-offset-4" href="/org">
						Organizations
					</a>
				</footer>
			</div>
		</main>
	);
}
