// One reference page per API group, from the OpenAPI document the service publishes.
// Same contract as the component pages: generated, so it cannot describe a route
// that does not exist or miss one that does.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const specPath = path.join(root, "public/openapi.json");
const outDir = path.join(root, "content/docs/reference/api");

if (!fs.existsSync(specPath)) {
	console.error("openapi.json missing, skipping the API reference");
	process.exit(0);
}

const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const schemas = spec.components?.schemas ?? {};
const prefix = (() => {
	const url = spec.servers?.[0]?.url ?? "/api/auth";
	return (url.startsWith("http") ? new URL(url).pathname : url).replace(/\/$/, "");
})();

const GROUPS = [
	{ slug: "authentication", title: "Authentication", match: /^\/(sign-up|sign-in|sign-out|get-session|list-sessions|revoke-session|revoke-other-sessions|revoke-sessions|change-email|change-password|set-password|delete-user|update-user|forget-password|reset-password|request-password-reset|send-verification-email|verify-email|verify-password|list-accounts|link-social|unlink-account|callback|account-info|error|update-session)/ },
	{ slug: "two-factor", title: "Two factor and passkeys", match: /^\/(two-factor|passkey)/ },
	{ slug: "organizations", title: "Organizations", match: /^\/organization/ },
	{ slug: "admin", title: "Admin", match: /^\/admin/ },
	{ slug: "api-keys", title: "API keys", match: /^\/api-key/ },
	{ slug: "jwks", title: "Tokens and JWKS", match: /^\/(jwks|token|get-access-token|refresh-token)/ },
];

const METHODS = ["get", "post", "put", "patch", "delete"];

const resolve = (node) => {
	if (!node) return {};
	if (node.$ref) {
		const name = node.$ref.split("/").pop();
		return schemas[name] ?? {};
	}
	return node;
};

const escape = (value) =>
	String(value ?? "")
		.replace(/\|/g, "\\|")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/\{/g, "\\{")
		.replace(/\}/g, "\\}");

const typeOf = (schema) => {
	const node = resolve(schema);
	if (node.anyOf) return node.anyOf.map(typeOf).join(" | ");
	if (node.oneOf) return node.oneOf.map(typeOf).join(" | ");
	if (node.enum) return node.enum.map((value) => JSON.stringify(value)).join(" | ");
	if (node.type === "array") return `${typeOf(node.items)}[]`;
	if (node.type) return node.type;
	if (node.properties) return "object";
	return "unknown";
};

const shape = (schema, depth = 0) => {
	const node = resolve(schema);
	if (node.properties && depth < 1) {
		return Object.entries(node.properties)
			.map(([key, value]) => `${key}: ${typeOf(value)}`)
			.join(", ");
	}
	return typeOf(node);
};

const parametersTable = (parameters = []) => {
	const rows = parameters.filter((parameter) => parameter.in !== "header");
	if (!rows.length) return "";
	const lines = rows.map((parameter) => {
		const schema = resolve(parameter.schema);
		return `| \`${parameter.name}\` | ${parameter.in} | ${parameter.required ? "yes" : "no"} | ${escape(shape(schema))} | ${escape(parameter.description ?? schema.description ?? "")} |`;
	});
	return `**Parameters**

| Name | In | Required | Type | Notes |
|---|---|---|---|---|
${lines.join("\n")}
`;
};

const bodyTable = (requestBody) => {
	const content = requestBody?.content?.["application/json"] ?? requestBody?.content?.["application/x-www-form-urlencoded"];
	if (!content) return "";
	const schema = resolve(content.schema);
	if (!schema.properties) return "";
	const required = new Set(schema.required ?? []);
	const lines = Object.entries(schema.properties).map(([name, raw]) => {
		const property = resolve(raw);
		return `| \`${name}\` | ${required.has(name) ? "yes" : "no"} | ${escape(shape(property))} | ${escape(property.description ?? "")} |`;
	});
	return `**Body**

| Field | Required | Type | Notes |
|---|---|---|---|
${lines.join("\n")}
`;
};

