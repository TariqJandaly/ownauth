"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Can } from "@/components/auth/can";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initials, isProtectedRole, roleBadgeClass } from "@/lib/org";

export interface Member {
	id: string;
	userId: string;
	role: string;
	user?: { name?: string | null; email?: string | null; image?: string | null };
}

export interface OrganizationMembersProps {
	organizationId: string;
	/** The viewer's role, used for UI gating. The API enforces the same. */
	viewerRole: string | null;
	roles?: string[];
}

export function OrganizationMembers({
	organizationId,
	viewerRole,
	roles = ["admin", "member"],
}: OrganizationMembersProps) {
	const { client } = useAuth();
	const [members, setMembers] = useState<Member[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const result = await client.organization.getFullOrganization({
				query: { organizationId },
			});
			setMembers(
				((result.data as { members?: Member[] } | null)?.members ??
					[]) as Member[],
			);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		}
	}, [client, organizationId]);

	useEffect(() => {
		void load();
	}, [load]);

	async function changeRole(memberId: string, role: string) {
		setBusyId(memberId);
		setError(null);
		try {
			await client.organization.updateMemberRole({
				memberId,
				role,
				organizationId,
			});
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusyId(null);
		}
	}

	async function remove(memberId: string) {
		setBusyId(memberId);
		setError(null);
		try {
			await client.organization.removeMember({
				memberIdOrEmail: memberId,
				organizationId,
			});
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusyId(null);
		}
	}

	if (error)
		return (
			<Alert variant="destructive">
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		);
	if (!members) return <Skeleton className="h-32" />;

	return (
		<div className="space-y-2">
			<p className="text-muted-foreground text-xs">
				{members.length} member{members.length === 1 ? "" : "s"}
			</p>
			<div className="divide-y rounded-md border">
				{members.map((member) => {
					const name = member.user?.name ?? member.user?.email ?? "Unknown";
					const protectedRole = isProtectedRole(member.role);
					return (
						<div
							key={member.id}
							className="flex items-center justify-between gap-3 p-3"
						>
							<div className="flex min-w-0 items-center gap-3">
								<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-[11px]">
									{initials(member.user?.name, member.user?.email ?? undefined)}
								</span>
								<div className="min-w-0">
									<p className="truncate font-medium text-sm">{name}</p>
									<p className="truncate text-muted-foreground text-xs">
										{member.user?.email}
									</p>
								</div>
							</div>

							<div className="flex shrink-0 items-center gap-2">
								{protectedRole ? (
									<Badge className={roleBadgeClass(member.role)}>
										{member.role}
									</Badge>
								) : (
									<Can permission={{ member: ["update"] }} role={viewerRole}>
										<select
											className="h-8 rounded-md border border-input bg-background px-2 text-xs"
											value={member.role}
											disabled={busyId === member.id}
											onChange={(event) =>
												void changeRole(member.id, event.target.value)
											}
										>
											{roles.map((role) => (
												<option key={role} value={role}>
													{role}
												</option>
											))}
										</select>
									</Can>
								)}
								<Can permission={{ member: ["delete"] }} role={viewerRole}>
									{protectedRole ? null : (
										<Button
											size="sm"
											variant="ghost"
											disabled={busyId === member.id}
											onClick={() => void remove(member.id)}
										>
											Remove
										</Button>
									)}
								</Can>
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}
