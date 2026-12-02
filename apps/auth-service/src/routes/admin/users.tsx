import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { formatDate, relative } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/use-admin-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { adminApi } from "@/lib/admin-client";

export const Route = createFileRoute("/admin/users")({
	component: UsersPage,
});

interface UserRow {
	id: string;
	name: string | null;
	email: string;
	emailVerified: boolean;
	role: string | null;
	banned: boolean;
	banReason: string | null;
	createdAt: string;
	activeSessions: number;
	orgCount: number;
}

interface UserPage {
	users: UserRow[];
	total: number;
	page: number;
	pages: number;
	perPage: number;
}

interface Detail {
	user: UserRow;
	sessions: {
		id: string;
		createdAt: string;
		expiresAt: string;
		ipAddress: string | null;
		userAgent: string | null;
		impersonatedBy: string | null;
		active: boolean;
	}[];
	accounts: { id: string; providerId: string; createdAt: string }[];
	organizations: {
		id: string;
		name: string;
		slug: string | null;
		role: string;
	}[];
}

function UsersPage() {
	const [input, setInput] = useState("");
	const [q, setQ] = useState("");
	const [page, setPage] = useState(1);
	const [selected, setSelected] = useState<string | null>(null);

	const list = useAdminData<UserPage>(
		`/users?q=${encodeURIComponent(q)}&page=${page}`,
	);

	return (
		<div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_380px]">
			<section className="min-w-0 space-y-4">
				<header className="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h1 className="font-semibold text-lg">Users</h1>
						<p className="text-muted-foreground text-sm">
							{list.data ? `${list.data.total} total` : "loading"}
						</p>
					</div>
					<form
						className="flex gap-2"
						onSubmit={(event) => {
							event.preventDefault();
							setPage(1);
							setQ(input);
						}}
					>
						<Input
							value={input}
							onChange={(event) => setInput(event.target.value)}
							placeholder="email or name"
							className="w-56"
						/>
						<Button type="submit" variant="secondary">
							Search
						</Button>
					</form>
				</header>

				{list.error ? (
					<p className="text-destructive text-sm">{list.error}</p>
				) : list.loading && !list.data ? (
					<Skeleton className="h-64" />
				) : (
					<div className="rounded-md border bg-background">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>User</TableHead>
									<TableHead>Role</TableHead>
									<TableHead>Sessions</TableHead>
									<TableHead>Joined</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{(list.data?.users ?? []).map((user) => (
									<TableRow
										key={user.id}
										className={
											selected === user.id ? "bg-muted/60" : "cursor-pointer"
										}
										onClick={() => setSelected(user.id)}
									>
										<TableCell>
											<div className="flex flex-col">
												<span className="font-medium">{user.name ?? "—"}</span>
												<span className="text-muted-foreground text-xs">
													{user.email}
												</span>
											</div>
										</TableCell>
										<TableCell>
											<div className="flex gap-1">
												<Badge variant="secondary">{user.role || "user"}</Badge>
												{user.banned ? (
													<Badge variant="destructive">banned</Badge>
												) : null}
												{user.emailVerified ? null : (
													<Badge variant="outline">unverified</Badge>
												)}
											</div>
										</TableCell>
										<TableCell className="tabular-nums">
											{user.activeSessions}
										</TableCell>
										<TableCell className="text-muted-foreground text-xs">
											{relative(user.createdAt)}
										</TableCell>
									</TableRow>
								))}
								{list.data?.users.length === 0 ? (
									<TableRow>
										<TableCell
											colSpan={4}
											className="text-muted-foreground text-sm"
										>
											No users match.
										</TableCell>
									</TableRow>
								) : null}
							</TableBody>
						</Table>
					</div>
				)}

				<div className="flex items-center justify-between text-sm">
					<Button
						variant="outline"
						size="sm"
						disabled={page <= 1}
						onClick={() => setPage((value) => Math.max(1, value - 1))}
					>
						Previous
					</Button>
					<span className="text-muted-foreground text-xs">
						page {list.data?.page ?? 1} of {list.data?.pages ?? 1}
					</span>
					<Button
						variant="outline"
						size="sm"
						disabled={!list.data || page >= list.data.pages}
						onClick={() => setPage((value) => value + 1)}
					>
						Next
					</Button>
				</div>
			</section>

			<aside className="min-w-0">
				{selected ? (
					<UserDetail
						id={selected}
						key={selected}
						onChanged={() => {
							void list.reload();
						}}
						onDeleted={() => {
							setSelected(null);
							void list.reload();
						}}
					/>
				) : (
					<div className="rounded-md border border-dashed bg-background p-6 text-muted-foreground text-sm">
						Select a user to see sessions, linked accounts, and actions.
					</div>
				)}
			</aside>
		</div>
	);
}

