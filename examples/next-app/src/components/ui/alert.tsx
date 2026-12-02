import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Two variants, because the registry components pass `variant="destructive"`
 * for errors and expect it to change the colours.
 */
export function Alert({
	className,
	variant = "default",
	...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: "default" | "destructive" }) {
	return (
		<div
			role="alert"
			className={cn(
				"relative w-full rounded-lg border px-4 py-3 text-sm",
				variant === "destructive"
					? "border-destructive/40 bg-destructive/10 text-destructive"
					: "bg-card",
				className,
			)}
			{...props}
		/>
	);
}

export function AlertTitle({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("font-medium", className)} {...props} />;
}

export function AlertDescription({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("text-sm", className)} {...props} />;
}
