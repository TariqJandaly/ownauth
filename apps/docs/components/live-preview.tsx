"use client";

import type { MouseEvent, ReactNode } from "react";
import { AccountSettings } from "@/components/auth/account-settings";
import { ActiveSessions } from "@/components/auth/active-sessions";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Can } from "@/components/auth/can";
import { ChangePassword } from "@/components/auth/change-password";
import { CreateOrganization } from "@/components/auth/create-organization";
import { ForgotPassword } from "@/components/auth/forgot-password";
import { LinkedAccounts } from "@/components/auth/linked-accounts";
import { OrganizationGeneral } from "@/components/auth/organization-general";
import { OrganizationInvitations } from "@/components/auth/organization-invitations";
import { OrganizationList } from "@/components/auth/organization-list";
import { OrganizationMembers } from "@/components/auth/organization-members";
import { OrganizationRoles } from "@/components/auth/organization-roles";
import { OrganizationSwitcher } from "@/components/auth/organization-switcher";
import { ProviderButtons } from "@/components/auth/provider-buttons";
import { ResetPassword } from "@/components/auth/reset-password";
import { SecuritySettings } from "@/components/auth/security-settings";
import { SignIn } from "@/components/auth/sign-in";
import { SignUp } from "@/components/auth/sign-up";
import { TwoFactorChallenge } from "@/components/auth/two-factor-challenge";
import { UserAvatar } from "@/components/auth/user-avatar";
import { UserButton } from "@/components/auth/user-button";
import { VerifyEmail } from "@/components/auth/verify-email";
import { mockClient } from "@/lib/mock-client";
import {
	AuthCardPreview,
	AuthProviderPreview,
	OtpInputPreview,
} from "@/components/previews-extra";

const ACCESS = {
	board: ["create", "read", "update", "delete"],
	member: ["read", "invite", "remove"],
	organization: ["update", "delete"],
} as never;

const ORG = "org_demo_1";

const PREVIEWS: Record<string, ReactNode> = {
	"sign-in": <SignIn providers={["github", "google"]} />,
	"sign-up": <SignUp providers={["github", "google"]} requireEmailVerification={false} />,
	"forgot-password": <ForgotPassword />,
	"reset-password": <ResetPassword token="demo-token" />,
	"verify-email": <VerifyEmail token="demo-token" />,
	"two-factor-challenge": <TwoFactorChallenge mode="totp" />,
	"provider-buttons": <ProviderButtons providers={["github", "google"]} callbackURL="/" />,
	"user-avatar": (
		<div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
			<UserAvatar name="Nadia Haddad" email="nadia@acme.studio" />
			<UserAvatar name="Omar Saleh" email="omar@acme.studio" />
		</div>
	),
	"user-button": <UserButton name="Nadia Haddad" email="nadia@acme.studio" />,
	"account-settings": (
		<AccountSettings initialName="Nadia Haddad" email="nadia@acme.studio" />
	),
	"change-password": <ChangePassword />,
	"active-sessions": <ActiveSessions />,
	"linked-accounts": <LinkedAccounts />,
	"security-settings": <SecuritySettings />,
	"organization-switcher": <OrganizationSwitcher />,
	"organization-list": <OrganizationList />,
	"create-organization": <CreateOrganization />,
	"organization-members": <OrganizationMembers organizationId={ORG} viewerRole="owner" />,
	"organization-invitations": <OrganizationInvitations organizationId={ORG} viewerRole="owner" />,
	"organization-general": <OrganizationGeneral organizationId={ORG} viewerRole="owner" />,
	"organization-roles": <OrganizationRoles organizationId={ORG} viewerRole="owner" accessControl={ACCESS} />,
	"auth-card": <AuthCardPreview />,
	"auth-provider": <AuthProviderPreview />,
	"otp-input": <OtpInputPreview />,
	can: (
		<Can permission={{ board: ["create"] }} role="member">
			<span className="oa-can__note">Visible: this role may create boards.</span>
		</Can>
	),
};

/** A preview links to routes that only exist on a real instance, so clicks stay inside the page. */
function capturePreviewLinks(event: MouseEvent<HTMLDivElement>) {
	const anchor = (event.target as HTMLElement).closest("a");
	if (!anchor) return;
	const href = anchor.getAttribute("href") ?? "";
	if (href.startsWith("/") && !href.startsWith("//")) {
		event.preventDefault();
		event.stopPropagation();
	}
}

export function Live({ name }: { name: string }) {
	const preview = PREVIEWS[name];
	if (!preview) return null;
	return (
		<div
			className="oa-live__stage oa-live__stage--inline"
			data-live={name}
			onClickCapture={capturePreviewLinks}
		>
			<AuthProvider client={mockClient as never} redirectTo="/">
				{preview}
			</AuthProvider>
		</div>
	);
}

export const liveNames = Object.keys(PREVIEWS);
