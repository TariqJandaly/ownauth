import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeAuthError } from "@/lib/auth-errors";
import { AuthCard } from "./auth-card";
import { useAuth } from "./auth-provider";

export interface ResetPasswordProps {
  token: string;
  /** Where to send the user once the password is changed. */
  signInHref?: string;
}

export function ResetPassword({ token, signInHref = "/auth/sign-in" }: ResetPasswordProps) {
  const { client, onError } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      setMessage("Passwords do not match.");
      return;
    }
    setPending(true);
    setMessage(null);

    const { error } = await client.resetPassword({ newPassword: password, token });
    setPending(false);
    if (error) {
      const described = describeAuthError(error);
      setMessage(described.message);
      onError?.(described.message);
      return;
    }
    setDone(true);
  }

  return (
    <AuthCard
      title={done ? "Password updated" : "Choose a new password"}
      description={done ? "You can now sign in with your new password." : "Pick something you have not used before."}
      notice={
        message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <a className="underline underline-offset-4" href={signInHref}>
          {done ? "Continue to sign in" : "Back to sign in"}
        </a>
      }
    >
      {done ? null : (
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reset-password">New password</Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reset-confirm">Confirm password</Label>
            <Input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending || !token}>
            {pending ? "Saving..." : "Set new password"}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
