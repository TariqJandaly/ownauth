import { createFileRoute } from "@tanstack/react-router";
import { formatDate } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/events")({
	component: EventsPage,
});

interface EventRow {
	id: string;
	actorId: string | null;
	actorEmail: string | null;
	action: string;
	targetType: string | null;
	targetId: string | null;
	metadata: Record<string, unknown>;
	createdAt: string;
}

function EventsPage() {
	const { data, loading, error } = useAdminData<EventRow[]>("/events");

	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;

	return (
		<div className="space-y-4 p-6">
			<header className="flex items-start justify-between gap-4">
				<div>
					<h1 className="font-semibold text-lg">Events</h1>
					<p className="text-muted-foreground text-sm">
						Every admin mutation, with actor, target, and outcome.
					</p>
				</div>
				<Button asChild size="sm" variant="outline">
					<a href="/api/admin/events/export" download>
						Export CSV
					</a>
				</Button>
			</header>

			{loading && !data ? (
				<Skeleton className="h-64" />
			) : (
				<div className="rounded-md border bg-background">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>When</TableHead>
								<TableHead>Action</TableHead>
								<TableHead>Actor</TableHead>
								<TableHead>Target</TableHead>
								<TableHead>Result</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{(data ?? []).map((event) => (
								<TableRow key={event.id}>
									<TableCell className="whitespace-nowrap text-xs">
										{formatDate(event.createdAt)}
									</TableCell>
									<TableCell className="font-mono text-xs">
										{event.action}
									</TableCell>
									<TableCell className="text-xs">
										{event.actorEmail ?? event.actorId ?? ", "}
									</TableCell>
									<TableCell className="max-w-[220px] truncate font-mono text-xs">
										{event.targetId ?? ", "}
									</TableCell>
									<TableCell>
										<Badge
											variant={
												event.metadata?.ok === false
													? "destructive"
													: "secondary"
											}
										>
											{event.metadata?.ok === false ? "failed" : "ok"}
										</Badge>
									</TableCell>
								</TableRow>
							))}
							{(data ?? []).length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={5}
										className="text-muted-foreground text-sm"
									>
										Nothing recorded yet.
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
