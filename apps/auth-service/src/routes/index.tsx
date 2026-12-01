import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "ownauth" }],
  }),
  component: Home,
});

function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", lineHeight: 1.6 }}>
      <h1 style={{ margin: 0 }}>ownauth</h1>
      <p style={{ color: "#666" }}>Self-hosted authentication service. M0 foundation build.</p>
      <ul>
        <li>
          <a href="/api/health">/api/health</a> — service and database status
        </li>
        <li>/api/auth/* — Better Auth endpoints</li>
      </ul>
      <p style={{ color: "#999", fontSize: 13 }}>
        The sign-in surface, organizations, and admin dashboard land in M1–M4.
      </p>
    </main>
  );
}
