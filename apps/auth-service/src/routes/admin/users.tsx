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

type State = "all" | "verified" | "unverified" | "banned" | "admin";

interface UserRow {
	id: string;
	name: string | null;
	email: string;
	emailVerified: boolean;
	role: string | null;
	banned: boolean;
	createdAt: string;
	activeSessions: number;
	orgCount: number;
}

interface Page {
	users: UserRow[];
	total: number;
	page: number;
	pages: number;
}

const STATES: Array<{ value: State; label: string }> = [
	{ value: "all", label: "All" },
	{ value: "verified", label: "Verified" },
	{ value: "unverified", label: "Unverified" },
	{ value: "banned", label: "Banned" },
	{ value: "admin", label: "Admins" },
];

function UsersPage() {
	const [input, setInput] = useState("");
	const [q, setQ] = useState("");
	const [state, setState] = useState<State>("all");
	const [sort, setSort] = useState<"newest" | "oldest" | "email">("newest");
	const [page, setPage] = useState(1);
	const [selectedIds, setSelectedIds] = useState<string[]>([]);
	const [reason, setReason] = useState("");
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [detailId, setDetailId] = useState<string | null>(null);

	const path = `/users?q=${encodeURIComponent(q)}&page=${page}&state=${state}&sort=${sort}`;
	const list = useAdminData<Page>(path);

	async function bulkBan() {
		setBusy(true);
		setMessage(null);
		try {
			const result = await adminApi<{ affected: number }>("/users/bulk/ban", {
				method: "POST",
				json: { ids: selectedIds, reason: reason || "bulk ban" },
			});
			setMessage(`Banned ${result.affected} user(s).`);
			setSelectedIds([]);
			setReason("");
			await list.reload();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="flex min-w-0 gap-6 p-6">
			<section className="min-w-0 flex-1 space-y-3">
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
							onChange={(e) => setInput(e.target.value)}
							placeholder="email or name"
							className="w-56"
						/>
						<Button type="submit" variant="secondary">
							Search
						</Button>
					</form>
				</header>

				<div className="flex flex-wrap items-center gap-1.5">
					{STATES.map((option) => (
						<Button
							key={option.value}
							size="sm"
							variant={state === option.value ? "secondary" : "ghost"}
							onClick={() => {
								setState(option.value);
								setPage(1);
							}}
						>
							{option.label}
						</Button>
					))}
					<Separator orientation="vertical" className="mx-1 h-5" />
					<select
						className="h-8 rounded-md border border-input bg-background px-2 text-xs"
						value={sort}
						onChange={(event) => setSort(event.target.value as typeof sort)}
					>
						<option value="newest">Newest first</option>
						<option value="oldest">Oldest first</option>
						<option value="email">Email A–Z</option>
					</select>
				</div>

				{selectedIds.length > 0 ? (
					<div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2">
						<span className="text-xs">{selectedIds.length} selected</span>
						<Input
							value={reason}
							onChange={(event) => setReason(event.target.value)}
							placeholder="ban reason"
							className="h-8 w-48 text-xs"
						/>
						<Button
							size="sm"
							variant="destructive"
							disabled={busy}
							onClick={() => void bulkBan()}
						>
							Ban selected
						</Button>
						<Button
							size="sm"
							variant="ghost"
							onClick={() => setSelectedIds([])}
						>
							Clear
						</Button>
					</div>
				) : null}

				{message ? <p className="text-xs">{message}</p> : null}

				{list.error ? (
					<p className="text-destructive text-sm">{list.error}</p>
				) : null}
				{list.loading && !list.data ? (
					<Skeleton className="h-64" />
				) : (
					<div className="rounded-md border bg-background">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="w-8">
										<input
											type="checkbox"
											aria-label="select all"
											checked={Boolean(
												list.data &&
													list.data.users.length > 0 &&
													selectedIds.length === list.data.users.length,
											)}
											onChange={(event) =>
												setSelectedIds(
													event.target.checked
														? (list.data?.users ?? []).map((u) => u.id)
														: [],
												)
											}
										/>
									</TableHead>
									<TableHead>User</TableHead>
									<TableHead>Role</TableHead>
									<TableHead className="text-right">Sessions</TableHead>
									<TableHead className="text-right">Orgs</TableHead>
									<TableHead>Joined</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{(list.data?.users ?? []).map((user) => (
									<TableRow
										key={user.id}
										className={detailId === user.id ? "bg-muted/60" : ""}
									>
										<TableCell>
											<input
												type="checkbox"
												aria-label={`select ${user.email}`}
												checked={selectedIds.includes(user.id)}
												onChange={(event) =>
													setSelectedIds((current) =>
														event.target.checked
															? [...current, user.id]
															: current.filter((id) => id !== user.id),
													)
												}
											/>
										</TableCell>
										<TableCell
											className="cursor-pointer"
											onClick={() => setDetailId(user.id)}
										>
											<div className="flex flex-col">
												<span className="font-medium">{user.name ?? ", "}</span>
												<span className="text-muted-foreground text-xs">
													{user.email}
												</span>
											</div>
										</TableCell>
										<TableCell>
											<div className="flex flex-wrap gap-1">
												<Badge variant="secondary">{user.role || "user"}</Badge>
												{user.banned ? (
													<Badge variant="destructive">banned</Badge>
												) : null}
												{user.emailVerified ? null : (
													<Badge variant="outline">unverified</Badge>
												)}
											</div>
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{user.activeSessions}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{user.orgCount}
										</TableCell>
										<TableCell className="text-muted-foreground text-xs">
											{relative(user.createdAt)}
										</TableCell>
									</TableRow>
								))}
								{(list.data?.users ?? []).length === 0 ? (
									<TableRow>
										<TableCell
											colSpan={6}
											className="text-muted-foreground text-sm"
										>
											No users match these filters.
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
						onClick={() => setPage((v) => Math.max(1, v - 1))}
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
						onClick={() => setPage((v) => v + 1)}
					>
						Next
					</Button>
				</div>
			</section>

			{detailId ? (
				<UserDetailPanel
					key={detailId}
					id={detailId}
					onClose={() => setDetailId(null)}
					onChanged={() => void list.reload()}
				/>
			) : null}
		</div>
	);
}

interface Detail {
	user: UserRow & { banReason: string | null; banExpires: string | null };
	sessions: Array<{
		id: string;
		createdAt: string;
		ipAddress: string | null;
		userAgent: string | null;
		active: boolean;
		impersonatedBy: string | null;
	}>;
	accounts: Array<{ id: string; providerId: string; createdAt: string }>;
	organizations: Array<{
		id: string;
		name: string;
		slug: string | null;
		role: string;
	}>;
}

function UserDetailPanel({
	id,
	onClose,
	onChanged,
}: {
	id: string;
	onClose: () => void;
	onChanged: () => void;
}) {
	const detail = useAdminData<Detail>(`/users/${id}`);
	const [reason, setReason] = useState("");
	const [days, setDays] = useState("");
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);

	async function act(path: string, json?: unknown) {
		setBusy(true);
		setMessage(null);
		try {
			await adminApi(`/users/${id}/${path}`, {
				method: "POST",
				json: json ?? {},
			});
			await detail.reload();
			onChanged();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : String(error));
		} finally {
			setBusy(false);
		}
	}

	if (!detail.data)
		return (
			<aside className="w-80 shrink-0">
				<Skeleton className="h-64" />
			</aside>
		);
	const { user, sessions, accounts, organizations } = detail.data;

	return (
		<aside className="w-80 shrink-0">
			<div className="space-y-3 rounded-md border bg-background p-4">
				<div className="flex items-start justify-between gap-2">
					<div className="min-w-0">
						<p className="truncate font-medium">{user.name ?? ", "}</p>
						<p className="break-all text-muted-foreground text-xs">
							{user.email}
						</p>
					</div>
					<Button size="sm" variant="ghost" onClick={onClose}>
						Close
					</Button>
				</div>

				<p className="text-muted-foreground text-[11px]">
					joined {formatDate(user.createdAt)} · {user.activeSessions} active ·{" "}
					{organizations.length} org(s)
				</p>

				<div className="flex flex-wrap gap-1.5">
					{user.banned ? (
						<Button size="sm" disabled={busy} onClick={() => void act("unban")}>
							Unban
						</Button>
					) : (
						<Button
							size="sm"
							variant="destructive"
							disabled={busy || !reason}
							onClick={() =>
								void act("ban", {
									reason,
									days: days ? Number(days) : undefined,
								})
							}
						>
							Ban
						</Button>
					)}
					<Button
						size="sm"
						variant="outline"
						disabled={busy}
						onClick={() => void act("revoke-sessions")}
					>
						Revoke sessions
					</Button>
					<Button
						size="sm"
						variant="outline"
						disabled={busy}
						onClick={() =>
							void act("role", {
								role: user.role === "admin" ? "user" : "admin",
							})
						}
					>
						Make {user.role === "admin" ? "user" : "admin"}
					</Button>
				</div>

				{user.banned ? null : (
					<div className="flex gap-1.5">
						<Input
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="ban reason"
							className="h-8 text-xs"
						/>
						<Input
							value={days}
							onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))}
							placeholder="days"
							className="h-8 w-16 text-xs"
						/>
					</div>
				)}
				{message ? <p className="text-destructive text-xs">{message}</p> : null}

				<Separator />
				<p className="font-medium text-[11px] uppercase tracking-wide">
					Sessions
				</p>
				{sessions.slice(0, 5).map((session) => (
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
				))}

				<Separator />
				<p className="font-medium text-[11px] uppercase tracking-wide">Orgs</p>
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

				<Separator />
				<p className="font-medium text-[11px] uppercase tracking-wide">
					Linked accounts
				</p>
				{accounts.map((account) => (
					<p key={account.id} className="text-xs">
						{account.providerId}{" "}
						<span className="text-muted-foreground">
							· {formatDate(account.createdAt)}
						</span>
					</p>
				))}

				<Button
					size="sm"
					variant="secondary"
					disabled={busy}
					className="w-full"
					onClick={async () => {
						setBusy(true);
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
			</div>
		</aside>
	);
}
