import { createFileRoute } from "@tanstack/react-router";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/trust")({
	component: TrustPage,
});

interface TrustReport {
	baseUrl: string | null;
	origins: {
		origin: string;
		valid: boolean;
		https: boolean;
		sameSite: boolean;
		note: string;
	}[];
	cookies: { enabled: boolean; domain: string | null; warnings: string[] };
	health: {
		status: string;
		version: string;
		uptimeSeconds: number;
		database: {
			ok: boolean;
			latencyMs: number | null;
			schema?: string;
			searchPath?: string;
		};
		config: {
			source: string;
			mode: string;
			schema: string;
			branding: string;
			plugins: string[];
			emailProvider: string;
		};
	};
	problems: string[];
}

function TrustPage() {
	const { data, loading, error } = useAdminData<TrustReport>("/trust");

	if (error) return <p className="p-6 text-destructive text-sm">{error}</p>;
	if (loading && !data)
		return (
			<div className="p-6">
				<Skeleton className="h-64" />
			</div>
		);
	if (!data) return null;

	return (
		<div className="space-y-6 p-6">
			<header>
				<h1 className="font-semibold text-lg">Trust</h1>
				<p className="text-muted-foreground text-sm">
					What this instance actually resolved. A mistyped origin fails silently
					in the browser, so it is shown here instead.
				</p>
			</header>

			{data.problems.length > 0 ? (
				<Alert variant="destructive">
					<AlertTitle>{data.problems.length} problem(s)</AlertTitle>
					<AlertDescription>
						<ul className="list-disc pl-4 text-sm">
							{data.problems.map((problem) => (
								<li key={problem}>{problem}</li>
							))}
						</ul>
					</AlertDescription>
				</Alert>
			) : (
				<Alert>
					<AlertTitle>No configuration problems detected</AlertTitle>
					<AlertDescription>
						Every trusted origin is well formed and shares this instance's
						cookie domain.
					</AlertDescription>
				</Alert>
			)}

			<div className="grid gap-4 lg:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle className="text-sm">Trusted origins</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						<div className="text-xs">
							<span className="text-muted-foreground">BASE_URL </span>
							<span className="font-mono">{data.baseUrl ?? "not set"}</span>
						</div>
						<Separator />
						{data.origins.length === 0 ? (
							<p className="text-muted-foreground text-xs">
								No origins configured.
							</p>
						) : (
							data.origins.map((origin) => (
								<div key={origin.origin} className="space-y-1">
									<div className="flex items-center gap-2">
										<span className="break-all font-mono text-xs">
											{origin.origin}
										</span>
										{origin.sameSite ? (
											<Badge variant="secondary">same site</Badge>
										) : (
											<Badge variant="outline">cross site</Badge>
										)}
									</div>
									<p className="text-muted-foreground text-xs">{origin.note}</p>
								</div>
							))
						)}
						<Separator />
						<div className="text-xs">
							<span className="text-muted-foreground">shared cookie </span>
							<span className="font-mono">
								{data.cookies.enabled ? data.cookies.domain : "host-only"}
							</span>
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle className="text-sm">Instance</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-xs">
						<Row label="version" value={data.health.version} />
						<Row label="status" value={data.health.status} />
						<Row
							label="uptime"
							value={`${Math.round(data.health.uptimeSeconds / 60)}m`}
						/>
						<Row
							label="database"
							value={`${data.health.database.ok ? "ok" : "down"} · ${data.health.database.latencyMs ?? ", "}ms`}
						/>
						<Row label="schema" value={data.health.database.schema ?? ", "} />
						<Row
							label="search_path"
							value={data.health.database.searchPath ?? ", "}
						/>
						<Row label="config" value={data.health.config.source} />
						<Row label="email" value={data.health.config.emailProvider} />
						<Row
							label="plugins"
							value={data.health.config.plugins.join(", ")}
						/>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}

function Row({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex items-start justify-between gap-4">
			<span className="text-muted-foreground">{label}</span>
			<span className="break-all text-right font-mono">{value}</span>
		</div>
	);
}
