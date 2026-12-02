/**
 * The console talks to its own API over HTTP. One path for both first paint
 * and navigation, and the same endpoints curl can exercise.
 */
export class AdminApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
	}
}

export async function adminApi<T>(
	path: string,
	init: RequestInit & { json?: unknown } = {},
): Promise<T> {
	const { json, ...rest } = init;
	const response = await fetch(`/api/admin${path}`, {
		credentials: "include",
		...rest,
		headers: {
			...(json ? { "content-type": "application/json" } : {}),
			...rest.headers,
		},
		body: json ? JSON.stringify(json) : rest.body,
	});

	if (!response.ok) {
		let message = response.statusText;
		try {
			const body = (await response.json()) as { error?: string };
			message = body.error ?? message;
		} catch {
			// Non-JSON error body: keep the status text.
		}
		throw new AdminApiError(response.status, message);
	}

	if (response.status === 204) return undefined as T;
	return (await response.json()) as T;
}
