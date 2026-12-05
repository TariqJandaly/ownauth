import { getConfig } from "./config";

export interface MailMessage {
	to: string;
	subject: string;
	text: string;
	/** Optional HTML body. Providers that support it send this and keep `text` as the fallback. */
	html?: string;
}

/**
 * M0 supports the console provider (prints the link) and Resend over fetch.
 * SMTP lands with the email block in M1.
 */
export async function sendMail(message: MailMessage): Promise<void> {
	const { config } = getConfig();
	const from =
		config.email.from ?? `${config.branding.name} <noreply@localhost>`;

	switch (config.email.provider) {
		case "console": {
			console.info(
				`[mail] to=${message.to} subject="${message.subject}"\n${message.text}\n`,
			);
			return;
		}
		case "resend": {
			const apiKey = process.env.RESEND_API_KEY;
			if (!apiKey)
				throw new Error(
					"RESEND_API_KEY is required when email.provider is resend",
				);
			const response = await fetch("https://api.resend.com/emails", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${apiKey}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					from,
					to: message.to,
					subject: message.subject,
					text: message.text,
					html: message.html,
				}),
			});
			if (!response.ok) {
				throw new Error(
					`Resend rejected the message: ${response.status} ${await response.text()}`,
				);
			}
			return;
		}
		case "smtp": {
			// Imported lazily so the console provider needs no mail dependency at boot.
			const { createTransport } = await import("nodemailer");
			const transport = createTransport({
				host: config.email.host,
				port: config.email.port,
				secure: config.email.port === 465,
				auth: process.env.SMTP_USER
					? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
					: undefined,
			});
			await transport.sendMail({
				from,
				to: message.to,
				subject: message.subject,
				text: message.text,
				html: message.html,
			});
			return;
		}
		default:
			throw new Error(
				`email.provider "${config.email.provider}" is not implemented in this build; use console, resend or smtp`,
			);
	}
}
