import { createFileRoute } from "@tanstack/react-router";
import { ensureReady } from "@/lib/bootstrap";
import { createFirstAdmin, needsSetup } from "@/lib/setup";

export const Route = createFileRoute("/api/setup")({
	server: {
		handlers: {
			// Whether a fresh instance still needs an administrator. Public by
			// necessity, and useless once the instance has a single user.
			GET: async () => {
				await ensureReady();
				return Response.json({ needsSetup: await needsSetup() });
			},

			POST: async ({ request }: { request: Request }) => {
				await ensureReady();
				try {
					const body = (await request.json()) as {
						name?: string;
						email?: string;
						password?: string;
					};
					if (!body.email || !body.password) {
						return Response.json(
							{ error: "email and password are required" },
							{ status: 400 },
						);
					}
					if (body.password.length < 8) {
						return Response.json(
							{ error: "use at least 8 characters" },
							{ status: 400 },
						);
					}
					return await createFirstAdmin({
						name: body.name,
						email: body.email,
						password: body.password,
					});
				} catch (error) {
					return Response.json(
						{ error: error instanceof Error ? error.message : String(error) },
						{ status: 400 },
					);
				}
			},
		},
	},
});
