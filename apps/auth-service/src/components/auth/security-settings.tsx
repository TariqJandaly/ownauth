import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { describeAuthError } from "@/lib/auth-errors";
import { formatRelativeTime } from "@/lib/sessions";
import { useAuth } from "./auth-provider";
import { OtpInput } from "./otp-input";

interface Enrolment {
  totpURI: string;
  backupCodes: string[];
}

interface PasskeyRow {
  id: string;
  name?: string | null;
  createdAt?: string | Date;
}

export function SecuritySettings() {
  const { client, onError } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // --- two-factor ---
  const [password, setPassword] = useState("");
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"enable" | "verify" | "disable" | "codes" | null>(null);

  // --- passkeys ---
  const [passkeys, setPasskeys] = useState<PasskeyRow[] | null>(null);
  const [passkeyName, setPasskeyName] = useState("");
  const [passkeyPending, setPasskeyPending] = useState<string | null>(null);

  const fail = (input: unknown) => {
    const message = describeAuthError(input).message;
    setError(message);
    onError?.(message);
  };

  async function startEnrolment(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending("enable");
    const { data, error: enableError } = await client.twoFactor.enable({ password });
    setPending(null);
    if (enableError) {
      fail(enableError);
      return;
    }
    // The server reports which factor it configured; only TOTP has a QR to scan.
    if (data?.method !== "totp") {
      setError("This server is configured for OTP codes rather than an authenticator app.");
      return;
    }
    setEnrolment({ totpURI: data.totpURI, backupCodes: data.backupCodes });
  }

  async function confirmEnrolment(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending("verify");
    const { error: verifyError } = await client.twoFactor.verifyTotp({ code });
    setPending(null);
    if (verifyError) {
      fail(verifyError);
      return;
    }
    setEnrolment(null);
    setCode("");
    setPassword("");
    setNotice("Two-factor authentication is on.");
  }

  async function disable(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending("disable");
    const { error: disableError } = await client.twoFactor.disable({ password });
    setPending(null);
    if (disableError) {
      fail(disableError);
      return;
    }
    setPassword("");
    setNotice("Two-factor authentication is off.");
  }

  async function regenerateCodes() {
    setError(null);
    setPending("codes");
    const { data, error: codesError } = await client.twoFactor.generateBackupCodes({ password });
    setPending(null);
    if (codesError) {
      fail(codesError);
      return;
    }
    setEnrolment({ totpURI: "", backupCodes: data?.backupCodes ?? [] });
  }

  const loadPasskeys = useCallback(async () => {
    const { data, error: listError } = await client.passkey.listUserPasskeys();
    if (listError) {
      fail(listError);
      return;
    }
    setPasskeys((data ?? []) as PasskeyRow[]);
  }, [client]);

  useEffect(() => {
    void loadPasskeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addPasskey() {
    setError(null);
    setPasskeyPending("add");
    const result = await client.passkey.addPasskey({ name: passkeyName || "Passkey" });
    setPasskeyPending(null);
    if (result?.error) {
      fail(result.error);
      return;
    }
    setPasskeyName("");
    await loadPasskeys();
  }

  async function deletePasskey(id: string) {
    setError(null);
    setPasskeyPending(id);
    const result = await client.passkey.deletePasskey({ id });
    setPasskeyPending(null);
    if (result?.error) {
      fail(result.error);
      return;
    }
    await loadPasskeys();
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice && !error ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="two-factor">
        <TabsList>
          <TabsTrigger value="two-factor">Two-factor</TabsTrigger>
          <TabsTrigger value="passkeys">Passkeys</TabsTrigger>
        </TabsList>

        <TabsContent value="two-factor" className="flex flex-col gap-4 pt-4">
          {enrolment ? (
            <div className="flex flex-col gap-4">
              {enrolment.totpURI ? (
                <div className="flex flex-col items-center gap-3 rounded-md border p-4">
                  <QRCodeSVG value={enrolment.totpURI} size={168} includeMargin />
                  <p className="text-xs text-muted-foreground">
                    Scan with an authenticator app, then enter the 6-digit code.
                  </p>
                </div>
              ) : null}

              <div className="flex flex-col gap-2 rounded-md border p-3">
                <span className="text-sm font-medium">Recovery codes</span>
                <p className="text-xs text-muted-foreground">
                  Store these somewhere safe. Each works once.
                </p>
                <div className="grid grid-cols-2 gap-1 font-mono text-xs">
                  {enrolment.backupCodes.map((backupCode) => (
                    <span key={backupCode}>{backupCode}</span>
                  ))}
                </div>
              </div>

              {enrolment.totpURI ? (
                <form className="flex flex-col gap-3" onSubmit={confirmEnrolment}>
                  <Label>Authenticator code</Label>
                  <OtpInput value={code} onChange={setCode} disabled={pending === "verify"} autoFocus />
                  <Button type="submit" disabled={pending === "verify" || code.length < 6}>
                    {pending === "verify" ? "Verifying..." : "Turn on two-factor"}
                  </Button>
                </form>
              ) : (
                <Button variant="outline" onClick={() => setEnrolment(null)}>
                  Done
                </Button>
              )}
            </div>
          ) : (
            <>
              <form className="flex flex-col gap-3" onSubmit={startEnrolment}>
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">Enable two-factor authentication</span>
                  <span className="text-xs text-muted-foreground">
                    Confirm your password to start enrolment.
                  </span>
                </div>
                <Label htmlFor="2fa-password">Password</Label>
                <Input
                  id="2fa-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <Button type="submit" disabled={pending === "enable"}>
                  {pending === "enable" ? "Starting..." : "Set up authenticator"}
                </Button>
              </form>

              <Separator />

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium">Regenerate recovery codes</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending === "codes"}
                    onClick={() => void regenerateCodes()}
                  >
                    {pending === "codes" ? "Generating..." : "Regenerate"}
                  </Button>
                </div>
                <form className="flex flex-col gap-3" onSubmit={disable}>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium">Turn off two-factor</span>
                    <span className="text-xs text-muted-foreground">
                      Requires your current password.
                    </span>
                  </div>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <Button type="submit" variant="destructive" disabled={pending === "disable" || !password}>
                    {pending === "disable" ? "Disabling..." : "Disable two-factor"}
                  </Button>
                </form>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="passkeys" className="flex flex-col gap-4 pt-4">
          <div className="flex flex-col gap-3">
            {passkeys === null ? (
              <p className="text-sm text-muted-foreground">Loading passkeys...</p>
            ) : passkeys.length === 0 ? (
              <p className="text-sm text-muted-foreground">No passkeys registered yet.</p>
            ) : (
              passkeys.map((passkey) => (
                <div
                  key={passkey.id}
                  className="flex items-center justify-between gap-4 rounded-md border p-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{passkey.name ?? "Passkey"}</span>
                    <span className="text-xs text-muted-foreground">
                      Added {passkey.createdAt ? formatRelativeTime(passkey.createdAt) : "recently"}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={passkeyPending !== null}
                    onClick={() => void deletePasskey(passkey.id)}
                  >
                    {passkeyPending === passkey.id ? "Removing..." : "Remove"}
                  </Button>
                </div>
              ))
            )}
          </div>

          <Separator />

          <div className="flex flex-col gap-3">
            <Label htmlFor="passkey-name">Register a new passkey</Label>
            <Input
              id="passkey-name"
              placeholder="MacBook Touch ID"
              value={passkeyName}
              onChange={(event) => setPasskeyName(event.target.value)}
            />
            <Button
              className="self-start"
              disabled={passkeyPending !== null}
              onClick={() => void addPasskey()}
            >
              {passkeyPending === "add" ? "Waiting for device..." : "Add passkey"}
            </Button>
            <Badge variant="outline" className="w-fit">
              Uses the platform authenticator
            </Badge>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
