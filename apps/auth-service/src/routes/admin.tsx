import {
	createFileRoute,
	Link,
	notFound,
	Outlet,
	useNavigate,
	useRouterState,
} from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { readAdmin } from "@/lib/admin-auth";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/admin")({
	beforeLoad: async () => {
		const me = await readAdmin();
		if (!me) throw notFound();
		return { me };
	},
	component: AdminShell,
});

const NAV: Array<{
	group: string;
	items: Array<{ to: string; label: string; exact?: boolean }>;
}> = [
	{
		group: "Manage",
		items: [
			{ to: "/admin", label: "Overview", exact: true },
			{ to: "/admin/users", label: "Users" },
			{ to: "/admin/organizations", label: "Organizations" },
			{ to: "/admin/sessions", label: "Sessions" },
		],
	},
	{
		group: "Observe",
		items: [{ to: "/admin/events", label: "Events" }],
	},
	{
		group: "Configure",
		items: [
			{ to: "/admin/configuration", label: "Configuration" },
			{ to: "/admin/api-keys", label: "API keys" },
			{ to: "/admin/trust", label: "Security" },
		],
	},
];

function AdminShell() {
	const { me } = Route.useRouteContext();
	const navigate = useNavigate();
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const current =
		NAV.flatMap((group) => group.items).find(
			(item) =>
				item.to === pathname ||
				(item.to !== "/admin" && pathname.startsWith(item.to)),
		) ?? NAV[0].items[0];

	return (
		<div className="flex min-h-dvh bg-muted/20">
			<aside className="flex w-60 shrink-0 flex-col border-r bg-background">
				<div className="border-b px-4 py-3">
					<Link to="/admin" className="font-semibold text-sm">
						ownauth
					</Link>
					<p className="text-muted-foreground text-[11px]">console</p>
				</div>

				<nav className="flex flex-1 flex-col gap-4 overflow-y-auto p-2">
					{NAV.map((group) => (
						<div key={group.group}>
							<p className="px-3 pb-1 font-medium text-[10px] text-muted-foreground uppercase tracking-wider">
								{group.group}
							</p>
							{group.items.map((item) => {
								const active =
									item.to === pathname ||
									(item.to !== "/admin" && pathname.startsWith(item.to));
								return (
									<Link
										key={item.to}
										to={item.to}
										className={`flex items-center rounded-md px-3 py-1.5 text-sm ${
											active
												? "bg-muted font-medium"
												: "text-muted-foreground hover:bg-muted/60"
										}`}
									>
										{item.label}
									</Link>
								);
							})}
						</div>
					))}
				</nav>

				<div className="border-t p-3">
					<p className="truncate text-xs">{me.email}</p>
					<p className="text-muted-foreground text-[11px]">role: {me.role}</p>
					<Button
						variant="ghost"
						size="sm"
						className="mt-2 w-full justify-start"
						onClick={async () => {
							await authClient.signOut();
							await navigate({ to: "/" });
						}}
					>
						Sign out
					</Button>
				</div>
			</aside>

			<div className="flex min-w-0 flex-1 flex-col">
				<header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b bg-background px-6">
					<div className="flex items-center gap-2 text-sm">
						<span className="text-muted-foreground">ownauth</span>
						<span className="text-muted-foreground">/</span>
						<span className="font-medium">{current.label}</span>
					</div>
					<div className="flex items-center gap-3 text-muted-foreground text-xs">
						<span className="rounded border px-1.5 py-0.5">self-hosted</span>
						<Link className="underline underline-offset-4" to="/org">
							workspaces
						</Link>
					</div>
				</header>
				<main className="min-w-0 flex-1 overflow-x-hidden">
					<Outlet />
				</main>
			</div>
		</div>
	);
}
