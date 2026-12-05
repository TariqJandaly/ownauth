/**
 * Transactional email bodies.
 *
 * Kept in `core` because they are pure text: no database, no provider, no
 * configuration object. Every value that comes from a user or an operator is
 * escaped, and every message ships a plain-text alternative, because a growing
 * share of clients refuse HTML or render it as a wall of text.
 */

export interface EmailBrand {
	name: string;
	accent?: string | null;
}

export interface EmailCopy {
	subject?: string;
	heading?: string;
	intro?: string;
}

/** Fills {placeholders}; unknown ones are left alone so a typo is visible. */
export function fillCopy(template: string, values: Record<string, string | number>): string {
	return template.replace(/\{(\w+)\}/g, (match, key: string) =>
		key in values ? String(values[key]) : match,
	);
}

export interface EmailContent {
	subject: string;
	html: string;
	text: string;
}

const escapeHtml = (value: string): string =>
	value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");

const accentOf = (brand: EmailBrand): string => {
	const value = brand.accent ?? "#171717";
	return /^#[0-9a-fA-F]{3,8}$/.test(value) ? value : "#171717";
};

function layout(input: {
	brand: EmailBrand;
	heading: string;
	body: string[];
	action: { label: string; url: string };
	footnote?: string;
}): string {
	const name = escapeHtml(input.brand.name);
	const accent = accentOf(input.brand);
	const url = escapeHtml(input.action.url);

	const paragraphs = input.body
		.map(
			(line) =>
				`<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#3f3f46;">${line}</p>`,
		)
		.join("\n");

	return `<!doctype html>
<html lang="en">
	<body style="margin:0;padding:0;background:#f4f4f5;">
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 12px;">
			<tr>
				<td align="center">
					<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e4e7;border-radius:10px;">
						<tr>
							<td style="height:3px;background:${accent};border-radius:10px 10px 0 0;"></td>
						</tr>
						<tr>
							<td style="padding:32px 32px 8px;">
								<p style="margin:0 0 24px;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;color:#71717a;">${name}</p>
								<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:#18181b;">${escapeHtml(input.heading)}</h1>
								${paragraphs}
								<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
									<tr>
										<td style="border-radius:8px;background:${accent};">
											<a href="${url}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(input.action.label)}</a>
										</td>
									</tr>
								</table>
								<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#71717a;">If the button does not work, open this link:</p>
								<p style="margin:0 0 24px;font-size:13px;line-height:20px;word-break:break-all;">
									<a href="${url}" style="color:#18181b;">${url}</a>
								</p>
								${input.footnote ? `<p style="margin:0 0 24px;font-size:13px;line-height:20px;color:#71717a;">${input.footnote}</p>` : ""}
							</td>
						</tr>
						<tr>
							<td style="padding:0 32px 28px;">
								<hr style="border:0;border-top:1px solid #e4e4e7;margin:0 0 16px;" />
								<p style="margin:0;font-size:12px;line-height:18px;color:#a1a1aa;">Sent by ${name}. If you were not expecting this message, ignore it.</p>
							</td>
						</tr>
					</table>
				</td>
			</tr>
		</table>
	</body>
</html>`;
}

export function verificationEmail(input: {
	brand: EmailBrand;
	url: string;
	expiresInMinutes?: number;
	copy?: EmailCopy;
}): EmailContent {
	const minutes = input.expiresInMinutes ?? 60;
	const plain = { name: input.brand.name, url: input.url, expires: `${minutes} minutes` };
	const safe = { ...plain, name: escapeHtml(input.brand.name), url: escapeHtml(input.url) };

	const subject = fillCopy(input.copy?.subject ?? `Verify your email for ${input.brand.name}`, plain);
	const heading = fillCopy(input.copy?.heading ?? "Confirm your email address", safe);
	const intro = fillCopy(
		input.copy?.intro ?? `Open the link below to finish setting up your ${safe.name} account.`,
		safe,
	);

	return {
		subject,
		html: layout({
			brand: input.brand,
			heading,
			body: [intro],
			action: { label: "Verify email", url: input.url },
			footnote: `The link expires in ${minutes} minutes and can be used once.`,
		}),
		text: [
			fillCopy(input.copy?.heading ?? "Confirm your email address", plain),
			"",
			fillCopy(input.copy?.intro ?? `Open the link below to finish setting up your ${input.brand.name} account.`, plain),
			"",
			input.url,
			"",
			`The link expires in ${minutes} minutes and can be used once.`,
		].join("\n"),
	};
}

