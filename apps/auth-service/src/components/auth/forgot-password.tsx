import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeAuthError } from "@/lib/auth-errors";
import { AuthCard } from "./auth-card";
import { useAuth } from "./auth-provider";

export interface ForgotPasswordProps {
  /** Where the emailed link should return to. */
  resetPath?: string;
  signInHref?: string;
}

export function ForgotPassword({ resetPath = "/auth/reset-password", signInHref = "/auth/sign-in" }: ForgotPasswordProps) {
  const { client, onError } = useAuth();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);

    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}${resetPath}` : resetPath;
    const { error } = await client.requestPasswordReset({ email, redirectTo });

    setPending(false);
    if (error) {
      const described = describeAuthError(error);
      setMessage(described.message);
      onError?.(described.message);
      return;
    }
    // Always the same answer: never reveal whether an address has an account.
    setSent(true);
  }

  return (
    <AuthCard
      title={sent ? "Check your inbox" : "Reset your password"}
      description={sent ? `If an account exists for ${email}, a reset link is on its way.` : "We will email you a link to choose a new password."}
      notice={
        message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <a className="underline underline-offset-4" href={signInHref}>
          Back to sign in
        </a>
      }
    >
      {sent ? null : (
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Sending..." : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
