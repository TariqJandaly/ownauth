const dateFormat = new Intl.DateTimeFormat("en", {
	dateStyle: "medium",
	timeStyle: "short",
});

export function formatDate(value: string | null | undefined): string {
	if (!value) return ", ";
	const parsed = new Date(value);
	return Number.isNaN(parsed.getTime()) ? ", " : dateFormat.format(parsed);
}

export function relative(value: string | null | undefined): string {
	if (!value) return ", ";
	const then = new Date(value).getTime();
	if (Number.isNaN(then)) return ", ";
	const seconds = Math.round((Date.now() - then) / 1000);
	if (seconds < 60) return "just now";
	const minutes = Math.round(seconds / 60);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	return `${Math.round(hours / 24)}d ago`;
}

/** Forward-looking duration, for expiry columns. `relative` cannot express them. */
export function until(value: string | null | undefined): string {
	if (!value) return ", ";
	const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
	if (Number.isNaN(seconds)) return ", ";
	if (seconds <= 0) return "expired";
	if (seconds < 3600) return `in ${Math.round(seconds / 60)}m`;
	if (seconds < 86_400) return `in ${Math.round(seconds / 3600)}h`;
	return `in ${Math.round(seconds / 86_400)}d`;
}
