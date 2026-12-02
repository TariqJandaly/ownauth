// Bundled copy of packages/core/src/errors.ts — shipped so registry consumers
// need no dependency on an unpublished package. Keep the two identical.
/**
 * Better Auth returns machine codes. Users read sentences.
 * Every code we know maps to something a person can act on; unknown codes fall
 * back on HTTP status so a new upstream error never renders as "undefined".
 */
export interface AuthErrorShape {
	code?: string;
	message?: string;
	status?: number;
}

const BY_CODE: Record<string, string> = {
	INVALID_EMAIL_OR_PASSWORD:
		"That email and password combination is not correct.",
	INVALID_EMAIL: "Enter a valid email address.",
	INVALID_PASSWORD: "That password is not correct.",
	EMAIL_NOT_VERIFIED:
		"Verify your email address before signing in. Check your inbox.",
	EMAIL_ALREADY_VERIFIED: "That email address is already verified.",
	USER_ALREADY_EXISTS: "An account with that email address already exists.",
	USER_NOT_FOUND: "No account matches those details.",
	PASSWORD_TOO_SHORT: "That password is too short.",
	PASSWORD_TOO_LONG: "That password is too long.",
	INVALID_TOKEN: "That link is not valid. Request a new one.",
	TOKEN_EXPIRED: "That link has expired. Request a new one.",
	SESSION_EXPIRED: "Your session expired. Sign in again.",
	INVALID_TWO_FACTOR_CODE: "That code is not correct.",
	INVALID_BACKUP_CODE:
		"That recovery code has already been used or is not valid.",
	TOO_MANY_ATTEMPTS: "Too many attempts. Wait a moment and try again.",
	TOO_MANY_REQUESTS: "Too many requests. Wait a moment and try again.",
	INVALID_OTP: "That code is not correct.",
	OTP_EXPIRED: "That code expired. Request a new one.",
	CREDENTIAL_ACCOUNT_NOT_FOUND:
		"This account has no password set. Use your sign-in provider.",
	ACCOUNT_NOT_FOUND: "No linked account matches that provider.",
	PROVIDER_NOT_FOUND: "That sign-in provider is not enabled.",
	ORGANIZATION_NOT_FOUND: "That organization no longer exists.",
	USER_NOT_IN_ORGANIZATION: "You are not a member of that organization.",
	INVITATION_NOT_FOUND: "That invitation is no longer valid.",
	MEMBER_NOT_FOUND: "That member is no longer in the organization.",
	PASSKEY_NOT_FOUND: "No passkey is registered for this account.",
	AUTHENTICATION_FAILED: "We could not complete that. Try again.",
	// A 403 with this code is a deployment misconfiguration, not a permissions
	// problem: the browser's origin is absent from BASE_URL / TRUSTED_ORIGINS.
	INVALID_ORIGIN:
		"This address is not allowed to sign in here. The service's BASE_URL and TRUSTED_ORIGINS must include the URL you are using.",
	FORBIDDEN: "This action is not allowed for your account.",
	USER_BANNED: "This account has been suspended.",
};

const BY_STATUS: Record<number, string> = {
	400: "That request was not valid. Check the details and try again.",
	401: "Sign in to continue.",
	403: "You do not have permission to do that.",
	404: "We could not find what you were looking for.",
	409: "That conflicts with something that already exists.",
	429: "Too many attempts. Wait a moment and try again.",
	500: "Something went wrong on our side. Try again.",
};

const NETWORK =
	"Could not reach the server. Check your connection and try again.";

export interface DescribedError {
	code: string;
	message: string;
	/** True when retrying immediately is pointless. */
	terminal: boolean;
}

function asShape(error: unknown): AuthErrorShape {
	if (typeof error === "string") return { message: error };
	if (error && typeof error === "object") return error as AuthErrorShape;
	return {};
}

export function describeAuthError(error: unknown): DescribedError {
	const shape = asShape(error);
	const code = (shape.code ?? "").toUpperCase();

	if (code && BY_CODE[code]) {
		return {
			code,
			message: BY_CODE[code] as string,
			terminal: code !== "TOO_MANY_REQUESTS",
		};
	}
	if (shape.status && BY_STATUS[shape.status]) {
		return {
			code: code || `HTTP_${shape.status}`,
			message: BY_STATUS[shape.status] as string,
			terminal: shape.status < 500,
		};
	}
	// A thrown fetch failure has no status and no code.
	if (!shape.status && !code) {
		return { code: "NETWORK", message: NETWORK, terminal: false };
	}
	return {
		code: code || "UNKNOWN",
		message: shape.message?.trim() || "Something went wrong. Try again.",
		terminal: false,
	};
}

export const KNOWN_ERROR_CODES = Object.keys(BY_CODE);
