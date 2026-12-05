import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { adminApi } from "@/lib/admin-client";

export const Route = createFileRoute("/admin/settings")({
	component: SettingsPage,
});

interface Settings {
	branding: { name: string; accent: string; accentDark: string | null };
	ui: { preview: boolean };
	auth: { session: { expiresInHours: number; updateAgeHours: number } };
	email: {
		provider: "console" | "smtp" | "resend";
		from: string | null;
		host: string | null;
		port: number | null;
		templates: Record<
			"verify" | "reset" | "invitation",
			{ subject: string | null; heading: string | null; intro: string | null }
		>;
	};
	organization: {
		allowUserToCreateOrganization: boolean;
		membershipLimit: number | null;
	};
}

function SettingsPage() {
	const [settings, setSettings] = useState<Settings | null>(null);
	const [writable, setWritable] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState<string[] | null>(null);

	useEffect(() => {
		(async () => {
			try {
				const data = await adminApi<{ settings: Settings; writable: boolean }>(
					"/settings",
				);
				setSettings(data.settings);
				setWritable(data.writable);
			} catch (caught) {
				setError(caught instanceof Error ? caught.message : String(caught));
			}
		})();
	}, []);

	async function save(event: React.FormEvent) {
		event.preventDefault();
		if (!settings) return;
		setBusy(true);
		setError(null);
		setSaved(null);
		try {
			const result = await adminApi<{ warnings: string[] }>("/settings", {
				method: "POST",
				json: { patch: settings },
			});
			setSaved(result.warnings);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	if (error && !settings)
		return <p className="p-6 text-destructive text-sm">{error}</p>;
	if (!settings)
		return (
			<div className="p-6">
				<Skeleton className="h-64" />
			</div>
		);

	function patch(next: Partial<Settings>) {
		setSettings((current) => ({ ...(current as Settings), ...next }));
	}

	return (
		<form className="max-w-3xl space-y-6 p-6" onSubmit={save}>
			<header className="flex items-end justify-between gap-4">
				<div>
					<h1 className="font-semibold text-lg">Settings</h1>
					<p className="text-muted-foreground text-sm">
						Edits this instance's config file. Changes apply on restart.
					</p>
				</div>
				<Button type="submit" disabled={busy || !writable}>
					{busy ? "Saving…" : "Save changes"}
				</Button>
			</header>

			{!writable ? (
				<Alert variant="destructive">
					<AlertTitle>This instance cannot write its config file</AlertTitle>
					<AlertDescription>
						Change the volume in docker/compose.yml from <code>:ro</code> to{" "}
						<code>:rw</code> to edit settings from the console. Until then this
						page is a viewer.
					</AlertDescription>
				</Alert>
			) : null}

			{saved ? (
				<Alert>
					<AlertTitle>Saved</AlertTitle>
					<AlertDescription>
						<ul className="list-disc pl-4 text-sm">
							{saved.map((line) => (
								<li key={line}>{line}</li>
							))}
						</ul>
					</AlertDescription>
				</Alert>
			) : null}
			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Branding</CardTitle>
				</CardHeader>
				<CardContent className="grid gap-3 sm:grid-cols-2">
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-name">Name</Label>
						<Input
							id="s-name"
							value={settings.branding.name}
							onChange={(event) =>
								patch({
									branding: { ...settings.branding, name: event.target.value },
								})
							}
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-accent">Accent</Label>
						<Input
							id="s-accent"
							value={settings.branding.accent}
							onChange={(event) =>
								patch({
									branding: {
										...settings.branding,
										accent: event.target.value,
									},
								})
							}
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-accent-dark">Accent (dark)</Label>
						<Input
							id="s-accent-dark"
							value={settings.branding.accentDark ?? ""}
							placeholder="optional"
							onChange={(event) =>
								patch({
									branding: {
										...settings.branding,
										accentDark: event.target.value || null,
									},
								})
							}
						/>
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Sessions</CardTitle>
				</CardHeader>
				<CardContent className="grid gap-3 sm:grid-cols-2">
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-expires">Lifetime (hours)</Label>
						<Input
							id="s-expires"
							type="number"
							value={settings.auth.session.expiresInHours}
							onChange={(event) =>
								patch({
									auth: {
										session: {
											...settings.auth.session,
											expiresInHours: Number(event.target.value),
										},
									},
								})
							}
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-refresh">Refresh after (hours)</Label>
						<Input
							id="s-refresh"
							type="number"
							value={settings.auth.session.updateAgeHours}
							onChange={(event) =>
								patch({
									auth: {
										session: {
											...settings.auth.session,
											updateAgeHours: Number(event.target.value),
										},
									},
								})
							}
						/>
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Email</CardTitle>
				</CardHeader>
				<CardContent className="grid gap-3 sm:grid-cols-2">
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-provider">Provider</Label>
						<select
							id="s-provider"
							className="h-9 rounded-md border border-input bg-background px-2 text-sm"
							value={settings.email.provider}
							onChange={(event) =>
								patch({
									email: {
										...settings.email,
										provider: event.target
											.value as Settings["email"]["provider"],
									},
								})
							}
						>
							<option value="console">console (log only)</option>
							<option value="smtp">smtp</option>
							<option value="resend">resend</option>
						</select>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="s-from">From address</Label>
						<Input
							id="s-from"
							value={settings.email.from ?? ""}
							onChange={(event) =>
								patch({
									email: {
										...settings.email,
										from: event.target.value || null,
									},
								})
							}
						/>
					</div>
					{settings.email.provider === "smtp" ? (
						<>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor="s-host">Host</Label>
								<Input
									id="s-host"
									value={settings.email.host ?? ""}
									onChange={(event) =>
										patch({
											email: {
												...settings.email,
												host: event.target.value || null,
											},
										})
									}
								/>
							</div>
							<div className="flex flex-col gap-1.5">
								<Label htmlFor="s-port">Port</Label>
								<Input
									id="s-port"
									type="number"
									value={settings.email.port ?? ""}
									onChange={(event) =>
										patch({
											email: {
												...settings.email,
												port: event.target.value
													? Number(event.target.value)
													: null,
											},
										})
									}
								/>
							</div>
						</>
					) : null}
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Email copy</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					<p className="text-muted-foreground text-xs">
						The layout, link and plain-text fallback are fixed. Leave a field
						empty to use the default. Placeholders:{" "}
						<code className="text-[11px]">
							{"{name} {url} {org} {inviter} {role} {expires}"}
						</code>
						.
					</p>
					{(
						[
							["verify", "Verification"],
							["reset", "Password reset"],
							["invitation", "Invitation"],
						] as const
					).map(([kind, label]) => (
						<div
							key={kind}
							className="space-y-2 border-border border-t pt-3 first:border-t-0 first:pt-0"
						>
							<div className="flex items-center justify-between gap-2">
								<p className="font-medium text-sm">{label}</p>
								<a
									href={`/api/admin/email-preview?kind=${kind}`}
									target="_blank"
									rel="noreferrer"
									className="text-muted-foreground text-xs underline underline-offset-4 hover:text-foreground"
								>
									Preview
								</a>
							</div>
							<div className="grid gap-2 sm:grid-cols-3">
								{(["subject", "heading", "intro"] as const).map((field) => (
									<div key={field} className="flex flex-col gap-1">
										<Label
											htmlFor={`t-${kind}-${field}`}
											className="text-xs capitalize"
										>
											{field}
										</Label>
										<Input
											id={`t-${kind}-${field}`}
											value={settings.email.templates[kind][field] ?? ""}
											placeholder={
												field === "intro" ? "default sentence" : "default"
											}
											onChange={(event) => {
												const current = settings.email.templates[kind];
												patch({
													email: {
														...settings.email,
														templates: {
															...settings.email.templates,
															[kind]: {
																...current,
																[field]: event.target.value || null,
															},
														},
													},
												});
											}}
										/>
									</div>
								))}
							</div>
						</div>
					))}
					<p className="text-muted-foreground text-xs">
						Preview renders the running process. Save, restart, then open it to
						see the new copy.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Organizations</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3">
					<label className="flex items-center gap-2 text-sm">
						<input
							type="checkbox"
							checked={settings.organization.allowUserToCreateOrganization}
							onChange={(event) =>
								patch({
									organization: {
										...settings.organization,
										allowUserToCreateOrganization: event.target.checked,
									},
								})
							}
						/>
						Allow end users to create organizations
					</label>
					<div className="flex max-w-xs flex-col gap-1.5">
						<Label htmlFor="s-limit">Members per organization</Label>
						<Input
							id="s-limit"
							type="number"
							value={settings.organization.membershipLimit ?? ""}
							placeholder="unlimited"
							onChange={(event) =>
								patch({
									organization: {
										...settings.organization,
										membershipLimit: event.target.value
											? Number(event.target.value)
											: null,
									},
								})
							}
						/>
					</div>
					<p className="text-muted-foreground text-xs">
						The console itself never creates organizations, that is the
						customer's flow, not an administrator's.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Developer surfaces</CardTitle>
				</CardHeader>
				<CardContent className="flex items-center justify-between gap-3">
					<div>
						<p className="text-sm">Preview screens (/auth/*, /profile)</p>
						<p className="text-muted-foreground text-xs">
							Development only. A deployment ships these inside the customer's
							app.
						</p>
					</div>
					<label className="flex items-center gap-2 text-xs">
						<input
							type="checkbox"
							checked={settings.ui.preview}
							onChange={(event) =>
								patch({ ui: { preview: event.target.checked } })
							}
						/>
						{settings.ui.preview ? "on" : "off"}
					</label>
				</CardContent>
			</Card>

			<div className="flex items-center gap-2">
				<Button type="submit" disabled={busy || !writable}>
					{busy ? "Saving…" : "Save changes"}
				</Button>
				<Badge variant="outline">restart required</Badge>
			</div>
		</form>
	);
}
