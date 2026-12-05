import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/metrics")({
	component: MetricsPage,
});

interface Snapshot {
	generatedAt: string;
	users: { total: number; verified: number; banned: number; admins: number };
	sessions: { total: number; active: number };
	organizations: { total: number; members: number; invitationsPending: number };
	apiKeys: { enabled: number };
	webhooks: {
		endpoints: number;
		activeEndpoints: number;
		delivered24h: number;
		failed24h: number;
		pending: number;
	};
	audit: { events24h: number };
	database: { latencyMs: number };
}

function Stat({
	label,
	value,
	hint,
}: {
	label: string;
	value: number;
	hint?: string;
}) {
	return (
		<div className="rounded-lg border border-border p-4">
			<p className="text-muted-foreground text-xs uppercase tracking-wide">
				{label}
			</p>
			<p className="font-semibold text-2xl tabular-nums">
				{value.toLocaleString()}
			</p>
			{hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
		</div>
	);
}

function MetricsPage() {
	const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const response = await fetch("/api/metrics", { credentials: "include" });
			if (!response.ok) {
				setError(`Could not read metrics (${response.status})`);
				return;
			}
			setSnapshot((await response.json()) as Snapshot);
			setError(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause));
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;

	if (!snapshot) {
		return (
			<div className="grid grid-cols-2 gap-4 p-6 md:grid-cols-4">
				{["a", "b", "c", "d", "e", "f", "g", "h"].map((slot) => (
					<Skeleton key={slot} className="h-24 w-full" />
				))}
			</div>
		);
	}

	const failing = snapshot.webhooks.failed24h > 0;

	return (
		<div className="space-y-6 p-6">
			<header className="flex items-start justify-between gap-4">
				<div>
					<h1 className="font-semibold text-lg">Metrics</h1>
					<p className="text-muted-foreground text-sm">
						Counts for this instance. No addresses, no ids. Generated{" "}
						{new Date(snapshot.generatedAt).toLocaleTimeString()}.
					</p>
				</div>
				<div className="flex gap-2">
					<Button size="sm" variant="outline" onClick={() => void load()}>
						Refresh
					</Button>
					<Button asChild size="sm" variant="outline">
						<a
							href="/api/metrics?format=prometheus"
							target="_blank"
							rel="noreferrer"
						>
							Prometheus
						</a>
					</Button>
				</div>
			</header>

			<section className="space-y-3">
				<h2 className="font-medium text-sm">Accounts</h2>
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Stat label="Users" value={snapshot.users.total} />
					<Stat label="Verified" value={snapshot.users.verified} />
					<Stat label="Banned" value={snapshot.users.banned} />
					<Stat label="Admins" value={snapshot.users.admins} />
				</div>
			</section>

			<section className="space-y-3">
				<h2 className="font-medium text-sm">Sessions and organizations</h2>
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Stat label="Sessions" value={snapshot.sessions.total} />
					<Stat label="Active sessions" value={snapshot.sessions.active} />
					<Stat
						label="Organizations"
						value={snapshot.organizations.total}
						hint={`${snapshot.organizations.members} memberships`}
					/>
					<Stat
						label="Pending invites"
						value={snapshot.organizations.invitationsPending}
					/>
				</div>
			</section>

			<section className="space-y-3">
				<h2 className="font-medium text-sm">Deliveries</h2>
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Stat
						label="Webhook endpoints"
						value={snapshot.webhooks.endpoints}
						hint={`${snapshot.webhooks.activeEndpoints} active`}
					/>
					<Stat label="Delivered 24h" value={snapshot.webhooks.delivered24h} />
					<Stat label="Failed 24h" value={snapshot.webhooks.failed24h} />
					<Stat label="Queued" value={snapshot.webhooks.pending} />
				</div>
				{failing ? (
					<p className="text-sm text-destructive">
						{snapshot.webhooks.failed24h} deliveries gave up in the last 24
						hours. Check the Webhooks page for the response bodies.
					</p>
				) : null}
			</section>

			<section className="space-y-3">
				<h2 className="font-medium text-sm">Instance</h2>
				<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
					<Stat
						label="API keys"
						value={snapshot.apiKeys.enabled}
						hint="enabled"
					/>
					<Stat label="Audit events 24h" value={snapshot.audit.events24h} />
					<Stat
						label="Database"
						value={snapshot.database.latencyMs}
						hint="ms per snapshot"
					/>
				</div>
			</section>

			<section className="space-y-2 rounded-lg border border-border p-4">
				<h2 className="font-medium text-sm">Scrape it</h2>
				<p className="text-muted-foreground text-sm">
					Set <code className="text-xs">METRICS_TOKEN</code> on the service,
					then point your collector at this with{" "}
					<code className="text-xs">format=prometheus</code>.
				</p>
				<pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
					{`scrape_configs:
  - job_name: ownauth
    metrics_path: /api/metrics
    params:
      format: ["prometheus"]
    authorization:
      credentials: $METRICS_TOKEN
    static_configs:
      - targets: ["${typeof window === "undefined" ? "auth.example.com" : window.location.host}"]`}
				</pre>
			</section>
		</div>
	);
}
