import { createFileRoute } from "@tanstack/react-router";
import { getAuth } from "@/lib/auth";
import { ensureReady } from "@/lib/bootstrap";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        await ensureReady();
        return getAuth().handler(request);
      },
      POST: async ({ request }: { request: Request }) => {
        await ensureReady();
        return getAuth().handler(request);
      },
    },
  },
});
