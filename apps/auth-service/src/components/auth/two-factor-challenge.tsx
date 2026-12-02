import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describeAuthError } from "@/lib/auth-errors";
import { nextFlowState, type FlowState } from "@/lib/auth-flow";
import { AuthCard } from "./auth-card";
import { useAuth } from "./auth-provider";
import { OtpInput } from "./otp-input";

export interface TwoFactorChallengeProps {
  /** Show the recovery-code input instead of the TOTP one. */
  mode?: "totp" | "backup";
}

export function TwoFactorChallenge({ mode = "totp" }: TwoFactorChallengeProps) {
  const { client, onSuccess, onError } = useAuth();
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [useBackup, setUseBackup] = useState(mode === "backup");
  const [flow, setFlow] = useState<FlowState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFlow(nextFlowState(flow, "submit"));
    setMessage(null);

    const { error } = useBackup
      ? await client.twoFactor.verifyBackupCode({ code: backupCode })
      : await client.twoFactor.verifyTotp({ code });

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
      title="Two-step verification"
      description={
        useBackup ? "Enter one of your recovery codes." : "Enter the 6-digit code from your authenticator app."
      }
      notice={
        message ? (
          <Alert variant="destructive">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null
      }
      footer={
        <button
          type="button"
          className="underline underline-offset-4"
          onClick={() => {
            setUseBackup((value) => !value);
            setMessage(null);
          }}
        >
          {useBackup ? "Use authenticator code" : "Use a recovery code"}
        </button>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {useBackup ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="backup-code">Recovery code</Label>
            <Input
              id="backup-code"
              autoComplete="one-time-code"
              required
              value={backupCode}
              onChange={(event) => setBackupCode(event.target.value)}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Label>Authenticator code</Label>
            <OtpInput value={code} onChange={setCode} disabled={pending} autoFocus />
          </div>
        )}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Checking..." : "Verify"}
        </Button>
      </form>
    </AuthCard>
  );
}
