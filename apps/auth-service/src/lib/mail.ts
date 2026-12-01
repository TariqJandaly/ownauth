import { getConfig } from "./config";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * M0 supports the console provider (prints the link) and Resend over fetch.
 * SMTP lands with the email block in M1.
 */
export async function sendMail(message: MailMessage): Promise<void> {
  const { config } = getConfig();
  const from = config.email.from ?? `${config.branding.name} <noreply@localhost>`;

  switch (config.email.provider) {
    case "console": {
      console.info(
        `[mail] to=${message.to} subject="${message.subject}"\n${message.text}\n`,
      );
      return;
    }
    case "resend": {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) throw new Error("RESEND_API_KEY is required when email.provider is resend");
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text }),
      });
      if (!response.ok) {
        throw new Error(`Resend rejected the message: ${response.status} ${await response.text()}`);
      }
      return;
    }
    default:
      throw new Error(
        `email.provider "${config.email.provider}" is not implemented in this build; use console or resend`,
      );
  }
}
