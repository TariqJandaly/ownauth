import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "./auth-provider";
import { UserAvatar } from "./user-avatar";

export interface UserButtonProps {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  profileHref?: string;
  securityHref?: string;
  signInHref?: string;
}

export function UserButton({
  name,
  email,
  image,
  profileHref = "/profile",
  securityHref = "/profile#security",
  signInHref = "/auth/sign-in",
}: UserButtonProps) {
  const { client, onSuccess } = useAuth();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await client.signOut();
    setPending(false);
    onSuccess?.();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label="Account menu">
          <UserAvatar name={name} email={email} image={image} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{name ?? "Account"}</span>
          {email ? <span className="truncate text-xs text-muted-foreground">{email}</span> : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={profileHref}>Profile</a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={securityHref}>Security</a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {email ? (
          <DropdownMenuItem disabled={pending} onSelect={() => void signOut()}>
            {pending ? "Signing out..." : "Sign out"}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <a href={signInHref}>Sign in</a>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
