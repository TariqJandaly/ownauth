/**
 * Maps a successful Better Auth endpoint to a webhook event.
 *
 * The service already knows these paths; centralising the mapping keeps the
 * engine free of webhook code and the payload shape consistent.
 */
export interface MappedEvent {
	event: string;
	data: Record<string, unknown>;
}

type Body = Record<string, unknown> | undefined;
type Returned = Record<string, unknown> | undefined;

const str = (value: unknown): string | undefined =>
	typeof value === "string" && value.length ? value : undefined;

export function mapAuthEvent(
	path: string,
	body: Body,
	returned: Returned,
): MappedEvent | null {
	const route = path.replace(/^\/api\/auth/, "");

	switch (route) {
		case "/sign-up/email": {
			const user = (returned?.user ?? {}) as Record<string, unknown>;
			return {
				event: "user.created",
				data: { userId: str(user.id), email: str(user.email) },
			};
		}
		case "/change-password":
			return { event: "user.password_changed", data: {} };
		case "/revoke-session":
			return {
				event: "session.revoked",
				data: { sessionId: str(body?.sessionId) },
			};
		case "/revoke-other-sessions":
			return { event: "session.revoked_all", data: {} };
		case "/admin/ban-user":
			return {
				event: "user.banned",
				data: { userId: str(body?.userId), reason: str(body?.banReason) },
			};
		case "/admin/unban-user":
			return { event: "user.unbanned", data: { userId: str(body?.userId) } };
		case "/admin/remove-user":
			return { event: "user.deleted", data: { userId: str(body?.userId) } };
		case "/organization/create":
			return {
				event: "organization.created",
				data: {
					organizationId: str(returned?.id),
					name: str(returned?.name),
					slug: str(returned?.slug),
				},
			};
		case "/organization/invite-member":
			return {
				event: "organization.invitation_created",
				data: {
					organizationId: str(body?.organizationId),
					email: str(body?.email),
					role: str(body?.role),
				},
			};
		case "/organization/accept-invitation":
			return {
				event: "organization.member_added",
				data: { invitationId: str(body?.invitationId) },
			};
		case "/organization/remove-member":
			return {
				event: "organization.member_removed",
				data: { memberIdOrEmail: str(body?.memberIdOrEmail) },
			};
		case "/organization/update-member-role":
			return {
				event: "organization.member_role_changed",
				data: { memberId: str(body?.memberId), role: str(body?.role) },
			};
		default:
			return null;
	}
}
