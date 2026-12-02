import {
	createFileRoute,
	Link,
	notFound,
	Outlet,
	useNavigate,
} from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { readAdmin } from "@/lib/admin-auth";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/admin")({
	beforeLoad: async () => {
		const me = await readAdmin();
		// No session, or a session without the admin role: the console does not exist.
		if (!me) throw notFound();
		return { me };
	},
	component: AdminShell,
});

const NAV = [
	{ to: "/admin", label: "Overview", exact: true },
	{ to: "/admin/users", label: "Users", exact: false },
	{ to: "/admin/events", label: "Events", exact: false },
	{ to: "/admin/trust", label: "Trust", exact: false },
] as const;

function AdminShell() {
	const { me } = Route.useRouteContext();
	const navigate = useNavigate();

	return (
		<div className="flex min-h-dvh bg-muted/20">
			<aside className="flex w-56 shrink-0 flex-col border-r bg-background">
				<div className="border-b px-4 py-4">
					<p className="font-semibold text-sm">ownauth</p>
					<p className="text-muted-foreground text-xs">admin console</p>
				</div>
				<nav className="flex flex-1 flex-col gap-1 p-2">
					{NAV.map((item) => (
						<Link
							key={item.to}
							to={item.to}
							activeOptions={{ exact: item.exact ?? false }}
							className="rounded-md px-3 py-2 text-sm hover:bg-muted"
							activeProps={{
								className: "rounded-md px-3 py-2 text-sm bg-muted font-medium",
							}}
						>
							{item.label}
						</Link>
					))}
				</nav>
				<div className="border-t p-3">
					<p className="truncate text-muted-foreground text-xs">{me.email}</p>
					<p className="text-muted-foreground text-xs">role: {me.role}</p>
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
			<main className="flex-1 overflow-x-hidden">
				<Outlet />
			</main>
		</div>
	);
}
