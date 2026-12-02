import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { AuthProvider } from "@/components/auth/auth-provider";
import { CreateOrganization } from "@/components/auth/create-organization";
import { OrganizationList } from "@/components/auth/organization-list";
import { authClient } from "@/lib/auth-client";
import { readOrgConfig } from "@/lib/org-config";

export const Route = createFileRoute("/org/")({
	beforeLoad: async () => {
		const settings = await readOrgConfig();
		if (!settings.preview || !settings.enabled) throw notFound();
		return { settings };
	},
	component: OrganizationsPage,
});

function OrganizationsPage() {
	const { settings } = Route.useRouteContext();
	const navigate = useNavigate();

	return (
		<main className="mx-auto max-w-2xl px-6 py-12">
			<AuthProvider client={authClient} redirectTo="/org">
				<header className="mb-6">
					<h1 className="font-semibold text-xl">Organizations</h1>
					<p className="text-muted-foreground text-sm">
						A workspace is an organization: members, roles, and its own slug.
					</p>
				</header>

				<OrganizationList
					onSelect={(org) => {
						if (org.slug)
							void navigate({ to: "/org/$slug", params: { slug: org.slug } });
					}}
					footer={
						settings.allowUserToCreateOrganization ? (
							<div className="rounded-md border border-dashed p-4">
								<p className="mb-3 font-medium text-sm">New organization</p>
								<CreateOrganization
									onCreated={(org) => {
										if (org.slug)
											void navigate({
												to: "/org/$slug",
												params: { slug: org.slug },
											});
									}}
								/>
							</div>
						) : null
					}
				/>
			</AuthProvider>
		</main>
	);
}
