import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { describeAuthError } from "@/lib/auth-errors";
import { useAuth } from "./auth-provider";
import { UserAvatar } from "./user-avatar";

export interface AccountSettingsProps {
  initialName?: string | null;
  initialImage?: string | null;
  email?: string | null;
  /** Where the change-email link should return to. */
  emailCallbackPath?: string;
}

export function AccountSettings({
  initialName,
  initialImage,
  email,
  emailCallbackPath = "/profile",
}: AccountSettingsProps) {
  const { client, onError } = useAuth();
  const [name, setName] = useState(initialName ?? "");
  const [image, setImage] = useState(initialImage ?? "");
  const [newEmail, setNewEmail] = useState("");
  const [profileState, setProfileState] = useState<"idle" | "saving" | "saved">("idle");
  const [emailState, setEmailState] = useState<"idle" | "saving" | "sent">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfileState("saving");
    setError(null);

    const { error: updateError } = await client.updateUser({ name, image: image || undefined });
    if (updateError) {
      const described = describeAuthError(updateError);
      setError(described.message);
      onError?.(described.message);
      setProfileState("idle");
      return;
    }
    setProfileState("saved");
    setMessage("Profile updated.");
  }

  async function changeEmail(event: React.FormEvent) {
    event.preventDefault();
    setEmailState("saving");
    setError(null);

    const callbackURL =
      typeof window !== "undefined"
        ? `${window.location.origin}${emailCallbackPath}`
        : emailCallbackPath;
    const { error: changeError } = await client.changeEmail({ newEmail, callbackURL });
    if (changeError) {
      const described = describeAuthError(changeError);
      setError(described.message);
      onError?.(described.message);
      setEmailState("idle");
      return;
    }
    setEmailState("sent");
    setMessage(`Confirmation sent. Open the link sent to ${newEmail} to finish the change.`);
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {message && !error ? (
        <Alert>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      <form className="flex flex-col gap-4" onSubmit={saveProfile}>
        <div className="flex items-center gap-4">
          <UserAvatar name={name} email={email} image={image} className="size-12" />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{email ?? "No email on file"}</span>
            <span className="text-xs text-muted-foreground">Avatar comes from the image URL below.</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-name">Name</Label>
          <Input
            id="account-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setProfileState("idle");
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-image">Avatar URL</Label>
          <Input
            id="account-image"
            type="url"
            placeholder="https://example.com/avatar.png"
            value={image}
            onChange={(event) => {
              setImage(event.target.value);
              setProfileState("idle");
            }}
          />
        </div>
        <Button type="submit" className="self-start" disabled={profileState === "saving"}>
          {profileState === "saving" ? "Saving..." : profileState === "saved" ? "Saved" : "Save changes"}
        </Button>
      </form>

      <Separator />

      <form className="flex flex-col gap-4" onSubmit={changeEmail}>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Email address</span>
          <span className="text-xs text-muted-foreground">
            Changing it requires confirming the new address.
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="account-email">New email</Label>
          <Input
            id="account-email"
            type="email"
            placeholder={email ?? "you@example.com"}
            value={newEmail}
            onChange={(event) => {
              setNewEmail(event.target.value);
              setEmailState("idle");
            }}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          className="self-start"
          disabled={emailState === "saving" || newEmail.length === 0}
        >
          {emailState === "saving" ? "Sending..." : emailState === "sent" ? "Confirmation sent" : "Send confirmation"}
        </Button>
      </form>
    </div>
  );
}
