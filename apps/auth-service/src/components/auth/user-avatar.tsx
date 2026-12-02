import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initialsOf } from "@/lib/sessions";

export interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  className?: string;
}

export function UserAvatar({ name, email, image, className }: UserAvatarProps) {
  return (
    <Avatar className={className}>
      {image ? <AvatarImage src={image} alt={name ?? "User avatar"} /> : null}
      <AvatarFallback>{initialsOf(name, email)}</AvatarFallback>
    </Avatar>
  );
}
