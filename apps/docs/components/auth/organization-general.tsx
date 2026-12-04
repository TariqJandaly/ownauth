"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Can } from "@/components/auth/can";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { slugify } from "@/lib/org";

export interface OrganizationGeneralProps {
	organizationId: string;
	viewerRole: string | null;
	/** Called after a successful save so the caller can refresh its shell. */
	onSaved?: () => void;
	/** Called after the organization is deleted. */
	onDeleted?: () => void;
}

export function OrganizationGeneral({
	organizationId,
	viewerRole,
	onSaved,
	onDeleted,
}: OrganizationGeneralProps) {
	const { client } = useAuth();
	const [name, setName] = useState("");
	const [slug, setSlug] = useState("");
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const result = await client.organization.getFullOrganization({
					query: { organizationId },
				});
				const org = result.data as {
					name?: string;
					slug?: string | null;
				} | null;
				if (!cancelled && org) {
					setName(org.name ?? "");
					setSlug(org.slug ?? "");
					setLoaded(true);
				}
			} catch (caught) {
				if (!cancelled)
					setError(caught instanceof Error ? caught.message : String(caught));
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [client, organizationId]);

	async function save(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		setMessage(null);
		try {
			const result = await client.organization.update({
				organizationId,
				data: { name: name.trim(), slug },
			});
			if (result.error)
				throw new Error(result.error.message ?? "Could not save");
			setMessage("Saved.");
			onSaved?.();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	async function destroy() {
		if (
			!window.confirm(
				"Delete this organization? Members lose access immediately.",
			)
		)
			return;
		setBusy(true);
		setError(null);
		try {
			const result = await client.organization.delete({ organizationId });
			if (result.error)
				throw new Error(result.error.message ?? "Could not delete");
			onDeleted?.();
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	if (!loaded) return <p className="text-muted-foreground text-sm">Loading…</p>;

	return (
		<div className="space-y-6">
			<form className="flex max-w-md flex-col gap-3" onSubmit={save}>
				<div className="flex flex-col gap-1.5">
					<Label htmlFor="org-general-name">Name</Label>
					<Input
						id="org-general-name"
						value={name}
						disabled={busy}
						onChange={(event) => setName(event.target.value)}
					/>
				</div>
				<div className="flex flex-col gap-1.5">
					<Label htmlFor="org-general-slug">URL</Label>
					<Input
						id="org-general-slug"
						value={slug}
						disabled={busy}
						onChange={(event) => setSlug(slugify(event.target.value))}
					/>
				</div>
				{error ? (
					<Alert variant="destructive">
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
				{message ? (
					<Alert>
						<AlertDescription>{message}</AlertDescription>
					</Alert>
				) : null}
				<Can permission={{ organization: ["update"] }} role={viewerRole}>
					<Button type="submit" disabled={busy} className="w-fit">
						{busy ? "Saving…" : "Save changes"}
					</Button>
				</Can>
			</form>

			<Can permission={{ organization: ["delete"] }} role={viewerRole}>
				<>
					<Separator />
					<div className="flex max-w-md flex-col gap-2">
						<p className="font-medium text-sm">Delete organization</p>
						<p className="text-muted-foreground text-xs">
							Removes the organization and every membership. Owner only.
						</p>
						<Button
							type="button"
							variant="destructive"
							size="sm"
							disabled={busy}
							className="w-fit"
							onClick={() => void destroy()}
						>
							Delete
						</Button>
					</div>
				</>
			</Can>
		</div>
	);
}
