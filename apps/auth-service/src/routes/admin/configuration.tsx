import { createFileRoute } from "@tanstack/react-router";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/configuration")({
	component: ConfigurationPage,
});

interface ConfigView {
	branding: { name: string; accent: string; accentDark: string | null };
	auth: {
		emailPassword: { enabled: boolean; requireEmailVerification: boolean };
		session: { expiresIn: number; updateAge: number };
		social: string[];
	};
	email: { provider: string; from: string | null; host: string | null };
	database: { mode: string; schema: string };
	plugins: string[];
	organization: {
		dynamicAccessControl: boolean;
		accessControl: Record<string, string[]>;
	};
	source: string;
}

const HOURS = 3600;

function Row({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<div className="flex items-start justify-between gap-4 border-b py-2 text-sm last:border-0">
			<span className="text-muted-foreground">{label}</span>
			<span className="text-right font-mono text-xs">{value}</span>
		</div>
	);
}

function ConfigurationPage() {
	const { data, loading, error } = useAdminData<ConfigView>("/configuration");
	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;
	if (loading && !data)
		return (
			<div className="p-6">
				<Skeleton className="h-64" />
			</div>
		);
	if (!data) return null;

	const warnings: string[] = [];
	if (!data.auth.emailPassword.requireEmailVerification) {
		warnings.push(
			"Email verification is off: an address is trusted the moment it is entered.",
		);
	}
	if (data.email.provider === "console") {
		warnings.push(
			"Mail goes to the container log. Reset and invitation links are not delivered anywhere.",
		);
	}
	if (data.database.mode === "dedicated") {
		warnings.push(
			"Dedicated database: auth tables cannot be joined with application tables in SQL.",
		);
	}

	return (
		<div className="space-y-6 p-6">
			<header>
				<h1 className="font-semibold text-lg">Configuration</h1>
				<p className="break-all text-muted-foreground text-sm">
					loaded from {data.source}
				</p>
			</header>

			{warnings.length > 0 ? (
				<Alert>
					<AlertTitle>Worth knowing about this deployment</AlertTitle>
					<AlertDescription>
						<ul className="list-disc pl-4 text-sm">
							{warnings.map((warning) => (
								<li key={warning}>{warning}</li>
							))}
						</ul>
					</AlertDescription>
				</Alert>
			) : null}

			<div className="grid gap-4 lg:grid-cols-2">
				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Branding</CardTitle>
					</CardHeader>
					<CardContent>
						<Row label="name" value={data.branding.name} />
						<Row
							label="accent"
							value={
								<span className="flex items-center gap-2">
									<span
										className="inline-block size-3 rounded-full border"
										style={{ background: data.branding.accent }}
									/>
									{data.branding.accent}
								</span>
							}
						/>
						<Row
							label="accent (dark)"
							value={data.branding.accentDark ?? ", "}
						/>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Authentication</CardTitle>
					</CardHeader>
					<CardContent>
						<Row
							label="email + password"
							value={data.auth.emailPassword.enabled ? "enabled" : "disabled"}
						/>
						<Row
							label="require verification"
							value={
								data.auth.emailPassword.requireEmailVerification ? "yes" : "no"
							}
						/>
						<Row
							label="session lifetime"
							value={`${Math.round(data.auth.session.expiresIn / HOURS)}h`}
						/>
						<Row
							label="session refresh"
							value={`${Math.round(data.auth.session.updateAge / HOURS)}h`}
						/>
						<Row
							label="social providers"
							value={
								data.auth.social.length ? data.auth.social.join(", ") : "none"
							}
						/>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Email</CardTitle>
					</CardHeader>
					<CardContent>
						<Row label="provider" value={data.email.provider} />
						<Row label="from" value={data.email.from ?? ", "} />
						<Row label="host" value={data.email.host ?? ", "} />
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="pb-2">
						<CardTitle className="text-sm">Database</CardTitle>
					</CardHeader>
					<CardContent>
						<Row label="mode" value={data.database.mode} />
						<Row
							label="schema"
							value={
								data.database.mode === "schema"
									? data.database.schema
									: "public"
							}
						/>
					</CardContent>
				</Card>
			</div>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Plugins</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-wrap gap-1.5">
					{data.plugins.map((plugin) => (
						<Badge key={plugin} variant="secondary">
							{plugin}
						</Badge>
					))}
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="pb-2">
					<CardTitle className="text-sm">Organization vocabulary</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2">
					<Row
						label="dynamic access control"
						value={
							data.organization.dynamicAccessControl ? "enabled" : "disabled"
						}
					/>
					{Object.entries(data.organization.accessControl).map(
						([resource, actions]) => (
							<Row key={resource} label={resource} value={actions.join(", ")} />
						),
					)}
					{Object.keys(data.organization.accessControl).length === 0 ? (
						<p className="text-muted-foreground text-xs">
							No custom resources declared; built-in roles only.
						</p>
					) : null}
				</CardContent>
			</Card>
		</div>
	);
}