function UserDetail({
	id,
	onChanged,
	onDeleted,
}: {
	id: string;
	onChanged: () => void;
	onDeleted: () => void;
}) {
	const detail = useAdminData<Detail>(`/users/${id}`);
	const [reason, setReason] = useState("");
	const [days, setDays] = useState("");
	const [message, setMessage] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	async function act(path: string, json?: unknown, after?: () => void) {
		setBusy(true);
		setMessage(null);
		try {
			await adminApi(`/users/${id}/${path}`, {
				method: "POST",
				json: json ?? {},
			});
			await detail.reload();
			onChanged();
			after?.();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(false);
		}
	}

	if (detail.error)
		return <p className="text-destructive text-sm">{detail.error}</p>;
	if (!detail.data) return <Skeleton className="h-64" />;

	const { user, sessions, accounts, organizations } = detail.data;

	return (
		<div className="space-y-4 rounded-md border bg-background p-4">
			<div>
				<p className="font-medium">{user.name ?? "—"}</p>
				<p className="break-all text-muted-foreground text-xs">{user.email}</p>
				<p className="mt-1 text-muted-foreground text-xs">
					joined {formatDate(user.createdAt)} · {user.activeSessions} active
					session(s) · {user.orgCount} organization(s)
				</p>
				{user.banned ? (
					<Badge variant="destructive" className="mt-2">
						banned{user.banReason ? `: ${user.banReason}` : ""}
					</Badge>
				) : null}
			</div>

			<Separator />

			<div className="flex flex-wrap gap-2">
				{user.banned ? (
					<Button size="sm" disabled={busy} onClick={() => act("unban")}>
						Unban
					</Button>
				) : (
					<Button
						size="sm"
						variant="destructive"
						disabled={busy || !reason}
						onClick={() =>
							act("ban", { reason, days: days ? Number(days) : undefined })
						}
					>
						Ban
					</Button>
				)}
				<Button
					size="sm"
					variant="outline"
					disabled={busy}
					onClick={() => act("revoke-sessions")}
				>
					Revoke sessions
				</Button>
				<Button
					size="sm"
					variant="outline"
					disabled={busy}
					onClick={() =>
						act("role", { role: user.role === "admin" ? "user" : "admin" })
					}
				>
					Make {user.role === "admin" ? "user" : "admin"}
				</Button>
			</div>

			{user.banned ? null : (
				<div className="flex gap-2">
					<Input
						placeholder="ban reason (required)"
						value={reason}
						onChange={(event) => setReason(event.target.value)}
						className="h-8 text-xs"
					/>
					<Input
						placeholder="days"
						value={days}
						onChange={(event) => setDays(event.target.value.replace(/\D/g, ""))}
						className="h-8 w-20 text-xs"
					/>
				</div>
			)}

			{message ? <p className="text-destructive text-xs">{message}</p> : null}

			<Separator />

			<div className="space-y-1">
				<p className="font-medium text-xs uppercase tracking-wide">Sessions</p>
				{sessions.length === 0 ? (
					<p className="text-muted-foreground text-xs">No sessions.</p>
				) : (
					sessions.slice(0, 6).map((session) => (
						<div
							key={session.id}
							className="flex items-start justify-between gap-2 text-xs"
						>
							<div className="min-w-0">
								<p className="truncate">
									{session.userAgent ?? "unknown device"}
								</p>
								<p className="text-muted-foreground">
									{session.ipAddress ?? "no ip"} · {relative(session.createdAt)}
								</p>
							</div>
							<Badge variant={session.active ? "secondary" : "outline"}>
								{session.active ? "active" : "expired"}
							</Badge>
						</div>
					))
				)}
			</div>

			<Separator />

			<div className="space-y-1">
				<p className="font-medium text-xs uppercase tracking-wide">
					Linked accounts
				</p>
				{accounts.length === 0 ? (
					<p className="text-muted-foreground text-xs">None.</p>
				) : (
					accounts.map((account) => (
						<p key={account.id} className="text-xs">
							{account.providerId}{" "}
							<span className="text-muted-foreground">
								· {formatDate(account.createdAt)}
							</span>
						</p>
					))
				)}
			</div>

			<div className="space-y-1">
				<p className="font-medium text-xs uppercase tracking-wide">
					Organizations
				</p>
				{organizations.length === 0 ? (
					<p className="text-muted-foreground text-xs">None.</p>
				) : (
					organizations.map((org) => (
						<p key={org.id} className="text-xs">
							{org.name}{" "}
							<span className="text-muted-foreground">· {org.role}</span>
						</p>
					))
				)}
			</div>

			<Separator />

			<div className="flex gap-2">
				<Button
					size="sm"
					variant="secondary"
					disabled={busy}
					onClick={async () => {
						setBusy(true);
						setMessage(null);
						try {
							await adminApi(`/users/${id}/impersonate`, {
								method: "POST",
								json: {},
							});
							window.location.assign("/");
						} catch (error) {
							setMessage(
								error instanceof Error ? error.message : String(error),
							);
						} finally {
							setBusy(false);
						}
					}}
				>
					Impersonate
				</Button>
				<Button
					size="sm"
					variant="ghost"
					disabled={busy}
					onClick={() => {
						if (!window.confirm(`Delete ${user.email}? This cannot be undone.`))
							return;
						void act("delete", {}, onDeleted);
					}}
				>
					Delete
				</Button>
			</div>
			<p className="text-muted-foreground text-[11px]">
				Impersonation signs this browser in as the user. Your admin session is
				recorded on the new session and in the audit log.
			</p>
		</div>
	);
}
