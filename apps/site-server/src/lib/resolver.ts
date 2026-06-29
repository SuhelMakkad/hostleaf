import { neon } from '@neondatabase/serverless';
import type { Env } from '../env';

// Maps a public subdomain label to a project's immutable id and visibility,
// replacing the Go resolver's in-memory cache with Workers KV (isolates are
// ephemeral, so a per-isolate map wouldn't persist). The dashboard's purge
// endpoint deletes KV entries so renames/visibility flips take effect at once.

export interface Resolution {
  id: string;
  visibility: string;
}

// KV's minimum expirationTtl is 60s, so both hits and misses use it (the Go
// server used 30s/5s). Misses are cached to absorb bursts to unknown hosts;
// the purge endpoint clears stale entries before the TTL anyway.
const CACHE_TTL_SECONDS = 60;

/**
 * Resolve a subdomain to its project. Returns null when no project owns the
 * subdomain. Throws on a database error (the caller maps that to a 500).
 */
export async function resolveSubdomain(env: Env, subdomain: string): Promise<Resolution | null> {
  const key = subdomain.toLowerCase();
  const cache = env.RESOLVER_CACHE;

  if (cache) {
    const cached = await cache.get(key);
    if (cached !== null) {
      return JSON.parse(cached) as Resolution | null;
    }
  }

  const sql = neon(env.DATABASE_URL);
  const rows = (await sql`
    SELECT id, visibility FROM projects WHERE subdomain = ${key}
  `) as { id: string; visibility: string }[];

  const result: Resolution | null = rows.length
    ? { id: rows[0].id, visibility: rows[0].visibility }
    : null;

  if (cache) {
    await cache.put(key, JSON.stringify(result), { expirationTtl: CACHE_TTL_SECONDS });
  }
  return result;
}
