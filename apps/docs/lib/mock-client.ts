"use client";

// A stand-in for the Better Auth client so components can render in the docs
// without a live instance. Hooks return fixed data; every action resolves
// successfully without touching the network.

const now = new Date("2026-11-28T09:12:00Z");

const user = {
	id: "usr_demo_1",
	name: "Nadia Haddad",
	email: "nadia@acme.studio",
	emailVerified: true,
	image: null,
	createdAt: now,
	updatedAt: now,
	role: "admin",
	banned: false,
	twoFactorEnabled: true,
};

const session = {
	id: "ses_demo_1",
	token: "demo",
	userId: user.id,
	expiresAt: new Date("2026-12-28T09:12:00Z"),
	createdAt: now,
	updatedAt: now,
	ipAddress: "192.0.2.24",
	userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
};

const sessionRow = (id: string, agent: string, ip: string, hoursAgo: number) => ({
	...session,
	id,
	// a distinct token, so only the first row is the current device
	token: `${id}-token`,
	userAgent: agent,
	ipAddress: ip,
	createdAt: new Date(Date.now() - hoursAgo * 3600_000),
	updatedAt: new Date(Date.now() - hoursAgo * 3600_000),
});

const sessions = [
	session,
	sessionRow("ses_demo_2", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", "192.0.2.51", 5),
	sessionRow("ses_demo_3", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "198.51.100.7", 52),
];

const accounts = [
	{ id: "acc_1", providerId: "credential", accountId: user.email, userId: user.id, createdAt: now, updatedAt: now },
	{ id: "acc_2", providerId: "github", accountId: "nadia-h", userId: user.id, createdAt: now, updatedAt: now },
];

const organization = {
	id: "org_demo_1",
	name: "Acme Studio",
	slug: "acme-studio",
	logo: null,
	createdAt: now,
	metadata: null,
};

const members = [
	{ id: "mem_1", userId: user.id, organizationId: organization.id, role: "owner", createdAt: now, user },
	{ id: "mem_2", userId: "usr_demo_2", organizationId: organization.id, role: "admin", createdAt: now, user: { ...user, id: "usr_demo_2", name: "Omar Saleh", email: "omar@acme.studio" } },
	{ id: "mem_3", userId: "usr_demo_3", organizationId: organization.id, role: "member", createdAt: now, user: { ...user, id: "usr_demo_3", name: "Lina Fares", email: "lina@acme.studio" } },
];

const invitations = [
	{ id: "inv_1", email: "sami@acme.studio", role: "member", status: "pending", organizationId: organization.id, inviterId: user.id, expiresAt: new Date("2026-12-05T09:12:00Z"), createdAt: now },
];

const ok = async () => ({ data: null, error: null });

const agent = new Proxy(
	{},
	{
		get: (_target, key) => {
			if (key === "then") return undefined;
			return agent;
		},
		apply: () => Promise.resolve({ data: null, error: null }),
	},
);

export const mockClient = {
	useSession: () => ({ data: { user, session }, isPending: false, error: null, refetch: ok }),
	getSession: async () => ({ data: { user, session }, error: null }),
	useListSessions: () => ({ data: sessions, isPending: false, error: null, refetch: ok }),
	listSessions: async () => ({ data: sessions, error: null }),
	useListAccounts: () => ({ data: accounts, isPending: false, error: null, refetch: ok }),
	listAccounts: async () => ({ data: accounts, error: null }),
	useListPasskeys: () => ({ data: [], isPending: false, error: null, refetch: ok }),
	useListOrganizations: () => ({ data: [organization], isPending: false, error: null, refetch: ok }),
	listOrganizations: async () => ({ data: [organization], error: null }),
	useActiveOrganization: () => ({ data: { ...organization, members, invitations }, isPending: false, error: null, refetch: ok }),
	getFullOrganization: async () => ({ data: { ...organization, members, invitations }, error: null }),
	signIn: { email: ok, social: ok, passkey: ok },
	signUp: { email: ok },
	signOut: ok,
	updateUser: ok,
	changeEmail: ok,
	changePassword: ok,
	revokeSession: ok,
	revokeOtherSessions: ok,
	revokeSessions: ok,
	unlinkAccount: ok,
	linkSocial: ok,
	requestPasswordReset: ok,
	resetPassword: ok,
	sendVerificationEmail: ok,
	verifyEmail: ok,
	deleteUser: ok,
	passkey: { addPasskey: ok, deletePasskey: ok, listUserPasskeys: async () => ({ data: [], error: null }) },
	twoFactor: { enable: ok, disable: ok, generateBackupCodes: ok, verifyTotp: ok, verifyBackupCode: ok },
	organization: {
		list: async () => ({ data: [organization], error: null }),
		listUserInvitations: async () => ({ data: invitations, error: null }),
		getFullOrganization: async () => ({ data: { ...organization, members, invitations }, error: null }),
		setActive: ok,
		create: ok,
		update: ok,
		delete: ok,
		inviteMember: ok,
		cancelInvitation: ok,
		acceptInvitation: ok,
		rejectInvitation: ok,
		removeMember: ok,
		updateMemberRole: ok,
		leave: ok,
		listRoles: async () => ({ data: [] , error: null }),
		checkRolePermission: () => true,
		useActiveMember: () => ({ data: members[0], isPending: false, error: null }),
	},
	apiKey: { list: async () => ({ data: [], error: null }) },
	...agent,
};
