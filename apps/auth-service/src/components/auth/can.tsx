"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

/**
 * Permission gate for the UI. It is a convenience, never a control: anything it
 * hides must also be refused by the API, because a browser can always render
 * the button anyway.
 */
export interface CanProps {
	/** e.g. { board: ["delete"] } */
	permission: Record<string, string[]>;
	role: string | null;
	fallback?: React.ReactNode;
	children: React.ReactNode;
}

export function Can({ permission, role, fallback = null, children }: CanProps) {
	const { client } = useAuth();
	const [allowed, setAllowed] = useState<boolean | null>(null);
	const permissionKey = JSON.stringify(permission);

	useEffect(() => {
		if (!role) {
			setAllowed(false);
			return;
		}
		let cancelled = false;
		try {
			const result = (
				client as unknown as {
					organization: { checkRolePermission: (input: unknown) => boolean };
				}
			).organization.checkRolePermission({
				role,
				permissions: JSON.parse(permissionKey),
			});
			if (!cancelled) setAllowed(Boolean(result));
		} catch {
			if (!cancelled) setAllowed(false);
		}
		return () => {
			cancelled = true;
		};
	}, [client, role, permissionKey]);

	if (allowed === null) return null;
	return <>{allowed ? children : fallback}</>;
}
