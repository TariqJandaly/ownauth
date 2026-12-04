import { Callout } from "fumadocs-ui/components/callout";
import { Live } from "./components/live-preview";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";

export function getMDXComponents(components?: MDXComponents): MDXComponents {
	return {
		...defaultMdxComponents,
		Callout,
		Live,
		...components,
	};
}
