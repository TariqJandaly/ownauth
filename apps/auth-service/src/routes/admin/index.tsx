import { createFileRoute } from "@tanstack/react-router";
import { formatDate, relative } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/")({
	component: Overview,
});

interface OverviewData {
	users: number;
	banned: number;
	verified: number;
	activeSessions: number;
	organizations: number;
	signups7d: number;
	events24h: number;
	series: Array<{ day: string; signups: number }>;
	health: {
		status: string;
		version: string;
		uptimeSeconds: number;
		database: { ok: boolean; latencyMs: number | null; schema?: string };
	};
	recent: Array<{
		id: string;
		action: string;
		actorEmail: string | null;
		createdAt: string;
		metadata: Record<string, unknown>;
	}>;
	suspended: Array<{
		id: string;
		action: string;
		actorEmail: string | null;
		createdAt: string;
	}>;
}

function Metric({
	label,
	value,
	hint,
}: {
	label: string;
	value: string | number;
	hint?: string;
}) {
	return (
		<Card>
			<CardContent className="pt-4">
				<p className="text-[11px] text-muted-foreground uppercase tracking-wider">
					{label}
				</p>
				<p className="mt-1 font-semibold text-2xl tabular-nums">{value}</p>
				{hint ? (
					<p className="text-muted-foreground text-[11px]">{hint}</p>
				) : null}
			</CardContent>
		</Card>
	);
}

const SKELETON_SLOTS = [
	"stat-1",
	"stat-2",
	"stat-3",
	"stat-4",
	"stat-5",
	"stat-6",
];

function Overview() {
	const { data, loading, error } = useAdminData<OverviewData>("");
	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;
	if (loading && !data) {
		return (
			<div className="grid gap-4 p-6 sm:grid-cols-3 lg:grid-cols-6">
				{SKELETON_SLOTS.map((slot) => (
					<Skeleton key={slot} className="h-24" />
				))}
			</div>
		);
	}
	if (!data) return null;

	const peak = Math.max(1, ...data.series.map((point) => point.signups));

	return (
		<div className="space-y-6 p-6">
			<div className="flex items-end justify-between">
				<div>
					<h1 className="font-semibold text-lg">Overview</h1>
					<p className="text-muted-foreground text-sm">
						This instance: {data.health.version} ·{" "}
						{Math.round(data.health.uptimeSeconds / 60)}m uptime
					</p>
				</div>
				<Badge
					variant={data.health.status === "ok" ? "secondary" : "destructive"}
				>
					{data.health.status}
				</Badge>
			</div>

			<div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
				<Metric
					label="Users"
					value={data.users}
					hint={`${data.signups7d} this week`}
				/>
				<Metric
					label="Verified"
					value={data.verified}
					hint={`${data.users - data.verified} pending`}
				/>
				<Metric label="Banned" value={data.banned} />
				<Metric label="Sessions" value={data.activeSessions} />
				<Metric label="Orgs" value={data.organizations} />
				<Metric
					label="DB"
					value={`${data.health.database.latencyMs ?? ", "}ms`}
					hint={data.health.database.schema}
				/>
			</div>

			<div className="grid gap-4 lg:grid-cols-2">
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Signups, last 14 days</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="flex h-28 items-end gap-1">
							{data.series.map((point) => (
								<div key={point.day} className="group relative flex-1">
									<div
										className="w-full rounded-sm bg-primary/80"
										style={{
											height: `${Math.max(2, (point.signups / peak) * 100)}%`,
										}}
										title={`${point.day}: ${point.signups}`}
									/>
								</div>
							))}
						</div>
						<div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
							<span>{data.series[0]?.day}</span>
							<span>{data.series.at(-1)?.day}</span>
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Recent activity</CardTitle>
					</CardHeader>
					<CardContent className="space-y-1.5">
						{data.recent.slice(0, 6).map((event) => (
							<div
								key={event.id}
								className="flex items-center justify-between gap-2 text-xs"
							>
								<span className="font-mono">{event.action}</span>
								<span className="text-muted-foreground">
									{event.actorEmail ?? "system"} · {relative(event.createdAt)}
								</span>
							</div>
						))}
						{data.recent.length === 0 ? (
							<p className="text-muted-foreground text-xs">Nothing yet.</p>
						) : null}
					</CardContent>
				</Card>
			</div>

			{data.suspended.length > 0 ? (
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Failed admin actions</CardTitle>
					</CardHeader>
					<CardContent className="space-y-1.5">
						{data.suspended.map((event) => (
							<div
								key={event.id}
								className="flex items-center justify-between gap-2 text-xs"
							>
								<span className="font-mono">{event.action}</span>
								<span className="text-destructive">
									{formatDate(event.createdAt)}
								</span>
							</div>
						))}
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
