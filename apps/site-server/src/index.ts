// Cloudflare Worker serving hosted static sites from R2 on the per-project
// wildcard subdomain `*.previews.hostleaf.cloud`. A faithful port of the former
// Go site-server: subdomain resolution, per-site access tokens, traffic
// accounting, and cache purge — plus an edge content cache (caches.default).
//
//   https://<subdomain>.previews.hostleaf.cloud/<path>  ->  <bucket>/<id>/<path>
import {
  ACCESS_COOKIE_MAX_AGE,
  ACCESS_COOKIE_NAME,
  accessCookie,
  verifyAccessToken,
} from './access';
import type { Env } from './env';
import { contentTypeFor, objectPath, safeNextPath, subdomainLabel } from './paths';
import { handlePurge } from './purge';
import { resolveSubdomain } from './resolver';
import { getObject } from './storage';
import { recordTraffic } from './traffic';

const VISIBILITY_PUBLIC = 'public';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/healthz') {
      return new Response('ok');
    }
    if (url.pathname === '/internal/cache/purge') {
      return handlePurge(request, env);
    }
    if (url.pathname === '/__preview/access') {
      return handleAccessGrant(request, env, url);
    }
    return serveSite(request, env, ctx, url);
  },
} satisfies ExportedHandler<Env>;

async function serveSite(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  url: URL
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return text('method not allowed', 405);
  }

  const subdomain = subdomainLabel(env.PREVIEWS_DOMAIN, url.hostname);
  if (!subdomain) return text('not found', 404);

  let resolved;
  try {
    resolved = await resolveSubdomain(env, subdomain);
  } catch (err) {
    console.error('resolve subdomain failed', subdomain, err);
    return text('internal error', 500);
  }
  if (!resolved) return text('not found', 404);

  const { id, visibility } = resolved;
  const isPrivate = visibility !== VISIBILITY_PUBLIC;

  // Private/shared sites require a valid access cookie; otherwise bounce the
  // viewer through the dashboard handshake before any bytes are served.
  if (isPrivate) {
    const token = accessCookie(request);
    if (!(await verifyAccessToken(env.PREVIEWS_ACCESS_SECRET, token, id))) {
      return redirectToAccess(env, url, request);
    }
  }

  // Edge content cache for public sites (private content is never cached). The
  // Worker runs on every request, so caching must be explicit via the Cache API.
  const cache = caches.default;
  const useCache = !isPrivate && request.method === 'GET';
  if (useCache) {
    const hit = await cache.match(request);
    if (hit) {
      recordTraffic(env, ctx, id, contentLength(hit));
      return hit;
    }
  }

  const objKey = objectPath(id, url.pathname);
  if (!objKey) return text('bad request', 400);

  const ifNoneMatch = request.headers.get('if-none-match') ?? undefined;
  let response: Response;
  try {
    const served = await serveObject(env, request, objKey, isPrivate, ifNoneMatch);
    if (served) {
      response = served;
    } else {
      // Optional per-project 404 page, else a plain 404.
      const fallback = await serveObject(env, request, `${id}/404.html`, isPrivate, undefined, 404);
      response =
        fallback ??
        new Response('404 not found', {
          status: 404,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
    }
  } catch (err) {
    console.error('serve object failed', objKey, err);
    return text('internal error', 500);
  }

  if (useCache && response.status === 200) {
    ctx.waitUntil(cache.put(request, response.clone()));
  }
  recordTraffic(env, ctx, id, contentLength(response));
  return response;
}

/**
 * Stream an object from the store as an HTTP response, or null when it is
 * absent. `overrideStatus` lets the 404-fallback serve a 404.html body with a
 * 404 status.
 */
async function serveObject(
  env: Env,
  request: Request,
  key: string,
  isPrivate: boolean,
  ifNoneMatch: string | undefined,
  overrideStatus?: number
): Promise<Response | null> {
  const method = request.method === 'HEAD' ? 'HEAD' : 'GET';
  const store = await getObject(env, key, { method, ifNoneMatch });
  if (!store) return null;

  const headers = buildHeaders(key, store, isPrivate);

  if (store.status === 304) {
    return new Response(null, { status: 304, headers });
  }
  const status = overrideStatus ?? 200;
  // HEAD: headers only, no body. Otherwise stream the store body through.
  const body = method === 'HEAD' ? null : store.body;
  return new Response(body, { status, headers });
}

function buildHeaders(key: string, store: Response, isPrivate: boolean): Headers {
  const h = new Headers();

  let ct = store.headers.get('content-type');
  if (!ct || ct === 'application/octet-stream') {
    ct = contentTypeFor(key) ?? ct ?? 'application/octet-stream';
  }
  h.set('Content-Type', ct);

  const len = store.headers.get('content-length');
  if (len && len !== '0') h.set('Content-Length', len);
  const etag = store.headers.get('etag');
  if (etag) h.set('ETag', etag);

  if (isPrivate) {
    // Never let a shared cache/CDN retain access-gated content.
    h.set('Cache-Control', 'private, no-store');
  } else {
    h.set('Cache-Control', store.headers.get('cache-control') || 'public, max-age=60');
  }
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'SAMEORIGIN');
  return h;
}

/**
 * Access handshake: exchange a dashboard-minted token for a host-only cookie
 * scoped to this preview subdomain, then redirect to the originally requested
 * path.
 */
async function handleAccessGrant(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== 'GET') return text('method not allowed', 405);

  const subdomain = subdomainLabel(env.PREVIEWS_DOMAIN, url.hostname);
  if (!subdomain) return text('not found', 404);

  let resolved;
  try {
    resolved = await resolveSubdomain(env, subdomain);
  } catch (err) {
    console.error('resolve subdomain failed', subdomain, err);
    return text('internal error', 500);
  }
  if (!resolved) return text('not found', 404);

  const token = url.searchParams.get('token');
  if (!(await verifyAccessToken(env.PREVIEWS_ACCESS_SECRET, token, resolved.id))) {
    return text('forbidden', 403);
  }

  const next = safeNextPath(url.searchParams.get('next'));
  const secure = requestScheme(request, url) === 'https';
  const cookie =
    `${ACCESS_COOKIE_NAME}=${token}; Path=/; Max-Age=${ACCESS_COOKIE_MAX_AGE}; ` +
    `HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
  return new Response(null, {
    status: 302,
    headers: { Location: next, 'Set-Cookie': cookie },
  });
}

/**
 * Redirect an unauthenticated viewer of a private/shared site to the dashboard
 * handshake. When enforcement isn't configured we cannot grant access, so we
 * fail closed with a 403 rather than leaking the site.
 */
function redirectToAccess(env: Env, url: URL, request: Request): Response {
  if (!env.PREVIEWS_ACCESS_SECRET || !env.PREVIEWS_DASHBOARD_URL) {
    return text('forbidden', 403);
  }
  const original = `${requestScheme(request, url)}://${url.host}${url.pathname}${url.search}`;
  const dashboard = env.PREVIEWS_DASHBOARD_URL.replace(/\/+$/, '');
  const dest = `${dashboard}/access?next=${encodeURIComponent(original)}`;
  return new Response(null, { status: 302, headers: { Location: dest } });
}

/** External scheme, honoring an upstream X-Forwarded-Proto. */
function requestScheme(request: Request, url: URL): string {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto;
  return url.protocol === 'https:' ? 'https' : 'http';
}

function contentLength(res: Response): number {
  const len = Number(res.headers.get('content-length'));
  return Number.isFinite(len) ? len : 0;
}

function text(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
