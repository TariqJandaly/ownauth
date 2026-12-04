"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { slugify } from "@/lib/org";

export interface CreateOrganizationProps {
	onCreated?: (organization: {
		id: string;
		name: string;
		slug: string | null;
	}) => void;
}

export function CreateOrganization({ onCreated }: CreateOrganizationProps) {
	const { client } = useAuth();
	const [name, setName] = useState("");
	const [slug, setSlug] = useState("");
	const [touchedSlug, setTouchedSlug] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const effectiveSlug = touchedSlug ? slug : slugify(name);

	async function submit(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const result = await client.organization.create({
				name: name.trim(),
				slug: effectiveSlug,
			});
			if (result.error)
				throw new Error(
					result.error.message ?? "Could not create the organization",
				);
			const created = result.data as
				| { id: string; name: string; slug: string | null }
				| undefined;
			setName("");
			setSlug("");
			setTouchedSlug(false);
			if (created) {
				await client.organization.setActive({ organizationId: created.id });
				onCreated?.(created);
			}
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setBusy(false);
		}
	}

	return (
		<form className="flex flex-col gap-3" onSubmit={submit}>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="org-name">Name</Label>
				<Input
					id="org-name"
					value={name}
					placeholder="Acme Studio"
					onChange={(event) => setName(event.target.value)}
					required
				/>
			</div>
			<div className="flex flex-col gap-1.5">
				<Label htmlFor="org-slug">URL</Label>
				<Input
					id="org-slug"
					value={effectiveSlug}
					placeholder="acme-studio"
					onChange={(event) => {
						setTouchedSlug(true);
						setSlug(slugify(event.target.value));
					}}
				/>
				<p className="text-muted-foreground text-xs">
					Used in links. Letters, numbers and hyphens.
				</p>
			</div>
			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
			<Button type="submit" disabled={busy || name.trim().length === 0}>
				{busy ? "Creating…" : "Create organization"}
			</Button>
		</form>
	);
}