export function resetEmail(input: {
	brand: EmailBrand;
	url: string;
	expiresInMinutes?: number;
	copy?: EmailCopy;
}): EmailContent {
	const minutes = input.expiresInMinutes ?? 60;
	const plain = { name: input.brand.name, url: input.url, expires: `${minutes} minutes` };
	const safe = { ...plain, name: escapeHtml(input.brand.name), url: escapeHtml(input.url) };

	const subject = fillCopy(input.copy?.subject ?? `Reset your ${input.brand.name} password`, plain);
	const heading = fillCopy(input.copy?.heading ?? "Choose a new password", safe);
	const intro = fillCopy(
		input.copy?.intro ??
			`Someone asked to reset the password for your ${safe.name} account.
				If this was not you, no action is needed. Your password stays as it is.`,
		safe,
	);

	return {
		subject,
		html: layout({
			brand: input.brand,
			heading,
			body: [intro],
			action: { label: "Set a new password", url: input.url },
			footnote: `The link expires in ${minutes} minutes and can be used once.`,
		}),
		text: [
			heading,
			"",
			fillCopy(
				input.copy?.intro ??
					`Someone asked to reset the password for your ${input.brand.name} account. If this was not you, no action is needed.`,
				plain,
			),
			"",
			input.url,
			"",
			`The link expires in ${minutes} minutes and can be used once.`,
		].join("\n"),
	};
}

export function invitationEmail(input: {
	brand: EmailBrand;
	url: string;
	organization: string;
	inviter?: string | null;
	role?: string | null;
	expiresInDays?: number;
	copy?: EmailCopy;
}): EmailContent {
	const days = input.expiresInDays ?? 7;
	const plain = {
		name: input.brand.name,
		url: input.url,
		org: input.organization,
		inviter: input.inviter ?? "",
		role: input.role ?? "",
		expires: `${days} days`,
	};
	const safe = {
		...plain,
		name: escapeHtml(input.brand.name),
		url: escapeHtml(input.url),
		org: escapeHtml(input.organization),
		inviter: escapeHtml(input.inviter ?? ""),
		role: escapeHtml(input.role ?? ""),
	};

	const defaultSubject = `Join ${input.organization} on ${input.brand.name}`;
	const defaultHeading = `Join ${safe.org}`;
	const defaultIntro = input.inviter
		? `${safe.inviter} invited you to join <strong>${safe.org}</strong>${input.role ? ` as ${safe.role}` : ""}.`
		: `You have been invited to join <strong>${safe.org}</strong>${input.role ? ` as ${safe.role}` : ""}.`;

	const subject = fillCopy(input.copy?.subject ?? defaultSubject, plain);
	const heading = fillCopy(input.copy?.heading ?? defaultHeading, safe);
	const intro = fillCopy(input.copy?.intro ?? defaultIntro, safe);

	return {
		subject,
		html: layout({
			brand: input.brand,
			heading,
			body: [intro, "Accepting adds you to the organization with the permissions that role carries."],
			action: { label: "Accept invitation", url: input.url },
			footnote: `The invitation expires in ${days} days.`,
		}),
		text: [
			fillCopy(
				input.copy?.intro ??
					`${input.inviter ? `${input.inviter} invited you` : "You have been invited"} to join ${input.organization}${input.role ? ` as ${input.role}` : ""}.`,
				plain,
			),
			"",
			input.url,
			"",
			`The invitation expires in ${days} days.`,
		].join("\n"),
	};
}
