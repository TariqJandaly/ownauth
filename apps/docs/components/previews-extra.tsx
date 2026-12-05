"use client";

import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthProvider, useAuth } from "@/components/auth/auth-provider";
import { OtpInput } from "@/components/auth/otp-input";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/ui/loading-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { mockClient } from "@/lib/mock-client";

/** Auth Card: the shell every screen is built on. */
export function AuthCardPreview() {
	return (
		<AuthCard
			title="Sign in"
			description="The card every auth screen sits inside."
			footer={<span className="text-xs text-muted-foreground">Footer slot</span>}
			notice={<span className="text-xs">Notice slot: errors and status land here.</span>}
		>
			<div className="grid gap-3">
				<Input placeholder="you@example.com" readOnly />
				<Input type="password" placeholder="Password" readOnly />
			</div>
		</AuthCard>
	);
}

/** OTP Input: controlled, six boxes, real focus flow. */
export function OtpInputPreview() {
	const [value, setValue] = useState("204");
	return (
		<div className="flex flex-col items-center gap-3">
			<OtpInput value={value} onChange={setValue} />
			<span className="text-xs text-muted-foreground">value: {value || "empty"}</span>
		</div>
	);
}

/** Loading Button: idle and in-flight. */
export function LoadingButtonPreview() {
	return (
		<div className="flex flex-wrap items-center gap-3">
			<LoadingButton className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
				Save changes
			</LoadingButton>
			<LoadingButton
				loading
				className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
			>
				Save changes
			</LoadingButton>
		</div>
	);
}

/** Provider Buttons with no providers configured: the component renders nothing. */
export function ThemeTogglePreview() {
	return (
		<div className="flex items-center gap-2 text-xs text-muted-foreground">
			<ThemeToggle />
			<span>Light, dark, or follow the system.</span>
		</div>
	);
}

/** Auth Provider: what a child actually receives from the context. */
function ProviderProbe() {
	const { client, redirectTo } = useAuth();
	const { data } = client.useSession();
	const email = (data as { user?: { email?: string } } | null)?.user?.email;

	return (
		<div className="grid w-full gap-1.5 text-xs">
			<div className="flex justify-between gap-4 border-b border-border pb-1.5">
				<span className="text-muted-foreground">redirectTo</span>
				<code>{redirectTo}</code>
			</div>
			<div className="flex justify-between gap-4 border-b border-border pb-1.5">
				<span className="text-muted-foreground">session.user.email</span>
				<code>{email ?? "no session"}</code>
			</div>
			<div className="flex justify-between gap-4">
				<span className="text-muted-foreground">client</span>
				<code>{client ? "provided" : "missing"}</code>
			</div>
		</div>
	);
}

export function AuthProviderPreview() {
	return (
		<AuthProvider client={{ ...mockClient } as never} redirectTo="/dashboard">
			<ProviderProbe />
		</AuthProvider>
	);
}
