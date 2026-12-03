import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { formatDate, relative } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/admin/organizations")({
	component: OrganizationsPage,
});

interface OrgRow {
	id: string;
	name: string;
	slug: string | null;
	createdAt: string;
	members: number;
	roleCount: number;
	ownerEmail: string | null;
}

interface OrgDetail {
	organization: OrgRow;
	members: Array<{
		id: string;
		email: string;
		name: string | null;
		role: string;
		joinedAt: string;
	}>;
	invitations: Array<{
		id: string;
		email: string;
		role: string;
		status: string;
		expiresAt: string;
	}>;
	roles: Array<{
		role: string;
		permission: Record<string, string[]>;
		custom: boolean;
	}>;
}

function OrganizationsPage() {
	const list = useAdminData<OrgRow[]>("/organizations");
	const [selected, setSelected] = useState<string | null>(null);
	const detail = useAdminData<OrgDetail>(
		selected ? `/organizations/${selected}` : "/organizations/__none__",
	);

	return (
		<div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_380px]">
			<section className="min-w-0 space-y-4">
				<header>
					<h1 className="font-semibold text-lg">Organizations</h1>
					<p className="text-muted-foreground text-sm">
						{list.data ? `${list.data.length} organizations` : "loading"} ·
						workspaces, members and runtime roles
					</p>
				</header>

				{list.error ? (
					<p className="text-destructive text-sm">{list.error}</p>
				) : null}
				{list.loading && !list.data ? (
					<Skeleton className="h-64" />
				) : (
					<div className="rounded-md border bg-background">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Organization</TableHead>
									<TableHead>Owner</TableHead>
									<TableHead className="text-right">Members</TableHead>
									<TableHead className="text-right">Roles</TableHead>
									<TableHead>Created</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{(list.data ?? []).map((org) => (
									<TableRow
										key={org.id}
										className={
											selected === org.id ? "bg-muted/60" : "cursor-pointer"
										}
										onClick={() => setSelected(org.id)}
									>
										<TableCell>
											<div className="flex flex-col">
												<span className="font-medium">{org.name}</span>
												<span className="text-muted-foreground text-xs">
													/{org.slug}
												</span>
											</div>
										</TableCell>
										<TableCell className="text-xs">
											{org.ownerEmail ?? ", "}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{org.members}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{org.roleCount}
										</TableCell>
										<TableCell className="text-muted-foreground text-xs">
											{relative(org.createdAt)}
										</TableCell>
									</TableRow>
								))}
								{(list.data ?? []).length === 0 ? (
									<TableRow>
										<TableCell
											colSpan={5}
											className="text-muted-foreground text-sm"
										>
											No organizations yet. They are created by users, or from
											the org preview.
										</TableCell>
									</TableRow>
								) : null}
							</TableBody>
						</Table>
					</div>
				)}
			</section>

			<aside className="min-w-0">
				{selected && detail.data ? (
					<div className="space-y-4 rounded-md border bg-background p-4">
						<div>
							<p className="font-medium">{detail.data.organization.name}</p>
							<p className="text-muted-foreground text-xs">
								/{detail.data.organization.slug}
							</p>
						</div>

						<div>
							<p className="mb-1 font-medium text-[11px] uppercase tracking-wide">
								Members
							</p>
							<div className="space-y-1">
								{detail.data.members.map((member) => (
									<div
										key={member.id}
										className="flex items-center justify-between gap-2 text-xs"
									>
										<span className="truncate">{member.email}</span>
										<Badge variant="secondary">{member.role}</Badge>
									</div>
								))}
							</div>
						</div>

						<div>
							<p className="mb-1 font-medium text-[11px] uppercase tracking-wide">
								Roles
							</p>
							{detail.data.roles.map((role) => (
								<div
									key={role.role}
									className="flex items-center justify-between gap-2 text-xs"
								>
									<span className="font-mono">{role.role}</span>
									<span className="text-muted-foreground">
										{role.custom ? "custom" : "built-in"}
									</span>
								</div>
							))}
						</div>

						<div>
							<p className="mb-1 font-medium text-[11px] uppercase tracking-wide">
								Invitations
							</p>
							{detail.data.invitations.length === 0 ? (
								<p className="text-muted-foreground text-xs">None.</p>
							) : (
								detail.data.invitations.map((invitation) => (
									<div
										key={invitation.id}
										className="flex items-center justify-between gap-2 text-xs"
									>
										<span className="truncate">{invitation.email}</span>
										<span className="text-muted-foreground">
											{invitation.status} · {formatDate(invitation.expiresAt)}
										</span>
									</div>
								))
							)}
						</div>
					</div>
				) : (
					<div className="rounded-md border border-dashed bg-background p-6 text-muted-foreground text-sm">
						Select an organization to see its members, roles and invitations.
					</div>
				)}
			</aside>
		</div>
	);
}
