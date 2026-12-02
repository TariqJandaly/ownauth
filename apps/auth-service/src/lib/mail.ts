import { getConfig } from "./config";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Three providers: console (writes the link to the service log), resend (HTTP
 * API) and smtp (nodemailer). SMTP is imported lazily so a console deployment
 * carries no mail dependency at boot.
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
      });
      return;
    }
    default:
      throw new Error(
        `email.provider "${config.email.provider}" is not a supported provider; use console, resend or smtp`,
      );
  }
}
