import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AccountSettings } from "@/components/auth/account-settings";
import { ActiveSessions } from "@/components/auth/active-sessions";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ChangePassword } from "@/components/auth/change-password";
import { ForgotPassword } from "@/components/auth/forgot-password";
import { LinkedAccounts } from "@/components/auth/linked-accounts";
import { ResetPassword } from "@/components/auth/reset-password";
import { SecuritySettings } from "@/components/auth/security-settings";
import { SignIn } from "@/components/auth/sign-in";
import { SignUp } from "@/components/auth/sign-up";
import { TwoFactorChallenge } from "@/components/auth/two-factor-challenge";
import { UserAvatar } from "@/components/auth/user-avatar";
import { UserButton } from "@/components/auth/user-button";
import { VerifyEmail } from "@/components/auth/verify-email";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/showcase")({
  head: () => ({ meta: [{ title: "Component showcase — ownauth" }] }),
  component: Showcase,
});

interface Entry {
  name: string;
  note: string;
  needsSession?: boolean;
  wide?: boolean;
  render: () => React.ReactNode;
}

const AUTH_ENTRIES: Entry[] = [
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
    note: "Token comes from the emailed link. Rendered here with an inert token.",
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

const ACCOUNT_ENTRIES: Entry[] = [
  {
    name: "user-avatar",
    note: "Fallback initials when no image is set.",
    render: () => (
      <div className="flex items-center gap-3">
        <UserAvatar name="Tariq Jandaly" className="size-10" />
        <UserAvatar name="No Image" email="hello@example.com" className="size-10" />
      </div>
    ),
  },
  {
    name: "user-button",
    note: "Account dropdown: profile, security, sign out.",
    render: () => <UserButton name="Tariq Jandaly" email="tariq@example.com" />,
  },
  {
    name: "account-settings",
    note: "Name, avatar URL and a verified email change.",
    wide: true,
    needsSession: true,
    render: () => <AccountSettings initialName="Tariq Jandaly" email="tariq@example.com" />,
  },
  {
    name: "change-password",
    note: "Current + new password, with an option to end other sessions.",
    needsSession: true,
    render: () => <ChangePassword />,
  },
  {
    name: "active-sessions",
    note: "Parsed user agents, relative timestamps, per-session revoke.",
    wide: true,
    needsSession: true,
    render: () => <ActiveSessions />,
  },
  {
    name: "linked-accounts",
    note: "Lists connected providers; keeps at least one way in.",
    needsSession: true,
    render: () => <LinkedAccounts />,
  },
  {
    name: "security-settings",
    note: "TOTP enrolment with QR + recovery codes, and passkey management.",
    wide: true,
    needsSession: true,
    render: () => <SecuritySettings />,
  },
];

function Section({ title, entries }: { title: string; entries: Entry[] }) {
  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
      <div className="grid gap-8 lg:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <div key={entry.name} className={`flex flex-col gap-3 ${entry.wide ? "xl:col-span-1" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded bg-background px-2 py-1 text-xs font-medium">{entry.name}</code>
              {entry.needsSession ? (
                <Badge variant="outline" className="text-[10px]">
                  needs a session
                </Badge>
              ) : null}
            </div>
            <p className="min-h-10 text-xs text-muted-foreground">{entry.note}</p>
            <AuthProvider client={authClient} redirectTo="/showcase">
              <div className="flex justify-center">{entry.render()}</div>
            </AuthProvider>
          </div>
        ))}
      </div>
    </section>
  );
}

function Showcase() {
  const total = AUTH_ENTRIES.length + ACCOUNT_ENTRIES.length;

  return (
    <div className="min-h-dvh bg-muted/30 px-4 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">ownauth components</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Every auth and account component in the registry, rendered against the live service. These
            are the real components — submitting a form calls the API on this same origin.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="secondary">{total} components</Badge>
            <Badge variant="outline">shadcn primitives</Badge>
            <Badge variant="outline">registry: ui</Badge>
          </div>
        </header>

        <Separator />
        <Section title="Authentication" entries={AUTH_ENTRIES} />
        <Separator />
        <Section title="Account and security" entries={ACCOUNT_ENTRIES} />
        <Separator />

        <footer className="flex flex-wrap gap-4 text-sm">
          <a className="underline underline-offset-4" href="/">
            Home
          </a>
          <a className="underline underline-offset-4" href="/profile">
            /profile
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
