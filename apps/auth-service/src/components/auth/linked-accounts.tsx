import { useCallback, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { describeAuthError } from "@/lib/auth-errors";
import { useAuth } from "./auth-provider";

interface LinkedAccount {
  id: string;
  providerId: string;
  accountId: string;
  createdAt?: string | Date;
}

const PROVIDER_LABELS: Record<string, string> = {
  credential: "Email and password",
  google: "Google",
  github: "GitHub",
  apple: "Apple",
  microsoft: "Microsoft",
  passkey: "Passkey",
};

export interface LinkedAccountsProps {
  /** Providers that can be connected. */
  providers?: string[];
  callbackPath?: string;
}

export function LinkedAccounts({ providers = ["google", "github"], callbackPath = "/profile" }: LinkedAccountsProps) {
  const { client, onError } = useAuth();
  const [accounts, setAccounts] = useState<LinkedAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: listError } = await client.listAccounts();
    if (listError) {
      const described = describeAuthError(listError);
      setError(described.message);
      return;
    }
    setAccounts((data ?? []) as LinkedAccount[]);
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  async function unlink(providerId: string, accountId: string) {
    setPending(providerId);
    setError(null);
    const { error: unlinkError } = await client.unlinkAccount({ accountId });
    setPending(null);
    if (unlinkError) {
      const described = describeAuthError(unlinkError);
      setError(described.message);
      onError?.(described.message);
      return;
    }
    await load();
  }

  async function link(provider: string) {
    setPending(provider);
    setError(null);
    const callbackURL =
      typeof window !== "undefined" ? `${window.location.origin}${callbackPath}` : callbackPath;
    const { error: linkError } = await client.linkSocial({ provider: provider as "google", callbackURL });
    setPending(null);
    if (linkError) {
      const described = describeAuthError(linkError);
      setError(described.message);
      onError?.(described.message);
    }
  }

  const linkedProviders = new Set((accounts ?? []).map((account) => account.providerId));
  const canUnlink = (accounts?.length ?? 0) > 1;

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3">
        {accounts === null ? (
          <p className="text-sm text-muted-foreground">Loading linked accounts...</p>
        ) : (
          accounts.map((account) => (
            <div
              key={account.id ?? account.providerId}
              className="flex items-center justify-between gap-4 rounded-md border p-3"
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">
                  {PROVIDER_LABELS[account.providerId] ?? account.providerId}
                </span>
                <span className="text-xs text-muted-foreground">{account.accountId}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canUnlink || pending !== null}
                title={canUnlink ? undefined : "Keep at least one way to sign in"}
                onClick={() => void unlink(account.providerId, account.accountId)}
              >
                {pending === account.providerId ? "Unlinking..." : "Unlink"}
              </Button>
            </div>
          ))
        )}
      </div>

      <Separator />

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Connect another provider</span>
        <div className="flex flex-wrap gap-2">
          {providers
            .filter((provider) => !linkedProviders.has(provider))
            .map((provider) => (
              <Button
                key={provider}
                variant="outline"
                size="sm"
                disabled={pending !== null}
                onClick={() => void link(provider)}
              >
                {pending === provider ? "Redirecting..." : `Connect ${PROVIDER_LABELS[provider] ?? provider}`}
              </Button>
            ))}
          {providers.every((provider) => linkedProviders.has(provider)) ? (
            <Badge variant="secondary">All available providers connected</Badge>
          ) : null}
        </div>
      </div>
    </div>
  );
}
