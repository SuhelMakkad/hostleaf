import type { Env } from '../env';

// Cache invalidation for the dashboard backend. Extends the Go server's endpoint
// (which only dropped resolver-cache entries) to also evict edge-cached content:
//   - `subdomains` → delete KV resolver entries (rename/visibility propagation)
//   - `urls`       → delete from the edge content cache (upload/edit/delete)
// Guarded by a shared bearer token; disabled (404) when the token is unset.

const MAX_BODY_BYTES = 64 * 1024;

interface PurgeBody {
  subdomains?: string[];
  urls?: string[];
}

export async function handlePurge(request: Request, env: Env): Promise<Response> {
  if (!env.HOSTLEAF_PURGE_TOKEN) {
    return new Response('not found', { status: 404 });
  }
  if (request.method !== 'POST') {
    return new Response('method not allowed', { status: 405 });
  }
  if (!bearerMatches(request, env.HOSTLEAF_PURGE_TOKEN)) {
    return new Response('unauthorized', { status: 401 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return new Response('payload too large', { status: 413 });
  }
  let body: PurgeBody;
  try {
    body = JSON.parse(raw) as PurgeBody;
  } catch {
    return new Response('bad request', { status: 400 });
  }

  const subdomains = (body.subdomains ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);
  const urls = (body.urls ?? []).map((u) => u.trim()).filter((u) => u.length > 0);

  const cache = caches.default;
  await Promise.all([
    ...(env.RESOLVER_CACHE ? subdomains.map((s) => env.RESOLVER_CACHE!.delete(s)) : []),
    ...urls.map((u) => cache.delete(new Request(u))),
  ]);

  return new Response(null, { status: 204 });
}

/** Whether the request's Authorization bearer matches `token` (constant-time). */
function bearerMatches(request: Request, token: string): boolean {
  const header = request.headers.get('authorization') ?? '';
  const prefix = 'Bearer ';
  if (!header.startsWith(prefix)) return false;
  return timingSafeEqual(header.slice(prefix.length), token);
}

/** Length-independent constant-time string comparison. */
function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ (bb[i] ?? 0);
  }
  return diff === 0;
}
