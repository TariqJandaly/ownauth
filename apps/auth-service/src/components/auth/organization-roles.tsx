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

/**
 * The generated client type only knows the endpoints of a statically configured
 * organization plugin, so runtime-role endpoints are absent from it even though
 * the server exposes them. One cast, in one place, with the reason written down.
 */
interface DynamicRoleClient {
	listRoles: (input: {
		query: { organizationId: string };
	}) => Promise<{ data?: unknown }>;
	createRole: (input: {
		organizationId: string;
		role: string;
		permission: Record<string, string[]>;
	}) => Promise<{ data?: unknown; error?: { message?: string } | null }>;
	deleteRole: (input: {
		organizationId: string;
		roleName: string;
	}) => Promise<{ data?: unknown; error?: { message?: string } | null }>;
}

function dynamicRoles(client: unknown): DynamicRoleClient {
	return (client as { organization: unknown })
		.organization as DynamicRoleClient;
}

export interface RoleDefinition {
	id?: string;
	role: string;
	permission: Record<string, string[]>;
}

export interface OrganizationRolesProps {
	organizationId: string;
	viewerRole: string | null;
	/**
	 * The vocabulary the server accepts. A role cannot be granted a permission
	 * that is not declared in `organization.accessControl`.
	 */
	accessControl: Record<string, string[]>;
}

/**
 * Runtime roles. The permission matrix is generated from the instance's
 * declared vocabulary, so the editor can never propose a permission the server
 * will reject with MISSING_PERMISSION.
 */
export function OrganizationRoles({
	organizationId,
	viewerRole,
	accessControl,
}: OrganizationRolesProps) {
	const { client } = useAuth();
	const [roles, setRoles] = useState<RoleDefinition[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [name, setName] = useState("");
	const [draft, setDraft] = useState<Record<string, string[]>>({});

	const load = useCallback(async () => {
		try {
			const result = await dynamicRoles(client).listRoles({
				query: { organizationId },
			});
			const data = (result.data ?? []) as RoleDefinition[];
			setRoles(data);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		}
	}, [client, organizationId]);

	useEffect(() => {
		void load();
	}, [load]);

	function toggle(resource: string, action: string) {
		setDraft((current) => {
			const existing = current[resource] ?? [];
			const next = existing.includes(action)
				? existing.filter((value) => value !== action)
				: [...existing, action];
			const updated = { ...current };
			if (next.length === 0) delete updated[resource];
			else updated[resource] = next;
			return updated;
		});
	}

	async function create(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const result = await dynamicRoles(client).createRole({
				organizationId,
				role: name.trim(),
				permission: draft,
			});
			if (result.error)
				throw new Error(result.error.message ?? "Could not create the role");
			setName("");
			setDraft({});
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	async function remove(roleName: string) {
		setBusy(true);
		setError(null);
		try {
			const result = await dynamicRoles(client).deleteRole({
				organizationId,
				roleName,
			});
			if (result.error)
				throw new Error(result.error.message ?? "Could not delete the role");
			await load();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	if (error)
		return (
			<Alert variant="destructive">
				<AlertDescription>{error}</AlertDescription>
			</Alert>
		);
	if (!roles) return <Skeleton className="h-32" />;

	return (
		<div className="space-y-6">
			<div className="space-y-2">
				<p className="font-medium text-sm">Existing roles</p>
				<div className="divide-y rounded-md border">
					{roles.map((role) => (
						<div
							key={role.role}
							className="flex items-start justify-between gap-3 p-3"
						>
							<div>
								<p className="font-medium text-sm">{role.role}</p>
								<p className="text-muted-foreground text-xs">
									{Object.entries(role.permission ?? {})
										.map(
											([resource, actions]) =>
												`${resource}: ${actions.join(", ")}`,
										)
										.join(" · ") || "no permissions"}
								</p>
							</div>
							<div className="flex shrink-0 items-center gap-2">
								<Badge variant="outline">
									{role.id ? "custom" : "built-in"}
								</Badge>
								{role.id ? (
									<Can permission={{ ac: ["delete"] }} role={viewerRole}>
										<Button
											size="sm"
											variant="ghost"
											disabled={busy}
											onClick={() => void remove(role.role)}
										>
											Delete
										</Button>
									</Can>
								) : null}
							</div>
						</div>
					))}
				</div>
			</div>

			<Can permission={{ ac: ["create"] }} role={viewerRole}>
				<form className="space-y-3" onSubmit={create}>
					<p className="font-medium text-sm">New role</p>
					<div className="flex max-w-xs flex-col gap-1.5">
						<Label htmlFor="role-name">Name</Label>
						<Input
							id="role-name"
							value={name}
							placeholder="designer"
							disabled={busy}
							onChange={(event) =>
								setName(
									event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""),
								)
							}
						/>
					</div>

					<div className="overflow-x-auto rounded-md border">
						<table className="w-full text-xs">
							<thead>
								<tr className="bg-muted/50">
									<th className="p-2 text-left font-medium">Permission</th>
									{Object.keys(accessControl).map((resource) => (
										<th key={resource} className="p-2 text-left font-medium">
											{resource}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{Array.from(new Set(Object.values(accessControl).flat())).map(
									(action) => (
										<tr key={action} className="border-t">
											<td className="p-2 font-mono">{action}</td>
											{Object.entries(accessControl).map(
												([resource, actions]) => (
													<td key={resource} className="p-2">
														{actions.includes(action) ? (
															<input
																type="checkbox"
																aria-label={`${resource}.${action}`}
																checked={(draft[resource] ?? []).includes(
																	action,
																)}
																onChange={() => toggle(resource, action)}
															/>
														) : (
															<span className="text-muted-foreground">–</span>
														)}
													</td>
												),
											)}
										</tr>
									),
								)}
							</tbody>
						</table>
					</div>

					<Button
						type="submit"
						size="sm"
						disabled={busy || !name.trim() || Object.keys(draft).length === 0}
					>
						Create role
					</Button>
				</form>
			</Can>
		</div>
	);
}
