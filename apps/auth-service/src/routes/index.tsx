import { createFileRoute, redirect } from "@tanstack/react-router";
import { readAdmin } from "@/lib/admin-auth";
import { readUiFlags } from "@/lib/server-config";
import { readSetupState } from "@/lib/setup-state";

/**
 * The product's root is the console, not a page describing it. An admin lands
 * on the console; anyone else is sent to the sign-in screen (or told there is
 * nothing here, when the preview surface is disabled).
 */
export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const setup = await readSetupState();
		if (setup.needsSetup) throw redirect({ to: "/setup" });
		const me = await readAdmin();
		if (me) throw redirect({ to: "/admin" });
		const { preview } = await readUiFlags();
		if (preview)
			throw redirect({ to: "/auth/$path", params: { path: "sign-in" } });
	},
	component: SignedOut,
});

function SignedOut() {
	return (
		<main className="flex min-h-dvh items-center justify-center bg-muted/30 p-6">
			<div className="max-w-md space-y-2 text-center">
				<h1 className="font-semibold text-lg">ownauth</h1>
				<p className="text-muted-foreground text-sm">
					This instance serves the API. The console requires an administrator
					session, and this deployment has no sign-in screen enabled.
				</p>
			</div>
		</main>
	);
}
