import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { OrganizationGeneral } from "@/components/auth/organization-general";
import { OrganizationInvitations } from "@/components/auth/organization-invitations";
import { OrganizationMembers } from "@/components/auth/organization-members";
import { OrganizationRoles } from "@/components/auth/organization-roles";
import { OrganizationSwitcher } from "@/components/auth/organization-switcher";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient } from "@/lib/auth-client";
import { fetchRoleNames } from "@/lib/org";
import { readOrgConfig } from "@/lib/org-config";

export const Route = createFileRoute("/org/$slug")({
	beforeLoad: async () => {
		const settings = await readOrgConfig();
		if (!settings.preview || !settings.enabled) throw notFound();
		return { settings };
	},
	component: OrganizationSettings,
});

interface ActiveOrg {
	id: string;
	name: string;
	slug: string | null;
}

function OrganizationSettings() {
	const { slug } = Route.useParams();
	const { settings } = Route.useRouteContext();
	const navigate = useNavigate();
	const [org, setOrg] = useState<ActiveOrg | null>(null);
	const [role, setRole] = useState<string | null>(null);
	const [runtimeRoles, setRuntimeRoles] = useState<string[]>([]);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const list = await authClient.organization.list();
				const match = ((list.data ?? []) as ActiveOrg[]).find(
					(row) => row.slug === slug,
				);
				if (!match) {
					if (!cancelled)
						setError(
							`No organization with the slug "${slug}" that you belong to.`,
						);
					return;
				}
				// The settings pages read the *active* organization, so viewing a
				// slug makes it active. That is a server-side change, not local state.
				await authClient.organization.setActive({ organizationId: match.id });
				const member = await authClient.organization.getActiveMember();
				if (cancelled) return;
				setOrg(match);
				setRole((member?.data as { role?: string } | null)?.role ?? null);
				// Custom roles are runtime data: a member can hold one that config has
				// never heard of, so the dropdown has to ask the server.
				setRuntimeRoles(await fetchRoleNames(match.id));
			} catch (caught) {
				if (!cancelled)
					setError(caught instanceof Error ? caught.message : String(caught));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [slug]);

	if (error) {
		return (
			<main className="mx-auto max-w-2xl px-6 py-12">
				<p className="text-destructive text-sm">{error}</p>
				<button
					type="button"
					className="mt-2 text-xs underline"
					onClick={() => void navigate({ to: "/org" })}
				>
					Back to organizations
				</button>
			</main>
		);
	}

	if (!org) {
		return (
			<main className="mx-auto max-w-2xl px-6 py-12">
				<p className="text-muted-foreground text-sm">Loading organization…</p>
			</main>
		);
	}

	const roleOptions = Array.from(
		new Set(["admin", "member", ...settings.customRoles, ...runtimeRoles]),
	);

	return (
		<main className="mx-auto max-w-3xl px-6 py-10">
			<AuthProvider client={authClient} redirectTo="/org">
				<div className="mb-6 flex flex-wrap items-center justify-between gap-3">
					<div>
						<h1 className="font-semibold text-xl">{org.name}</h1>
						<p className="text-muted-foreground text-sm">/{org.slug}</p>
					</div>
					<div className="flex items-center gap-2">
						{role ? <Badge variant="secondary">{role}</Badge> : null}
						<div className="w-56">
							<OrganizationSwitcher
								onChange={(next) => {
									if (next?.slug)
										void navigate({
											to: "/org/$slug",
											params: { slug: next.slug },
										});
								}}
							/>
						</div>
					</div>
				</div>

				<Tabs defaultValue="members">
					<TabsList>
						<TabsTrigger value="members">Members</TabsTrigger>
						<TabsTrigger value="invitations">Invitations</TabsTrigger>
						<TabsTrigger value="roles">Roles</TabsTrigger>
						<TabsTrigger value="general">General</TabsTrigger>
					</TabsList>

					<TabsContent value="members" className="pt-4">
						<OrganizationMembers
							organizationId={org.id}
							viewerRole={role}
							roles={roleOptions}
						/>
					</TabsContent>

					<TabsContent value="invitations" className="pt-4">
						<OrganizationInvitations
							organizationId={org.id}
							viewerRole={role}
							roles={roleOptions}
						/>
					</TabsContent>

					<TabsContent value="roles" className="pt-4">
						<OrganizationRoles
							organizationId={org.id}
							viewerRole={role}
							accessControl={settings.accessControl}
						/>
					</TabsContent>

					<TabsContent value="general" className="pt-4">
						<OrganizationGeneral
							organizationId={org.id}
							viewerRole={role}
							onDeleted={() => void navigate({ to: "/org" })}
						/>
					</TabsContent>
				</Tabs>
			</AuthProvider>
		</main>
	);
}
