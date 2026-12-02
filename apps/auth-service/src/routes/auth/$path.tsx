import {
	createFileRoute,
	notFound,
	redirect,
	useNavigate,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ForgotPassword } from "@/components/auth/forgot-password";
import { ResetPassword } from "@/components/auth/reset-password";
import { SignIn } from "@/components/auth/sign-in";
import { SignUp } from "@/components/auth/sign-up";
import { TwoFactorChallenge } from "@/components/auth/two-factor-challenge";
import { VerifyEmail } from "@/components/auth/verify-email";
import { authClient } from "@/lib/auth-client";
import { getConfig } from "@/lib/config";
import { readUiFlags } from "@/lib/server-config";

const AUTH_PATHS = [
	"sign-in",
	"sign-up",
	"forgot-password",
	"reset-password",
	"verify-email",
	"two-factor",
] as const;

type AuthPath = (typeof AUTH_PATHS)[number];

/**
 * The screens must reflect this deployment's configuration, not assumptions:
 * whether verification is required, and which social providers actually exist.
 * Hardcoding either produces dead-end UI (a "check your inbox" that no email
 * will ever arrive for, or Google buttons with no client id configured).
 */
const readAuthConfig = createServerFn({ method: "GET" }).handler(() => {
	const { config } = getConfig();
	return {
		requireEmailVerification:
			config.auth.emailPassword.requireEmailVerification,
		providers: Object.keys(config.auth.social),
	};
});

export const Route = createFileRoute("/auth/$path")({
	beforeLoad: async ({ params }) => {
		const { preview } = await readUiFlags();
		if (!preview) {
			// These are the customer's screens, not ours. Off in production.
			throw notFound();
		}
		if (!AUTH_PATHS.includes(params.path as AuthPath)) {
			throw redirect({ to: "/showcase" });
		}
		return { auth: await readAuthConfig() };
	},
	component: AuthPage,
});

function AuthPage() {
	const { path } = Route.useParams();
	const { auth } = Route.useRouteContext();
	const navigate = useNavigate();
	const [token, setToken] = useState("");

	// Read the token from the query string after hydration: the mail link lands
	// here, and the token is never needed during SSR.
	useEffect(() => {
		setToken(new URLSearchParams(window.location.search).get("token") ?? "");
	}, []);

	return (
		<main className="flex min-h-dvh items-center justify-center bg-muted/30 p-6">
			<AuthProvider
				client={authClient}
				redirectTo="/"
				onSuccess={() => {
					void navigate({ to: "/" });
				}}
			>
				{path === "sign-in" ? <SignIn providers={auth.providers} /> : null}
				{path === "sign-up" ? (
					<SignUp
						providers={auth.providers}
						requireEmailVerification={auth.requireEmailVerification}
					/>
				) : null}
				{path === "forgot-password" ? <ForgotPassword /> : null}
				{path === "reset-password" ? <ResetPassword token={token} /> : null}
				{path === "verify-email" ? <VerifyEmail token={token} /> : null}
				{path === "two-factor" ? <TwoFactorChallenge /> : null}
			</AuthProvider>
		</main>
	);
}
