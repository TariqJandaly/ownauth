import { invitationEmail, resetEmail, verificationEmail } from "@ownauth/core";
import { createFileRoute } from "@tanstack/react-router";
import { adminFromHeaders } from "@/lib/admin-session";
import { ensureReady } from "@/lib/bootstrap";
import { getConfig } from "@/lib/config";

/**
 * Renders the message an operator just configured, without sending it.
 *
 * HTML only, admin only: this is the console's way of answering "what will the
 * recipient actually see" before a real address is involved.
 */
export const Route = createFileRoute("/api/admin/email-preview")({
	server: {
		handlers: {
			GET: async ({ request }: { request: Request }) => {
				await ensureReady();
				if (!(await adminFromHeaders(request.headers))) {
					return Response.json(
						{ error: "admin role required" },
						{ status: 403 },
					);
				}

				const kind = new URL(request.url).searchParams.get("kind") ?? "verify";
				const { config } = getConfig();
				const brand = config.branding;
				const copy = config.email.templates;

				const base = process.env.BASE_URL ?? "http://localhost:3000";
				const message =
					kind === "reset"
						? resetEmail({
								brand,
								url: `${base}/reset-password?token=preview`,
								copy: copy?.reset,
							})
						: kind === "invitation"
							? invitationEmail({
									brand,
									url: `${base}/accept-invitation?id=preview`,
									organization: "Acme Studio",
									inviter: "Nadia Haddad",
									role: "member",
									copy: copy?.invitation,
								})
							: verificationEmail({
									brand,
									url: `${base}/verify-email?token=preview`,
									copy: copy?.verify,
								});

				return new Response(message.html, {
					headers: {
						"content-type": "text/html; charset=utf-8",
						"cache-control": "no-store",
					},
				});
			},
		},
	},
});
