import { getAuth } from "./auth";
import { migrate, type MigrationReport } from "./migrations";

let ready: Promise<{ report: MigrationReport }> | undefined;

/**
 * One-time boot: migrate, then hand back a usable auth instance.
 * Memoised so concurrent first requests share a single migration run.
 */
export function ensureReady(): Promise<{ report: MigrationReport }> {
  if (!ready) {
    ready = (async () => {
      const report = await migrate();
      // Touch the instance so misconfiguration surfaces at boot, not on first sign-in.
      getAuth();
      return { report };
    })().catch((error) => {
      ready = undefined; // allow a retry on the next request
      throw error;
    });
  }
  return ready;
}
