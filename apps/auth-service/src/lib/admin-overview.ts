import {
	type AdminAuditRow,
	type AdminOverview,
	getOverview,
	listAudit,
} from "@/lib/admin-data";
import { getConfig } from "@/lib/config";
import { getPool } from "@/lib/db";
import { health } from "@/lib/health";

function authSchema(): string {
	const { config } = getConfig();
	return config.database.mode === "schema"
		? `"${config.database.schema}"`
		: "public";
}

export interface SeriesPoint {
	day: string;
	signups: number;
}

export interface ConsoleOverview extends AdminOverview {
	series: SeriesPoint[];
	health: Awaited<ReturnType<typeof health>>;
	suspended: AdminAuditRow[];
}

/**
 * The dashboard view: the counts from the reviews milestone, plus a 14-day
 * signup series and the live health of the process that is serving them.
 */
export async function consoleOverview(): Promise<ConsoleOverview> {
	const base = await getOverview();
	const schema = authSchema();

	const { rows } = await getPool().query<SeriesPoint>(
		`SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
		        COALESCE(count(u.id), 0)::int AS signups
		   FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') AS d(day)
		   LEFT JOIN ${schema}."user" u
		          ON date_trunc('day', u."createdAt") = d.day
		  GROUP BY d.day ORDER BY d.day`,
	);

	const events = await listAudit({ limit: 40 });
	const suspended = events
		.filter((event) => event.metadata?.ok === false)
		.slice(0, 5);

	return { ...base, series: rows, health: await health(), suspended };
}
