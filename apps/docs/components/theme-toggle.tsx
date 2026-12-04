import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ThemeToggleProps {
	className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
	const { setTheme, resolvedTheme } = useTheme();
	const [mounted, setMounted] = useState(false);

	// The server cannot know the stored/system theme, so the icon is only decided
	// after mount. Rendering it earlier is a hydration mismatch.
	useEffect(() => setMounted(true), []);

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="outline"
					size="icon"
					className={className}
					aria-label="Change theme"
					title="Change theme"
				>
					{mounted && resolvedTheme === "dark" ? (
						<Moon className="size-4" />
					) : (
						<Sun className="size-4" />
					)}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onSelect={() => setTheme("light")}>
					<Sun className="size-4" /> Light
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => setTheme("dark")}>
					<Moon className="size-4" /> Dark
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => setTheme("system")}>
					<Monitor className="size-4" /> System
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