const responsesTable = (responses = {}) => {
	const lines = Object.entries(responses).map(([status, response]) => {
		const content = response.content?.["application/json"];
		const schema = content ? resolve(content.schema) : null;
		const detail = schema ? escape(shape(schema)) : "";
		return `| \`${status}\` | ${escape(response.description ?? "")} | ${detail} |`;
	});
	if (!lines.length) return "";
	return `**Responses**

| Status | Meaning | Returns |
|---|---|---|
${lines.join("\n")}
`;
};

const curlExample = (method, route, requestBody) => {
	const content = requestBody?.content?.["application/json"];
	const schema = content ? resolve(content.schema) : null;
	const required = new Set(schema?.required ?? []);
	const bodyObject = {};
	for (const [name, raw] of Object.entries(schema?.properties ?? {})) {
		if (!required.has(name)) continue;
		const type = typeOf(raw);
		bodyObject[name] = type.includes("boolean") ? false : type.includes("number") ? 0 : "string";
	}
	const hasBody = Object.keys(bodyObject).length > 0;
	const lines = [
		`curl -X ${method.toUpperCase()} "https://auth.example.com${prefix}${route}" \\`,
		'\t-H "content-type: application/json" \\',
		"\t-b cookies.txt \\",
	];
	if (hasBody) lines.push(`\t-d '${JSON.stringify(bodyObject)}'`);
	else lines[lines.length - 1] = "\t-b cookies.txt";
	return `\`\`\`bash\n${lines.join("\n")}\n\`\`\``;
};

fs.mkdirSync(outDir, { recursive: true });

const groups = new Map(GROUPS.map((group) => [group.slug, { ...group, operations: [] }]));
const other = { slug: "other", title: "Service", operations: [] };

for (const [route, methods] of Object.entries(spec.paths).sort(([a], [b]) => a.localeCompare(b))) {
	for (const method of METHODS) {
		const operation = methods[method];
		if (!operation) continue;
		const group = GROUPS.find((candidate) => candidate.match.test(route));
		const target = group ? groups.get(group.slug) : other;
		target.operations.push({ route, method, operation });
	}
}

let written = 0;
let operations = 0;

for (const group of [...groups.values(), other]) {
	if (!group.operations.length) continue;

	const sections = group.operations
		.map(({ route, method, operation }) => {
			operations += 1;
			const title = operation.summary ?? operation.operationId ?? `${method.toUpperCase()} ${route}`;
			const parts = [`### ${method.toUpperCase()} \`${prefix}${route}\`\n`];
			if (operation.description) parts.push(`${escape(operation.description)}\n`);
			if (operation.security?.length) {
				parts.push(
					`Session cookie required.${operation.security.some((entry) => entry.bearerAuth) ? " A bearer token is also accepted." : ""}\n`,
				);
			}
			const parameters = parametersTable(operation.parameters ?? []);
			const body = bodyTable(operation.requestBody);
			const responses = responsesTable(operation.responses);
			if (parameters) parts.push(parameters);
			if (body) parts.push(body);
			if (responses) parts.push(responses);
			parts.push(curlExample(method, route, operation.requestBody));
			return parts.join("\n");
		})
		.join("\n");

	const body = `---
title: ${group.title}
description: ${group.operations.length} operations, generated from the OpenAPI document this instance publishes.
---

Every route below is served by this instance under \`${prefix}\`. The document is at \`/api/openapi.json\`.

<Callout type="info">

Requests are same-origin by default: the browser sends the session cookie and the server checks \`Origin\`
against \`TRUSTED_ORIGINS\`. Server-to-server calls use a bearer token from \`POST /api/auth/token\` and must
send an explicit \`Origin\` header.

</Callout>

${sections}
`;

	fs.writeFileSync(path.join(outDir, `${group.slug}.mdx`), body);
	written += 1;
}

const order = [...groups.values(), other]
	.filter((group) => group.operations.length)
	.map((group) => group.slug);

fs.writeFileSync(
	path.join(outDir, "meta.json"),
	`${JSON.stringify({ title: "API", pages: ["index", ...order] }, null, "\t")}\n`,
);

console.log(`api reference: ${written} pages, ${operations} operations`);
