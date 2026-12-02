import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "./auth-provider";

const LABELS: Record<string, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
  apple: "Continue with Apple",
  microsoft: "Continue with Microsoft",
};

export interface ProviderButtonsProps {
  providers: string[];
  callbackURL?: string;
}

export function ProviderButtons({ providers, callbackURL }: ProviderButtonsProps) {
  const { client, redirectTo, onError } = useAuth();
  const [pending, setPending] = useState<string | null>(null);

  if (providers.length === 0) return null;

  async function start(provider: string) {
    setPending(provider);
    const result = await client.signIn.social({
      provider: provider as "google",
      callbackURL: callbackURL ?? redirectTo,
    });
    if (result?.error) {
      onError?.(`Could not continue with ${provider}. Try again.`);
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>
      {providers.map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="outline"
          className="w-full"
          disabled={pending !== null}
          onClick={() => void start(provider)}
        >
          {pending === provider ? "Redirecting..." : (LABELS[provider] ?? `Continue with ${provider}`)}
        </Button>
      ))}
    </div>
  );
}
