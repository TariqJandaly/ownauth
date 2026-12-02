import { createServerFn } from "@tanstack/react-start";
import { getConfig } from "./config";

/**
 * Read by route guards on the server. Preview screens are a development and
 * demo surface: a production deployment turns them off and the customer's own
 * app hosts the sign-in UI instead.
 */
export const readUiFlags = createServerFn({ method: "GET" }).handler(() => {
	const { config } = getConfig();
	return { preview: config.ui.preview };
});
