import { describe, expect, it } from "vitest";
import { invitationEmail, resetEmail, verificationEmail } from "../email-templates.js";

const brand = { name: "ownauth", accent: "#ff4d94" };

describe("verificationEmail", () => {
	const message = verificationEmail({ brand, url: "https://auth.example.com/verify?token=abc" });

	it("puts the link in both bodies", () => {
		expect(message.html).toContain('href="https://auth.example.com/verify?token=abc"');
		expect(message.text).toContain("https://auth.example.com/verify?token=abc");
	});

	it("names the product in the subject", () => {
		expect(message.subject).toBe("Verify your email for ownauth");
	});

	it("uses the configured accent", () => {
		expect(message.html).toContain("#ff4d94");
	});

	it("falls back to a neutral accent when the value is not a colour", () => {
		const unsafe = verificationEmail({
			brand: { name: "x", accent: "red; background-image: url(evil)" },
			url: "https://example.com",
		});
		expect(unsafe.html).not.toContain("background-image");
		expect(unsafe.html).toContain("#171717");
	});
});

describe("escaping", () => {
	it("escapes the product name", () => {
		const message = verificationEmail({
			brand: { name: '<script>alert("x")</script>' },
			url: "https://example.com",
		});
		expect(message.html).not.toContain("<script>");
		expect(message.html).toContain("&lt;script&gt;");
	});

	it("escapes the invitation fields", () => {
		const message = invitationEmail({
			brand,
			url: "https://app.example.com/accept",
			organization: "Acme <img src=x onerror=alert(1)>",
			inviter: "Nadia & Co",
			role: "admin",
		});
		expect(message.html).not.toContain("<img src=x");
		expect(message.html).toContain("Acme &lt;img");
		expect(message.html).toContain("Nadia &amp; Co");
	});
});

describe("resetEmail", () => {
	it("states the expiry and that no action is needed if unexpected", () => {
		const message = resetEmail({ brand, url: "https://auth.example.com/reset?t=1", expiresInMinutes: 30 });
		expect(message.html).toContain("expires in 30 minutes");
		expect(message.text).toContain("If this was not you, no action is needed.");
	});
});

describe("invitationEmail", () => {
	it("names the organization and the role", () => {
		const message = invitationEmail({
			brand,
			url: "https://app.example.com/accept?id=inv_1",
			organization: "Acme Studio",
			inviter: "Nadia",
			role: "member",
		});
		expect(message.subject).toBe("Join Acme Studio on ownauth");
		expect(message.text).toContain("Nadia invited you to join Acme Studio as member.");
	});

	it("survives a missing inviter and role", () => {
		const message = invitationEmail({
			brand,
			url: "https://app.example.com/accept?id=inv_2",
			organization: "Acme Studio",
		});
		expect(message.text).toContain("You have been invited to join Acme Studio.");
		expect(message.subject).toBe("Join Acme Studio on ownauth");
	});
});
