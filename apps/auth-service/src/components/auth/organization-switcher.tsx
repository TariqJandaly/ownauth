"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/org";

export interface OrganizationSummary {
	id: string;
	name: string;
	slug: string | null;
	role?: string;
}

export interface OrganizationSwitcherProps {
	/** Called after the active organization changes. */
	onChange?: (organization: OrganizationSummary | null) => void;
	/** Rendered when the user belongs to nothing. */
	emptyLabel?: string;
}

/**
 * Lists the organizations the session belongs to and switches the active one.
 * The active organization is server state (`set-active`), not local state, so a
 * reload and a second tab agree with the UI.
 */
export function OrganizationSwitcher({
	onChange,
	emptyLabel = "No organizations",
}: OrganizationSwitcherProps) {
	const { client } = useAuth();
	const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
	const [activeId, setActiveId] = useState<string | null>(null);
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const list = await client.organization.list();
				const rows = (list.data ?? []) as OrganizationSummary[];
				if (cancelled) return;
				setOrganizations(rows);
				const active = await client.organization.getActiveMember();
				if (!cancelled && active?.data?.organizationId) {
					setActiveId(active.data.organizationId);
				}
			} catch (caught) {
				if (!cancelled)
					setError(caught instanceof Error ? caught.message : String(caught));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [client]);

	const active = organizations.find((org) => org.id === activeId) ?? null;

	async function select(org: OrganizationSummary) {
		setBusy(true);
		setError(null);
		try {
			await client.organization.setActive({ organizationId: org.id });
			setActiveId(org.id);
			setOpen(false);
			onChange?.(org);
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="relative w-full">
			<Button
				type="button"
				variant="outline"
				className="w-full justify-between"
				onClick={() => setOpen((value) => !value)}
				aria-expanded={open}
			>
				<span className="flex min-w-0 items-center gap-2">
					<span className="flex size-6 shrink-0 items-center justify-center rounded bg-muted font-medium text-[10px]">
						{initials(active?.name ?? emptyLabel)}
					</span>
					<span className="truncate">{active?.name ?? emptyLabel}</span>
				</span>
				<span className="text-muted-foreground text-xs">
					{organizations.length}
				</span>
			</Button>

			{open ? (
				<div className="absolute inset-x-0 top-full z-50 mt-1 rounded-md border bg-popover p-1 shadow-md">
					{organizations.length === 0 ? (
						<p className="px-2 py-3 text-muted-foreground text-xs">
							You do not belong to an organization yet.
						</p>
					) : (
						organizations.map((org) => (
							<button
								key={org.id}
								type="button"
								disabled={busy}
								className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted disabled:opacity-50"
								onClick={() => void select(org)}
							>
								<span className="truncate">{org.name}</span>
								{org.id === activeId ? (
									<span className="text-muted-foreground text-xs">active</span>
								) : null}
							</button>
						))
					)}
					{error ? (
						<p className="px-2 py-1 text-destructive text-xs">{error}</p>
					) : null}
				</div>
			) : null}
		</div>
	);
}
