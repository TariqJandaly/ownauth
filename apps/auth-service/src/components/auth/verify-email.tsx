import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { describeAuthError } from "@/lib/auth-errors";
import { AuthCard } from "./auth-card";
import { useAuth } from "./auth-provider";

export interface VerifyEmailProps {
  token?: string;
  signInHref?: string;
}

type Status = "waiting" | "verifying" | "verified" | "failed";

export function VerifyEmail({ token, signInHref = "/auth/sign-in" }: VerifyEmailProps) {
  const { client, onSuccess } = useAuth();
  const [status, setStatus] = useState<Status>(token ? "verifying" : "waiting");
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    void (async () => {
      const { error } = await client.verifyEmail({ query: { token } });
      if (error) {
        const described = describeAuthError(error);
        setMessage(described.message);
        setStatus("failed");
        return;
      }
      setStatus("verified");
      onSuccess?.();
    })();
  }, [client, token, onSuccess]);

  const title =
    status === "verified" ? "Email verified" : status === "failed" ? "That link did not work" : "Verifying your email";

  return (
    <AuthCard
      title={title}
      description={
        status === "verified"
          ? "Your address is confirmed."
          : status === "failed"
            ? "The link may have expired or already been used."
            : "One moment."
      }
      notice={
        message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <a className="underline underline-offset-4" href={signInHref}>
          Continue to sign in
        </a>
      }
    >
      {status === "failed" ? (
        <p className="text-sm text-muted-foreground">
          Sign in and we will send a fresh verification link.
        </p>
      ) : (
        <Button className="w-full" variant="secondary" disabled>
          {status === "verified" ? "Verified" : "Verifying..."}
        </Button>
      )}
    </AuthCard>
  );
}
