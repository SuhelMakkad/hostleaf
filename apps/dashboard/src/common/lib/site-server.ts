import 'server-only';
import { env } from '@/utils/env';

// Don't let a slow/unreachable site-server stall the mutation that triggered
// the purge — the cache TTL is the backstop either way.
const PURGE_TIMEOUT_MS = 2000;

/**
 * Ask the Go site-server to drop its subdomain→id resolver cache for the given
 * labels, so a create/rename takes effect immediately instead of after the
 * server's cache TTL. Best-effort: never throws, and silently no-ops when the
 * site-server URL/token aren't configured (e.g. tests, or environments that
 * accept the TTL lag). On rename, pass BOTH the old and new subdomain — the old
 * to stop serving the previous label, the new to clear any negative cache entry.
 */
export async function purgeSubdomainCache(subdomains: string[]): Promise<void> {
  const baseUrl = env.SITE_SERVER_INTERNAL_URL;
  const token = env.SITE_SERVER_PURGE_TOKEN;
  const subs = subdomains.map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!baseUrl || !token || subs.length === 0) return;

  try {
    const res = await fetch(new URL('/internal/cache/purge', baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ subdomains: subs }),
      signal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`[site-server] cache purge failed: ${res.status} ${res.statusText}`);
    }
  } catch (err) {
    console.error('[site-server] cache purge request errored', err);
  }
}
