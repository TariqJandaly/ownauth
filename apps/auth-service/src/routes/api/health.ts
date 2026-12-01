import { createFileRoute } from "@tanstack/react-router";
import { ensureReady } from "@/lib/bootstrap";
import { health } from "@/lib/health";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          await ensureReady();
        } catch (error) {
          return Response.json(
            {
              status: "unhealthy",
              error: error instanceof Error ? error.message : String(error),
            },
            { status: 503 },
          );
        }
        const report = await health();
        return Response.json(report, { status: report.status === "ok" ? 200 : 503 });
      },
    },
  },
});
