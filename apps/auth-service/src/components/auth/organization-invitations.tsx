"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Can } from "@/components/auth/can";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export interface Invitation {
	id: string;
	email: string;
	role: string;
	status: string;
	expiresAt: string;
}

export interface OrganizationInvitationsProps {
	organizationId: string;
	viewerRole: string | null;
	roles?: string[];
}

/**
 * Invite → pending → accept/revoke. There is no "add member" endpoint: an
 * existing account is added the same way a new one is, by accepting an
 * invitation. Building an invite form that assumes otherwise produces a 404.
 */
export function OrganizationInvitations({
	organizationId,
	viewerRole,
	roles = ["admin", "member"],
}: OrganizationInvitationsProps) {
	const { client } = useAuth();
	const [invitations, setInvitations] = useState<Invitation[] | null>(null);
	const [email, setEmail] = useState("");
	const [role, setRole] = useState(roles[roles.length - 1] ?? "member");
	const [error, setError] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		try {
			const result = await client.organization.listInvitations({
				query: { organizationId },
			});
			setInvitations((result.data ?? []) as unknown as Invitation[]);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		}
	}, [client, organizationId]);

	useEffect(() => {
		void load();
	}, [load]);

	async function invite(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		setMessage(null);
		try {
			const result = await client.organization.inviteMember({
				email: email.trim(),
				role: role as never,
				organizationId,
			});
			if (result.error)
				throw new Error(
					result.error.message ?? "Could not send the invitation",
				);
			setEmail("");
			setMessage(
				"Invitation sent. The link goes out through the configured mail provider.",
			);
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	async function revoke(invitationId: string) {
		setBusy(true);
		setError(null);
		try {
			await client.organization.cancelInvitation({ invitationId });
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="space-y-4">
			<Can permission={{ invitation: ["create"] }} role={viewerRole}>
				<form className="flex flex-wrap items-end gap-2" onSubmit={invite}>
					<div className="flex min-w-48 flex-1 flex-col gap-1.5">
						<Label htmlFor="invite-email">Email</Label>
						<Input
							id="invite-email"
							type="email"
							value={email}
							placeholder="teammate@example.com"
							onChange={(event) => setEmail(event.target.value)}
							required
						/>
					</div>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="invite-role">Role</Label>
						<select
							id="invite-role"
							className="h-9 rounded-md border border-input bg-background px-2 text-sm"
							value={role}
							onChange={(event) => setRole(event.target.value)}
						>
							{roles.map((option) => (
								<option key={option} value={option}>
									{option}
								</option>
							))}
						</select>
					</div>
					<Button type="submit" disabled={busy || email.trim().length === 0}>
						{busy ? "Sending…" : "Invite"}
					</Button>
				</form>
			</Can>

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

			{!invitations ? (
				<Skeleton className="h-24" />
			) : invitations.length === 0 ? (
				<p className="text-muted-foreground text-sm">No pending invitations.</p>
			) : (
				<div className="divide-y rounded-md border">
					{invitations.map((invitation) => (
						<div
							key={invitation.id}
							className="flex items-center justify-between gap-3 p-3"
						>
							<div className="min-w-0">
								<p className="truncate font-medium text-sm">
									{invitation.email}
								</p>
								<p className="text-muted-foreground text-xs">
									expires {new Date(invitation.expiresAt).toLocaleDateString()}
								</p>
							</div>
							<div className="flex shrink-0 items-center gap-2">
								<Badge variant="secondary">{invitation.role}</Badge>
								<Badge variant="outline">{invitation.status}</Badge>
								<Can permission={{ invitation: ["cancel"] }} role={viewerRole}>
									<Button
										size="sm"
										variant="ghost"
										disabled={busy}
										onClick={() => void revoke(invitation.id)}
									>
										Revoke
									</Button>
								</Can>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
