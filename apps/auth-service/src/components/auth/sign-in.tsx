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

export interface SignInProps {
  providers?: string[];
  signUpHref?: string;
  forgotHref?: string;
}

export function SignIn({ providers = [], signUpHref = "/auth/sign-up", forgotHref = "/auth/forgot-password" }: SignInProps) {
  const { client, redirectTo, onSuccess, onError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [flow, setFlow] = useState<FlowState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFlow(nextFlowState(flow, "submit"));
    setMessage(null);

    const { error } = await client.signIn.email({ email, password, callbackURL: redirectTo });
    if (error) {
      const described = describeAuthError(error);
      setMessage(described.message);
      setFlow(nextFlowState("submitting", "failure"));
      onError?.(described.message);
      return;
    }
    setFlow(nextFlowState("submitting", "success"));
    onSuccess?.();
  }

  const pending = flow === "submitting";

  return (
    <AuthCard
      title="Sign in"
      description="Welcome back. Enter your details to continue."
      notice={
        message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <a className="underline underline-offset-4" href={signUpHref}>
          Need an account? Sign up
        </a>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="signin-email">Email</Label>
          <Input
            id="signin-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="signin-password">Password</Label>
            <a className="text-xs underline underline-offset-4" href={forgotHref}>
              Forgot?
            </a>
          </div>
          <Input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <ProviderButtons providers={providers} />
    </AuthCard>
  );
}
