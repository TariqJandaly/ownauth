import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeAuthError } from "@/lib/auth-errors";
import { nextFlowState, type FlowState } from "@/lib/auth-flow";
import { AuthCard } from "./auth-card";
import { useAuth } from "./auth-provider";
import { ProviderButtons } from "./provider-buttons";

export interface SignUpProps {
  providers?: string[];
  requireEmailVerification?: boolean;
  signInHref?: string;
}

export function SignUp({ providers = [], requireEmailVerification = true, signInHref = "/auth/sign-in" }: SignUpProps) {
  const { client, redirectTo, onSuccess, onError } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [flow, setFlow] = useState<FlowState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFlow(nextFlowState(flow, "submit"));
    setMessage(null);

    const { error } = await client.signUp.email({ name, email, password, callbackURL: redirectTo });
    if (error) {
      const described = describeAuthError(error);
      setMessage(described.message);
      setFlow(nextFlowState("submitting", "failure"));
      onError?.(described.message);
      return;
    }

    if (requireEmailVerification) {
      setFlow(nextFlowState("submitting", "verification-required"));
      return;
    }
    setFlow(nextFlowState("submitting", "success"));
    onSuccess?.();
  }

  const pending = flow === "submitting";
  const awaitingVerification = flow === "awaiting-email-verification";

  return (
    <AuthCard
      title={awaitingVerification ? "Check your inbox" : "Create an account"}
      description={
        awaitingVerification
          ? `We sent a verification link to ${email}.`
          : "One account, every device."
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
          Already have an account? Sign in
        </a>
      }
    >
      {awaitingVerification ? null : (
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-name">Name</Label>
            <Input
              id="signup-name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Creating account..." : "Create account"}
          </Button>
        </form>
      )}
      {awaitingVerification ? null : <ProviderButtons providers={providers} />}
    </AuthCard>
  );
}
