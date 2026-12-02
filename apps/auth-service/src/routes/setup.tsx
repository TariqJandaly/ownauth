import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readSetupState } from "@/lib/setup-state";

export const Route = createFileRoute("/setup")({
	beforeLoad: async () => {
		const state = await readSetupState();
		// Exists only while the instance has no users.
		if (!state.needsSetup) throw notFound();
		return { state };
	},
	component: SetupPage,
});

function SetupPage() {
	const navigate = useNavigate();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	async function submit(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const response = await fetch("/api/setup", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ name, email, password }),
				credentials: "include",
			});
			const body = (await response.json()) as { error?: string };
			if (!response.ok)
				throw new Error(body.error ?? "Could not create the administrator");
			await navigate({ to: "/admin" });
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="flex min-h-dvh items-center justify-center bg-muted/30 p-6">
			<Card className="w-full max-w-sm">
				<CardHeader>
					<CardTitle className="text-base">First run</CardTitle>
					<CardDescription>
						This instance has no accounts. The first one becomes the
						administrator and closes this page for good.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form className="flex flex-col gap-3" onSubmit={submit}>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="setup-name">Name</Label>
							<Input
								id="setup-name"
								value={name}
								onChange={(event) => setName(event.target.value)}
								placeholder="Administrator"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="setup-email">Email</Label>
							<Input
								id="setup-email"
								type="email"
								value={email}
								onChange={(event) => setEmail(event.target.value)}
								required
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="setup-password">Password</Label>
							<Input
								id="setup-password"
								type="password"
								value={password}
								onChange={(event) => setPassword(event.target.value)}
								required
								minLength={8}
							/>
							<p className="text-muted-foreground text-xs">
								At least 8 characters.
							</p>
						</div>
						{error ? (
							<Alert variant="destructive">
								<AlertDescription>{error}</AlertDescription>
							</Alert>
						) : null}
						<Button type="submit" disabled={busy}>
							{busy ? "Creating…" : "Create administrator"}
						</Button>
					</form>
				</CardContent>
			</Card>
		</main>
	);
}
