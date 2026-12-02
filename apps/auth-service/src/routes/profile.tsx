import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AccountSettings } from "@/components/auth/account-settings";
import { ActiveSessions } from "@/components/auth/active-sessions";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ChangePassword } from "@/components/auth/change-password";
import { LinkedAccounts } from "@/components/auth/linked-accounts";
import { SecuritySettings } from "@/components/auth/security-settings";
import { UserButton } from "@/components/auth/user-button";
import { authClient } from "@/lib/auth-client";
import { getAuth } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";

interface ProfileSession {
  user: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

/**
 * Server-side guard. Runs before the route renders and before any client JS,
 * so an unauthenticated visitor is redirected without flashing the page.
 */
const readSession = createServerFn({ method: "GET" }).handler(async (): Promise<ProfileSession | null> => {
  await ensureReady();
  const session = await getAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session) return null;
  return {
    user: {
      id: session.user.id,
      name: session.user.name ?? null,
      email: session.user.email,
      image: session.user.image ?? null,
    },
  };
});

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Your account — ownauth" }] }),
  beforeLoad: async () => {
    const session = await readSession();
    // /auth/$path takes a param, so the redirect must name it.
    if (!session) throw redirect({ to: "/auth/$path", params: { path: "sign-in" } });
    return { session };
  },
  component: ProfilePage,
});

function ProfilePage() {
  const { session } = Route.useRouteContext();
  const navigate = useNavigate();
  const { user } = session;

  return (
    <div className="min-h-dvh bg-muted/30 px-4 py-10">
      <AuthProvider
        client={authClient}
        redirectTo="/profile"
        onSuccess={() => {
          // UserButton reports a completed sign-out here. Without this the page
          // keeps rendering stale account data until the next navigation.
          void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
        }}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <header className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">Your account</h1>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <UserButton name={user.name} email={user.email} image={user.image} />
          </header>

          <Separator />

          <Alert>
            <AlertDescription>
              This page is gated on the server: the session is read before render, so there is no
              signed-out flash.
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="profile">
            <TabsList className="flex-wrap">
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="security">Security</TabsTrigger>
              <TabsTrigger value="sessions">Sessions</TabsTrigger>
              <TabsTrigger value="connections">Connections</TabsTrigger>
            </TabsList>

            <TabsContent value="profile" className="pt-4">
              <AccountSettings initialName={user.name} initialImage={user.image} email={user.email} />
            </TabsContent>

            <TabsContent value="security" className="flex flex-col gap-6 pt-4">
              <ChangePassword />
              <Separator />
              <SecuritySettings />
            </TabsContent>

            <TabsContent value="sessions" className="pt-4">
              <ActiveSessions />
            </TabsContent>

            <TabsContent value="connections" className="pt-4">
              <LinkedAccounts />
            </TabsContent>
          </Tabs>

          <Separator />

          <footer className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <a className="underline underline-offset-4" href="/">
              Home
            </a>
            <a className="underline underline-offset-4" href="/showcase">
              Components
            </a>
            <a className="underline underline-offset-4" href="/api/health">
              Health
            </a>
          </footer>
        </div>
      </AuthProvider>
    </div>
  );
}
