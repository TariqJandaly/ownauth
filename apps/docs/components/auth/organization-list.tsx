"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/org";

export interface OrganizationRow {
	id: string;
	name: string;
	slug: string | null;
	logo?: string | null;
	role?: string;
	memberCount?: number;
}

export interface OrganizationListProps {
	onSelect?: (organization: OrganizationRow) => void;
	/** Rendered after the list, typically a create form. */
	footer?: React.ReactNode;
}

export function OrganizationList({ onSelect, footer }: OrganizationListProps) {
	const { client } = useAuth();
	const [rows, setRows] = useState<OrganizationRow[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const result = await client.organization.list();
				if (cancelled) return;
				setRows((result.data ?? []) as OrganizationRow[]);
			} catch (caught) {
				if (!cancelled)
					setError(caught instanceof Error ? caught.message : String(caught));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [client]);

	if (error) return <p className="text-destructive text-sm">{error}</p>;
	if (!rows) return <Skeleton className="h-24" />;

	if (rows.length === 0) {
		return (
			<div className="space-y-3">
				<p className="text-muted-foreground text-sm">
					You do not belong to an organization yet. Create one to start.
				</p>
				{footer}
			</div>
		);
	}

	return (
		<div className="space-y-3">
			<div className="divide-y rounded-md border">
				{rows.map((org) => (
					<div
						key={org.id}
						className="flex items-center justify-between gap-3 p-3"
					>
						<div className="flex min-w-0 items-center gap-3">
							<span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted font-medium text-xs">
								{initials(org.name)}
							</span>
							<div className="min-w-0">
								<p className="truncate font-medium text-sm">{org.name}</p>
								<p className="truncate text-muted-foreground text-xs">
									{org.slug ? `/${org.slug}` : "no slug"}
									{org.role ? ` · ${org.role}` : ""}
								</p>
							</div>
						</div>
						{onSelect ? (
							<Button size="sm" variant="outline" onClick={() => onSelect(org)}>
								Open
							</Button>
						) : null}
					</div>
				))}
			</div>
			{footer}
		</div>
	);
}
