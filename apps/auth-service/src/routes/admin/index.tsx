import { createFileRoute } from "@tanstack/react-router";
import { formatDate } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/")({
	component: Overview,
});

interface Overview {
	users: number;
	banned: number;
	verified: number;
	activeSessions: number;
	organizations: number;
	signups7d: number;
	events24h: number;
	recent: {
		id: string;
		action: string;
		actorEmail: string | null;
		targetId: string | null;
		createdAt: string;
	}[];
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
		<Card>
			<CardHeader className="pb-2">
				<CardTitle className="font-normal text-muted-foreground text-xs uppercase tracking-wide">
					{label}
				</CardTitle>
			</CardHeader>
			<CardContent>
				<p className="font-semibold text-2xl tabular-nums">{value}</p>
				{hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
			</CardContent>
		</Card>
	);
}

function Overview() {
	const { data, loading, error } = useAdminData<Overview>("");

	if (error) {
		return (
			<p className="p-6 text-destructive text-sm">
				Could not load the overview: {error}
			</p>
		);
	}
	if (loading && !data) {
		return (
			<div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
				{Array.from({ length: 4 }, (_, i) => (
					<Skeleton key={i} className="h-24" />
				))}
			</div>
		);
	}
	if (!data) return null;

	return (
		<div className="space-y-6 p-6">
			<header>
				<h1 className="font-semibold text-lg">Overview</h1>
				<p className="text-muted-foreground text-sm">
					Live counts from the database this instance owns.
				</p>
			</header>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Stat
					label="Users"
					value={data.users}
					hint={`${data.signups7d} in the last 7 days`}
				/>
				<Stat
					label="Verified"
					value={data.verified}
					hint={`${data.users - data.verified} unverified`}
				/>
				<Stat label="Active sessions" value={data.activeSessions} />
				<Stat
					label="Organizations"
					value={data.organizations}
					hint={
						data.organizations === 0 ? "organization plugin only" : undefined
					}
				/>
			</div>

			<Card>
				<CardHeader className="flex flex-row items-center justify-between">
					<CardTitle className="text-sm">Recent admin activity</CardTitle>
					<Badge variant="secondary">{data.events24h} in 24h</Badge>
				</CardHeader>
				<CardContent className="space-y-2">
					{data.recent.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							No admin actions recorded yet. Ban, revoke, or role changes appear
							here with actor and target.
						</p>
					) : (
						data.recent.map((event) => (
							<div
								key={event.id}
								className="flex items-center justify-between border-b py-2 text-sm last:border-0"
							>
								<span className="font-mono text-xs">{event.action}</span>
								<span className="text-muted-foreground text-xs">
									{event.actorEmail ?? "unknown"} ·{" "}
									{formatDate(event.createdAt)}
								</span>
							</div>
						))
					)}
				</CardContent>
			</Card>
		</div>
	);
}
