import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ForgotPassword } from "@/components/auth/forgot-password";
import { ResetPassword } from "@/components/auth/reset-password";
import { SignIn } from "@/components/auth/sign-in";
import { SignUp } from "@/components/auth/sign-up";
import { TwoFactorChallenge } from "@/components/auth/two-factor-challenge";
import { VerifyEmail } from "@/components/auth/verify-email";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/showcase")({
  head: () => ({ meta: [{ title: "Component showcase — ownauth" }] }),
  component: Showcase,
});

interface Entry {
  name: string;
  note: string;
  render: () => React.ReactNode;
}

const ENTRIES: Entry[] = [
  {
    name: "sign-in",
    note: "Email/password, social providers, forgot link. Errors go through describeAuthError.",
    render: () => <SignIn providers={["google", "github"]} />,
  },
  {
    name: "sign-up",
    note: "Creates the account, then parks in the verification state when verification is required.",
    render: () => <SignUp providers={["google", "github"]} requireEmailVerification />,
  },
  {
    name: "forgot-password",
    note: "Always answers the same way: never reveals whether an address has an account.",
    render: () => <ForgotPassword />,
  },
  {
    name: "reset-password",
    note: "Token comes from the emailed link. Rendered here with a placeholder token.",
    render: () => <ResetPassword token="showcase-placeholder-token" />,
  },
  {
    name: "verify-email",
    note: "Verifies on mount when a token is present; otherwise explains what to do.",
    render: () => <VerifyEmail token="" />,
  },
  {
    name: "two-factor-challenge",
    note: "Six-digit TOTP via shadcn InputOTP, with a recovery-code toggle.",
    render: () => <TwoFactorChallenge />,
  },
];

function Showcase() {
  return (
    <div className="min-h-dvh bg-muted/30 px-4 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">ownauth components</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Every auth component in the registry, rendered against the live service. These are the real
            components — submitting a form calls the API on this same origin.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="secondary">{ENTRIES.length} components</Badge>
            <Badge variant="outline">shadcn primitives</Badge>
            <Badge variant="outline">registry: ui</Badge>
          </div>
        </header>

        <Separator />

        <div className="grid gap-8 lg:grid-cols-2 xl:grid-cols-3">
          {ENTRIES.map((entry) => (
            <section key={entry.name} className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <code className="rounded bg-background px-2 py-1 text-xs font-medium">{entry.name}</code>
              </div>
              <p className="min-h-10 text-xs text-muted-foreground">{entry.note}</p>
              <AuthProvider client={authClient} redirectTo="/showcase">
                <div className="flex justify-center">{entry.render()}</div>
              </AuthProvider>
            </section>
          ))}
        </div>

        <Separator />

        <footer className="flex flex-wrap gap-4 text-sm">
          <a className="underline underline-offset-4" href="/">
            Home
          </a>
          <a className="underline underline-offset-4" href="/auth/sign-in">
            /auth/sign-in
          </a>
          <a className="underline underline-offset-4" href="/api/health">
            /api/health
          </a>
        </footer>
      </div>
    </div>
  );
}
