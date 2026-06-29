import 'server-only';
import { env } from '@/utils/env';
import { siteUrl } from '@/utils/site-url';

// Don't let a slow/unreachable Worker stall the mutation that triggered the
// purge — the cache TTL is the backstop either way.
const PURGE_TIMEOUT_MS = 2000;

/**
 * POST a purge request to the site-server Worker's `/internal/cache/purge`
 * endpoint. Best-effort: never throws, and silently no-ops when the Worker
 * URL/token aren't configured (e.g. tests, or environments that accept the TTL
 * lag). The Worker invalidates its KV resolver cache for `subdomains` and drops
 * `urls` from its edge content cache.
 */
async function postPurge(body: { subdomains?: string[]; urls?: string[] }): Promise<void> {
  const baseUrl = env.SITE_SERVER_INTERNAL_URL;
  const token = env.SITE_SERVER_PURGE_TOKEN;
  if (!baseUrl || !token) return;
  if ((body.subdomains?.length ?? 0) === 0 && (body.urls?.length ?? 0) === 0) return;

  try {
    const res = await fetch(new URL('/internal/cache/purge', baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`[site-server] cache purge failed: ${res.status} ${res.statusText}`);
    }
  } catch (err) {
    console.error('[site-server] cache purge request errored', err);
  }
}

/**
 * Ask the Worker to drop its subdomain→id resolver cache for the given labels,
 * so a create/rename/visibility change takes effect immediately instead of
 * after the resolver TTL. On rename, pass BOTH the old and new subdomain — the
 * old to stop serving the previous label, the new to clear any negative entry.
 */
export async function purgeSubdomainCache(subdomains: string[]): Promise<void> {
  const subs = subdomains.map((s) => s.trim().toLowerCase()).filter(Boolean);
  await postPurge({ subdomains: subs });
}

/**
 * Ask the Worker to drop the given project-relative paths from its edge content
 * cache, so an upload/edit/delete/rename is served fresh immediately instead of
 * after the content cache TTL. Builds the public site URL for each path.
 */
export async function purgeSiteContent(subdomain: string, paths: string[]): Promise<void> {
  const origin = siteUrl(subdomain);
  const urls = paths
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `${origin}/${p.replace(/^\/+/, '')}`);
  await postPurge({ urls });
}
