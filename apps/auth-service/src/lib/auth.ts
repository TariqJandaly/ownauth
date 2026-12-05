import {
	assertOrderingInvariant,
	buildPlugins,
	deriveCookieConfig,
	resetEmail,
	verificationEmail,
} from "@ownauth/core";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { getConfig, trustedOrigins } from "./config";
import { getPool } from "./db";
import { sendMail } from "./mail";
import { cookiesPlugin, pluginFactories } from "./plugins";
import { state } from "./state";
import { mapAuthEvent } from "./webhook-events";
import { emit } from "./webhooks";

type AuthOptions = Parameters<typeof betterAuth>[0];
export type AuthInstance = ReturnType<typeof betterAuth>;

export function createAuth(): AuthInstance {
	const { config } = getConfig();
	const origins = trustedOrigins();
	const cookies = deriveCookieConfig(process.env.BASE_URL ?? "", origins);

	for (const warning of cookies.warnings) console.warn(`[ownauth] ${warning}`);

	const built = buildPlugins(config, pluginFactories, cookiesPlugin);
	assertOrderingInvariant(built);

	// One cast at the boundary: our AuthPlugin is structural, Better Auth's plugin
	// type is nominal. Everything inside the object is typed.
	const options = {
		appName: config.branding.name,
		secret: process.env.BETTER_AUTH_SECRET,
		baseURL: process.env.BASE_URL,
		trustedOrigins: origins,
		database: getPool(),
		session: {
			expiresIn: config.auth.session.expiresIn,
			updateAge: config.auth.session.updateAge,
		},
		emailAndPassword: {
			enabled: config.auth.emailPassword.enabled,
			requireEmailVerification:
				config.auth.emailPassword.requireEmailVerification,
			sendResetPassword: async ({
				user,
				url,
			}: {
				user: { email: string };
				url: string;
			}) => {
				const message = resetEmail({
					brand: config.branding,
					url,
					copy: config.email.templates?.reset,
				});
				await sendMail({ to: user.email, ...message });
			},
		},
		emailVerification: {
			sendVerificationEmail: async ({
				user,
				url,
			}: {
				user: { email: string };
				url: string;
			}) => {
				const message = verificationEmail({
					brand: config.branding,
					url,
					copy: config.email.templates?.verify,
				});
				await sendMail({ to: user.email, ...message });
			},
		},
		socialProviders: config.auth.social,
		advanced: { crossSubDomainCookies: cookies.crossSubDomainCookies },
		plugins: built.plugins,
		hooks: {
			after: createAuthMiddleware(async (ctx) => {
				// webhooks observe successful calls; a failed request is the caller's problem
				const response = ctx.context.returned as
					| Record<string, unknown>
					| undefined;
				if (response && typeof response === "object" && "error" in response)
					return;
				const mapped = mapAuthEvent(
					ctx.path ?? "",
					ctx.body as Record<string, unknown> | undefined,
					response,
				);
				if (mapped) await emit(mapped.event, mapped.data);
			}),
		},
	} as unknown as AuthOptions;

	return betterAuth(options);
}

export function getAuth(): AuthInstance {
	const shared = state();
	const existing = shared.auth as AuthInstance | undefined;
	if (existing) return existing;
	const created = createAuth();
	shared.auth = created;
	return created;
}
