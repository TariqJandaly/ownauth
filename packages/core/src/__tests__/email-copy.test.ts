import { describe, expect, it } from "vitest";
import { fillCopy, resetEmail, verificationEmail } from "../email-templates.js";

describe("fillCopy", () => {
	it("replaces known placeholders", () => {
		expect(fillCopy("Hello {name}, see {url}", { name: "Acme", url: "https://x.test" })).toBe(
			"Hello Acme, see https://x.test",
		);
	});

	it("leaves unknown placeholders visible", () => {
		expect(fillCopy("Hello {nmae}", { name: "Acme" })).toBe("Hello {nmae}");
	});
});

describe("copy overrides", () => {
	it("overrides the verification subject and heading", () => {
		const message = verificationEmail({
			brand: { name: "Acme" },
			url: "https://acme.test/verify",
			copy: { subject: "Confirm {name} access", heading: "One click, {name}" },
		});
		expect(message.subject).toBe("Confirm Acme access");
		expect(message.html).toContain("One click, Acme");
	});

	it("keeps the default layout and link when only the intro changes", () => {
		const message = resetEmail({
			brand: { name: "Acme" },
			url: "https://acme.test/reset?t=1",
			copy: { intro: "Use the button below." },
		});
		expect(message.html).toContain("Use the button below.");
		expect(message.html).toContain('href="https://acme.test/reset?t=1"');
		expect(message.subject).toBe("Reset your Acme password");
	});
});
