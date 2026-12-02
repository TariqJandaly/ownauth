import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { relative } from "@/components/admin/format";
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
import { adminApi } from "@/lib/admin-client";

export const Route = createFileRoute("/admin/sessions")({
	component: SessionsPage,
});

interface SessionRow {
	id: string;
	userId: string;
	email: string;
	createdAt: string;
	expiresAt: string;
	ipAddress: string | null;
	userAgent: string | null;
	impersonatedBy: string | null;
	active: boolean;
}

function SessionsPage() {
	const { data, loading, error, reload } =
		useAdminData<SessionRow[]>("/sessions");
	const [busy, setBusy] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	const active = (data ?? []).filter((session) => session.active);
	const impersonated = (data ?? []).filter((session) => session.impersonatedBy);

	async function revoke(userId: string, email: string) {
		setBusy(userId);
		setMessage(null);
		try {
			await adminApi(`/users/${userId}/revoke-sessions`, {
				method: "POST",
				json: {},
			});
			setMessage(`Revoked every session for ${email}.`);
			await reload();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(null);
		}
	}

	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;

	return (
		<div className="space-y-4 p-6">
			<header>
				<h1 className="font-semibold text-lg">Sessions</h1>
				<p className="text-muted-foreground text-sm">
					{data ? `${active.length} active of ${data.length} shown` : "loading"}
					{impersonated.length > 0
						? ` · ${impersonated.length} impersonated`
						: ""}
				</p>
			</header>

			{message ? <p className="text-xs">{message}</p> : null}

			{loading && !data ? (
				<Skeleton className="h-64" />
			) : (
				<div className="rounded-md border bg-background">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>User</TableHead>
								<TableHead>Device</TableHead>
								<TableHead>IP</TableHead>
								<TableHead>Started</TableHead>
								<TableHead>Expires</TableHead>
								<TableHead>State</TableHead>
								<TableHead />
							</TableRow>
						</TableHeader>
						<TableBody>
							{(data ?? []).map((session) => (
								<TableRow key={session.id}>
									<TableCell className="text-xs">{session.email}</TableCell>
									<TableCell className="max-w-[260px] truncate text-xs">
										{session.userAgent ?? "unknown"}
									</TableCell>
									<TableCell className="text-xs">
										{session.ipAddress ?? "—"}
									</TableCell>
									<TableCell className="text-xs">
										{relative(session.createdAt)}
									</TableCell>
									<TableCell className="text-xs">
										{relative(session.expiresAt).replace("ago", "")}
									</TableCell>
									<TableCell>
										<div className="flex gap-1">
											<Badge variant={session.active ? "secondary" : "outline"}>
												{session.active ? "active" : "expired"}
											</Badge>
											{session.impersonatedBy ? (
												<Badge variant="destructive">impersonated</Badge>
											) : null}
										</div>
									</TableCell>
									<TableCell className="text-right">
										<Button
											size="sm"
											variant="ghost"
											disabled={busy === session.userId}
											onClick={() => void revoke(session.userId, session.email)}
										>
											Revoke all
										</Button>
									</TableCell>
								</TableRow>
							))}
							{(data ?? []).length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={7}
										className="text-muted-foreground text-sm"
									>
										No sessions yet.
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
