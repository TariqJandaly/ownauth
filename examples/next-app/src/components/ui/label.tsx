import type * as React from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the caller passes htmlFor
		<label className={cn("font-medium text-sm leading-none", className)} {...props} />
	);
}
