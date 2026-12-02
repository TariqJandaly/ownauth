/**
 * Where this process reaches itself, versus where the world reaches it.
 *
 * BASE_URL is the public origin: it may be https, a domain, or a host port that
 * is only published outside the container. Calling BASE_URL from inside the
 * process therefore fails on any deployment where the public port differs from
 * the listening port — which is every reverse-proxied install, and was the
 * clean-room install too.
 */
export function internalOrigin(): string {
	const port = process.env.PORT ?? "3000";
	return `http://127.0.0.1:${port}`;
}

export function publicOrigin(): string {
	return (process.env.BASE_URL ?? internalOrigin()).replace(/\/$/, "");
}
