import { createContext, useContext, type ReactNode } from "react";
import type { AuthClient } from "@/lib/auth-client";

export interface AuthContextValue {
  client: AuthClient;
  /** Where to land after a successful sign-in. */
  redirectTo: string;
  /** Called with a human-readable message; components never render raw errors. */
  onError?: (message: string) => void;
  /** Called after a successful sign-in, before navigation. */
  onSuccess?: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  client,
  redirectTo = "/",
  onError,
  onSuccess,
  children,
}: Omit<AuthContextValue, "client"> & { client: AuthClient; children: ReactNode }) {
  return (
    <AuthContext.Provider value={{ client, redirectTo, onError, onSuccess }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside <AuthProvider>. Components never construct their own client.");
  }
  return value;
}
