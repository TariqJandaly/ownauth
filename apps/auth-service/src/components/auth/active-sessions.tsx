import { useCallback, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { describeAuthError } from "@/lib/auth-errors";
import { describeUserAgent, formatRelativeTime } from "@/lib/sessions";
import { useAuth } from "./auth-provider";

interface SessionRow {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string | Date;
  current?: boolean;
}

export function ActiveSessions() {
  const { client, onError } = useAuth();
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [list, current] = await Promise.all([client.listSessions(), client.getSession()]);
    if (list.error) {
      const described = describeAuthError(list.error);
      setError(described.message);
      return;
    }
    const currentToken = current.data?.session?.token;
    setSessions(
      (list.data ?? []).map((session) => ({
        ...(session as SessionRow),
        current: (session as SessionRow).token === currentToken,
      })),
    );
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(token: string) {
    setPendingToken(token);
    setError(null);
    const { error: revokeError } = await client.revokeSession({ token });
    setPendingToken(null);
    if (revokeError) {
      const described = describeAuthError(revokeError);
      setError(described.message);
      onError?.(described.message);
      return;
    }
    await load();
  }

  async function revokeOthers() {
    setPendingToken("others");
    const { error: revokeError } = await client.revokeOtherSessions();
    setPendingToken(null);
    if (revokeError) {
      const described = describeAuthError(revokeError);
      setError(described.message);
      return;
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Device</TableHead>
            <TableHead>IP</TableHead>
            <TableHead>Signed in</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions === null ? (
            <TableRow>
              <TableCell colSpan={4} className="text-sm text-muted-foreground">
                Loading sessions...
              </TableCell>
            </TableRow>
          ) : sessions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-sm text-muted-foreground">
                No active sessions.
              </TableCell>
            </TableRow>
          ) : (
            sessions.map((session) => {
              const device = describeUserAgent(session.userAgent);
              return (
                <TableRow key={session.id}>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{device.label}</span>
                      {session.current ? (
                        <Badge variant="secondary" className="w-fit text-[10px]">
                          This device
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {session.ipAddress ?? "unknown"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatRelativeTime(session.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={session.current || pendingToken !== null}
                      onClick={() => void revoke(session.token)}
                    >
                      {pendingToken === session.token ? "Ending..." : session.current ? "Current" : "Sign out"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <Button
        variant="outline"
        className="self-start"
        disabled={pendingToken !== null || (sessions?.length ?? 0) <= 1}
        onClick={() => void revokeOthers()}
      >
        {pendingToken === "others" ? "Ending other sessions..." : "Sign out all other devices"}
      </Button>
    </div>
  );
}
