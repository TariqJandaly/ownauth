import { Callout } from "fumadocs-ui/components/callout";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import { ComponentProps } from "./components/component-props";
import { Live } from "./components/live-preview";
import { ComponentReference } from "./components/reference-gallery";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";

export function getMDXComponents(components?: MDXComponents): MDXComponents {
	return {
		...defaultMdxComponents,
		Callout,
		Tabs,
		Tab,
		ComponentProps,
		Live,
		ComponentReference,
		...components,
	};
}
