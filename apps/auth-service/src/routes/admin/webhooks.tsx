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

export const Route = createFileRoute("/admin/webhooks")({
	component: WebhooksPage,
});

interface Endpoint {
	id: string;
	url: string;
	secret: string;
	events: string[];
	description: string | null;
	active: boolean;
	created_at: string;
	last_status: number | null;
	last_attempt_at: string | null;
}

interface Delivery {
	id: string;
	endpoint_id: string;
	url: string;
	event: string;
	status: "pending" | "delivered" | "failed";
	attempts: number;
	response_status: number | null;
	error: string | null;
	created_at: string;
	next_attempt_at: string;
}

interface WebhookState {
	endpoints: Endpoint[];
	deliveries: Delivery[];
	events: string[];
}

function statusVariant(status: Delivery["status"]) {
	if (status === "delivered") return "default" as const;
	if (status === "failed") return "destructive" as const;
	return "secondary" as const;
}

function WebhooksPage() {
	const { data, loading, error, reload } =
		useAdminData<WebhookState>("/webhooks");
	const [url, setUrl] = useState("");
	const [description, setDescription] = useState("");
	const [selected, setSelected] = useState<string[]>([]);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

	const events = data?.events ?? [];

	function toggle(event: string) {
		setSelected((current) =>
			current.includes(event)
				? current.filter((item) => item !== event)
				: [...current, event],
		);
	}

	async function create(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setMessage(null);
		try {
			const created = await adminApi<Endpoint>("/webhooks", {
				method: "POST",
				json: { url, events: selected, description },
			});
			setRevealedSecret(created.secret);
			setUrl("");
			setDescription("");
			setSelected([]);
			setMessage(
				"Endpoint created. Copy the secret now, it is not shown again in the list.",
			);
			reload();
		} catch (cause) {
			setMessage(
				cause instanceof Error ? cause.message : "could not create endpoint",
			);
		} finally {
			setBusy(false);
		}
	}

	async function act(id: string, action: string) {
		setBusy(true);
		try {
			await adminApi(`/webhooks/${id}/${action}`, { method: "POST", json: {} });
			reload();
		} finally {
			setBusy(false);
		}
	}

	async function replay(id: string) {
		setBusy(true);
		try {
			await adminApi(`/deliveries/${id}/replay`, { method: "POST", json: {} });
			reload();
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
			<header className="flex flex-col gap-1">
				<h1 className="font-semibold text-xl tracking-tight">Webhooks</h1>
				<p className="text-muted-foreground text-sm">
					Signed POSTs to your application when an account, session or
					organization changes. Retries with backoff, six attempts in total,
					then the delivery is marked failed.
				</p>
			</header>

			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			{message ? (
				<Alert>
					<AlertDescription>{message}</AlertDescription>
				</Alert>
			) : null}
			{revealedSecret ? (
				<Alert>
					<AlertDescription className="font-mono text-xs break-all">
						Signing secret: {revealedSecret}
					</AlertDescription>
				</Alert>
			) : null}

			<section className="rounded-lg border">
				<div className="border-b px-4 py-3">
					<h2 className="font-medium text-sm">Endpoints</h2>
				</div>
				{loading && !data ? (
					<div className="flex flex-col gap-2 p-4">
						<Skeleton className="h-8" />
						<Skeleton className="h-8" />
					</div>
				) : data?.endpoints.length ? (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>URL</TableHead>
								<TableHead>Events</TableHead>
								<TableHead>Last response</TableHead>
								<TableHead className="text-right">Actions</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{data.endpoints.map((endpoint) => (
								<TableRow key={endpoint.id}>
									<TableCell className="max-w-[22rem]">
										<div className="font-mono text-xs break-all">
											{endpoint.url}
										</div>
										<div className="text-muted-foreground text-xs">
											{endpoint.description ?? "no description"} · added{" "}
											{formatDate(endpoint.created_at)}
										</div>
									</TableCell>
									<TableCell className="text-xs">
										{endpoint.events.length
											? endpoint.events.join(", ")
											: "all events"}
									</TableCell>
									<TableCell className="text-xs">
										{endpoint.last_status === null ? (
											<span className="text-muted-foreground">
												never called
											</span>
										) : (
											<Badge
												variant={
													endpoint.last_status < 300 ? "default" : "destructive"
												}
											>
												{endpoint.last_status}
											</Badge>
										)}
									</TableCell>
									<TableCell className="text-right">
										<div className="flex justify-end gap-1">
											<Button
												size="sm"
												variant="outline"
												disabled={busy}
												onClick={() => act(endpoint.id, "test")}
											>
												Send test
											</Button>
											<Button
												size="sm"
												variant="outline"
												disabled={busy}
												onClick={() =>
													act(
														endpoint.id,
														endpoint.active ? "disable" : "enable",
													)
												}
											>
												{endpoint.active ? "Disable" : "Enable"}
											</Button>
											<Button
												size="sm"
												variant="destructive"
												disabled={busy}
												onClick={() => act(endpoint.id, "delete")}
											>
												Delete
											</Button>
										</div>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				) : (
					<p className="p-4 text-muted-foreground text-sm">
						No endpoints yet. Your application sees nothing until one exists.
					</p>
				)}
			</section>

			<section className="rounded-lg border p-4">
				<h2 className="mb-3 font-medium text-sm">Add an endpoint</h2>
				<form className="flex flex-col gap-3" onSubmit={create}>
					<div className="grid gap-1.5">
						<Label htmlFor="url">Endpoint URL</Label>
						<Input
							id="url"
							placeholder="https://app.example.com/api/webhooks/ownauth"
							value={url}
							onChange={(event) => setUrl(event.target.value)}
							required
						/>
					</div>
					<div className="grid gap-1.5">
						<Label htmlFor="description">Description</Label>
						<Input
							id="description"
							placeholder="Production app"
							value={description}
							onChange={(event) => setDescription(event.target.value)}
						/>
					</div>
					<div className="grid gap-2">
						<Label>Events</Label>
						<div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
							{events.map((event) => (
								<label key={event} className="flex items-center gap-2 text-xs">
									<input
										type="checkbox"
										checked={selected.includes(event)}
										onChange={() => toggle(event)}
										className="size-3.5 accent-foreground"
									/>
									<code>{event}</code>
								</label>
							))}
						</div>
						<p className="text-muted-foreground text-xs">
							Nothing selected means every event.
						</p>
					</div>
					<Button type="submit" disabled={busy} className="w-fit">
						Create endpoint
					</Button>
				</form>
			</section>

			<section className="rounded-lg border">
				<div className="flex items-center justify-between border-b px-4 py-3">
					<h2 className="font-medium text-sm">Recent deliveries</h2>
					<Button size="sm" variant="ghost" onClick={reload} disabled={busy}>
						Refresh
					</Button>
				</div>
				{data?.deliveries.length ? (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Event</TableHead>
								<TableHead>Endpoint</TableHead>
								<TableHead>Status</TableHead>
								<TableHead>Attempts</TableHead>
								<TableHead>When</TableHead>
								<TableHead className="text-right">Replay</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{data.deliveries.map((delivery) => (
								<TableRow key={delivery.id}>
									<TableCell className="font-mono text-xs">
										{delivery.event}
									</TableCell>
									<TableCell className="max-w-[16rem] truncate font-mono text-xs">
										{delivery.url}
									</TableCell>
									<TableCell>
										<Badge variant={statusVariant(delivery.status)}>
											{delivery.status}
											{delivery.response_status
												? ` ${delivery.response_status}`
												: ""}
										</Badge>
										{delivery.error ? (
											<div className="text-muted-foreground text-xs">
												{delivery.error}
											</div>
										) : null}
									</TableCell>
									<TableCell className="text-xs">{delivery.attempts}</TableCell>
									<TableCell className="text-xs">
										{formatDate(delivery.created_at)}
									</TableCell>
									<TableCell className="text-right">
										<Button
											size="sm"
											variant="outline"
											disabled={busy}
											onClick={() => replay(delivery.id)}
										>
											Replay
										</Button>
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				) : (
					<p className="p-4 text-muted-foreground text-sm">
						Nothing delivered yet.
					</p>
				)}
			</section>
		</div>
	);
}
