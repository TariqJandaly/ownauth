import { apiKey } from "@better-auth/api-key";
import { passkey } from "@better-auth/passkey";
import type { AuthPlugin, PluginFactories } from "@ownauth/core";
import { invitationEmail } from "@ownauth/core";
import {
	admin,
	jwt,
	openAPI,
	organization,
	twoFactor,
} from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getConfig } from "./config";
import { sendMail } from "./mail";

type Opt = Record<string, unknown> | undefined;

/**
 * The real bindings. Core validates config and owns ordering; this file is the
 * only place that knows where each plugin lives.
 *
 * Only options that are actually applied appear here. If an option cannot be
 * honoured it is absent from the schema rather than silently dropped.
 */
export const pluginFactories = {
	organization: (options: Opt) => {
		const membershipLimit = options?.membershipLimit as number | undefined;
		const invitationExpiresIn = options?.invitationExpiresIn as
			| number
			| undefined;
		const allowUserToCreate = options?.allowUserToCreateOrganization as
			| boolean
			| undefined;
		const dynamic = options?.dynamicAccessControl as boolean | undefined;
		const custom =
			(options?.accessControl as Record<string, string[]> | undefined) ?? {};
		const overrides =
			(options?.roles as
				| Record<string, Record<string, string[]>>
				| undefined) ?? {};

		// The plugin's own vocabulary, plus whatever the operator declares. A
		// custom `ac` replaces the defaults rather than extending them, so the
		// default resources have to be carried over explicitly or the built-in
		// organization endpoints stop being permitted for anyone.
		// `read` is added to every built-in resource: the plugin's own guards check
		// permissions like `member:read` before allowing a role change, and its
		// default statement omits them, which makes role management impossible for
		// everyone once a custom `ac` replaces the defaults.
		const statement: Record<string, string[]> = {
			organization: ["read", "update", "delete"],
			member: ["read", "create", "update", "delete"],
			invitation: ["read", "create", "cancel"],
			team: ["read", "create", "update", "delete"],
			ac: ["read", "create", "update", "delete"],
			...custom,
		};

		const ac = createAccessControl(statement);
		const everything = Object.fromEntries(Object.entries(statement));
		const readOnly = Object.fromEntries(
			Object.entries(statement).map(([resource, actions]) => [
				resource,
				actions.filter((action) => /read|view/.test(action)),
			]),
		);
		// Admin keeps every grant except the two that destroy the organization
		// or its role definitions. Those stay with the owner.
		const adminGrants = Object.fromEntries(
			Object.entries(statement).map(([resource, actions]) => [
				resource,
				actions.filter(
					(action) =>
						!(
							action === "delete" &&
							(resource === "organization" || resource === "ac")
						),
				),
			]),
		);

		const roles = {
			owner: ac.newRole(everything),
			admin: ac.newRole(adminGrants),
			member: ac.newRole(readOnly),
			...Object.fromEntries(
				Object.entries(overrides).map(([name, grants]) => [
					name,
					ac.newRole(grants),
				]),
			),
		};

		return organization({
			sendInvitationEmail: async ({
				id,
				email,
				role,
				organization: org,
				inviter,
			}: {
				id: string;
				email: string;
				role: string;
				organization: { name: string };
				inviter: { user?: { name?: string | null } } | null;
			}) => {
				const { config } = getConfig();
				const base = process.env.BASE_URL ?? "http://localhost:3000";
				const template =
					config.email.invitationUrl ?? `${base}/accept-invitation?id={id}`;
				const url = template.replace("{id}", encodeURIComponent(id));
				const message = invitationEmail({
					brand: config.branding,
					url,
					organization: org?.name ?? "an organization",
					inviter: inviter?.user?.name ?? null,
					role,
					copy: config.email.templates?.invitation,
				});
				await sendMail({ to: email, ...message });
			},
			teams: Boolean(options?.teams),
			...(allowUserToCreate === undefined
				? {}
				: { allowUserToCreateOrganization: allowUserToCreate }),
			...(membershipLimit ? { membershipLimit } : {}),
			...(invitationExpiresIn ? { invitationExpiresIn } : {}),
			...(dynamic
				? { dynamicAccessControl: { enabled: true }, ac, roles }
				: {}),
		} as unknown as Parameters<typeof organization>[0]);
	},

	admin: (options: Opt) => {
		const adminRoles = (options?.adminRoles as string[] | undefined) ?? [
			"admin",
		];
		const defaultRole = (options?.defaultRole as string | undefined) ?? "user";
		const impersonationSessionDuration =
			options?.impersonationSessionDuration as number | undefined;
		return admin({
			adminRoles,
			defaultRole,
			...(impersonationSessionDuration ? { impersonationSessionDuration } : {}),
		} as Parameters<typeof admin>[0]);
	},

	twoFactor: (options: Opt) => {
		const issuer = (options?.issuer as string | undefined) ?? "ownauth";
		return twoFactor({ issuer } as Parameters<typeof twoFactor>[0]);
	},

	passkey: () => passkey(),

	apiKey: () => apiKey(),

	jwt: () => jwt(),

	openAPI: () => openAPI(),
} as unknown as PluginFactories;

export function cookiesPlugin(): AuthPlugin {
	return tanstackStartCookies() as unknown as AuthPlugin;
}
