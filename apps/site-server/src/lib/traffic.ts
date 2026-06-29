import { neon } from '@neondatabase/serverless';
import type { Env } from '../env';

// Per-project request/byte accounting for the admin usage dashboard. The Go
// server buffered counts in memory and flushed every 30s; a Worker isolate is
// ephemeral, so each request upserts directly via ctx.waitUntil() (after the
// response is sent). Edge caching means most repeat hits never reach the Worker,
// keeping write volume low. The SQL matches the Go recorder's upsert exactly.

/**
 * Record one request (and the bytes served) for a project on today's UTC day.
 * Best-effort and non-blocking: scheduled on ctx.waitUntil, errors are logged.
 */
export function recordTraffic(
  env: Env,
  ctx: ExecutionContext,
  projectId: string,
  bytes: number
): void {
  if (!projectId) return;
  const day = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  const sql = neon(env.DATABASE_URL);
  ctx.waitUntil(
    sql`
      INSERT INTO project_traffic (project_id, day, requests, bytes)
      VALUES (${projectId}, ${day}, 1, ${bytes})
      ON CONFLICT (project_id, day) DO UPDATE
      SET requests = project_traffic.requests + 1,
          bytes = project_traffic.bytes + EXCLUDED.bytes
    `.then(
      () => undefined,
      (err: unknown) => console.error('traffic upsert failed', err)
    )
  );
}
