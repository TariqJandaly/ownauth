import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { formatDate } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { adminApi } from "@/lib/admin-client";

export const Route = createFileRoute("/admin/api-keys")({
	component: ApiKeysPage,
});

interface KeyRow {
	id: string;
	name: string | null;
	start: string | null;
	prefix: string | null;
	enabled: boolean;
	createdAt: string;
	expiresAt: string | null;
	lastRequest: string | null;
}

function ApiKeysPage() {
	const { data, loading, error, reload } = useAdminData<KeyRow[]>("/api-keys");
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);
	const [created, setCreated] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	async function create(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setMessage(null);
		setCreated(null);
		try {
			const result = await adminApi<{ key: string }>("/api-keys/create", {
				method: "POST",
				json: { name: name || "key" },
			});
			setCreated(result?.key ?? null);
			setName("");
			await reload();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(false);
		}
	}

	async function revoke(id: string) {
		if (
			!window.confirm(
				"Revoke this key? Anything using it stops working immediately.",
			)
		)
			return;
		setBusy(true);
		try {
			await adminApi(`/api-keys/revoke/${id}`, { method: "POST", json: {} });
			await reload();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="space-y-6 p-6">
			<header>
				<h1 className="font-semibold text-lg">API keys</h1>
				<p className="text-muted-foreground text-sm">
					Server-side credentials for this instance. The key is shown once, at
					creation.
				</p>
			</header>

			{created ? (
				<Alert>
					<AlertDescription>
						<p className="mb-1 font-medium text-sm">
							Copy this now — it is not shown again
						</p>
						<code className="block break-all rounded bg-muted p-2 font-mono text-xs">
							{created}
						</code>
					</AlertDescription>
				</Alert>
			) : null}
			{message ? <p className="text-destructive text-sm">{message}</p> : null}

			<form className="flex flex-wrap items-end gap-2" onSubmit={create}>
				<div className="flex flex-col gap-1.5">
					<Label htmlFor="key-name">Name</Label>
					<Input
						id="key-name"
						value={name}
						onChange={(event) => setName(event.target.value)}
						placeholder="ci-deploy"
						className="w-56"
					/>
				</div>
				<Button type="submit" disabled={busy}>
					{busy ? "Creating…" : "Create key"}
				</Button>
			</form>

			{error ? <p className="text-destructive text-sm">{error}</p> : null}
			{loading && !data ? (
				<Skeleton className="h-40" />
			) : (
				<div className="rounded-md border bg-background">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Name</TableHead>
								<TableHead>Key</TableHead>
								<TableHead>Created</TableHead>
								<TableHead>Last used</TableHead>
								<TableHead>State</TableHead>
								<TableHead />
							</TableRow>
						</TableHeader>
						<TableBody>
							{(data ?? []).map((key) => (
								<TableRow key={key.id}>
									<TableCell className="text-sm">{key.name ?? "—"}</TableCell>
									<TableCell className="font-mono text-xs">
										{key.start ?? key.prefix ?? "…"}
									</TableCell>
									<TableCell className="text-xs">
										{formatDate(key.createdAt)}
									</TableCell>
									<TableCell className="text-xs">
										{key.lastRequest ? formatDate(key.lastRequest) : "never"}
									</TableCell>
									<TableCell>
										<Badge variant={key.enabled ? "secondary" : "outline"}>
											{key.enabled ? "active" : "disabled"}
										</Badge>
									</TableCell>
									<TableCell className="text-right">
										<Button
											size="sm"
											variant="ghost"
											disabled={busy}
											onClick={() => void revoke(key.id)}
										>
											Revoke
										</Button>
									</TableCell>
								</TableRow>
							))}
							{(data ?? []).length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={6}
										className="text-muted-foreground text-sm"
									>
										No keys yet. Create one for a server that calls this
										instance.
									</TableCell>
								</TableRow>
							) : null}
						</TableBody>
					</Table>
				</div>
			)}
		</div>
	);
}
