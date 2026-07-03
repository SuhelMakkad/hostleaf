import { NextResponse, type NextRequest } from 'next/server';
import { BRAND_NAME } from '@/constants/brand';
import { routes } from '@/constants/routes';
import { getSession } from '@/server/auth';
import { signAccessToken } from '@/server/auth/site-access';
import {
  canViewProject,
  getProjectBySubdomain,
  requestProjectAccess,
} from '@/server/features/projects';
import { env } from '@/utils/env';

/**
 * Per-site access handshake (control plane side).
 *
 * The site-server Worker redirects unauthenticated viewers of a private/shared
 * site here as `GET /access?next=<original preview URL>`. We verify the dashboard
 * session (its host-only cookie — never shared across subdomains, PRD §8) and
 * the viewer's authorization, then mint a short-lived signed token and bounce
 * back to the preview host's `/__preview/access` endpoint, which sets a host-only
 * cookie scoped to that one site. See src/server/auth/site-access.ts.
 *
 * This route guards itself (it's excluded from the proxy matcher) so a logged-out
 * viewer is sent to /login with a `next` back here rather than losing the target.
 */

const SITE_HOST = env.NEXT_PUBLIC_SITE_HOST;
const SITE_SUFFIX = `.${SITE_HOST}`;

// Escape user-derived text before interpolating into the inline HTML below.
const escapeHtml = (s: string): string =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c
  );

// A page-ish HTML response for the terminal cases (no JSON; this is hit by a
// browser navigating from the preview site).
function htmlResponse(status: number, title: string, body: string): NextResponse {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#1a1a1a}h1{font-size:1.1rem;margin:0 0 .5rem}p{color:#555;margin:.25rem 0}a{color:#2563eb}form{margin:.75rem 0}button{font:inherit;color:#fff;background:#2563eb;border:0;border-radius:6px;padding:.5rem 1rem;cursor:pointer}</style></head><body><h1>${title}</h1>${body}</body></html>`;
  return new NextResponse(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

// Parse the `next` target: it must be an absolute URL on a preview subdomain
// (`<label>.<SITE_HOST>`). Returns the subdomain + the path to return to, or null
// when it isn't a valid preview URL (open-redirect guard).
function parseNext(raw: string | null): { subdomain: string; origin: string; path: string } | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.host !== SITE_HOST && !url.host.endsWith(SITE_SUFFIX)) return null;
  const subdomain = url.host.slice(0, -SITE_SUFFIX.length);
  if (!subdomain || subdomain.includes('.')) return null;
  return { subdomain, origin: url.origin, path: `${url.pathname}${url.search}` };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const target = parseNext(req.nextUrl.searchParams.get('next'));
  if (!target) {
    return htmlResponse(400, 'Invalid link', '<p>This access link is malformed.</p>');
  }

  // Authenticate via the dashboard session. If signed out, send to login and
  // come back here afterward to finish the handshake.
  const session = await getSession();
  const user = session?.user ?? null;
  if (!user) {
    const here = `${req.nextUrl.pathname}${req.nextUrl.search}`;
    const login = new URL(routes.login, req.nextUrl.origin);
    login.searchParams.set('next', here);
    return NextResponse.redirect(login);
  }

  const project = await getProjectBySubdomain(target.subdomain);
  if (!project) {
    return htmlResponse(404, 'Site not found', '<p>No site is published at this address.</p>');
  }

  // Public sites never reach the handshake, but handle it gracefully.
  if (project.visibility === 'public') {
    return NextResponse.redirect(`${target.origin}${target.path}`);
  }

  const allowed = await canViewProject(project, { id: user.id, email: user.email });
  if (!allowed) {
    const rawNext = req.nextUrl.searchParams.get('next') ?? '';
    return htmlResponse(
      403,
      'No access',
      `<p>You're signed in as <strong>${escapeHtml(user.email)}</strong>, but you don't have access to this site.</p><p>Ask the owner to share it with you, or request access below.</p><form method="post" action="/access"><input type="hidden" name="next" value="${escapeHtml(rawNext)}"><button type="submit">Request access</button></form><p><a href="${env.APP_URL}">Go to ${BRAND_NAME}</a></p>`
    );
  }

  const token = signAccessToken({ projectId: project.id, email: user.email });
  const back = new URL(`${target.origin}/__preview/access`);
  back.searchParams.set('token', token);
  back.searchParams.set('next', target.path);
  return NextResponse.redirect(back);
}

/**
 * "Request access" submission from the 403 page above. Identity comes ONLY from
 * the session — the form carries just the `next` target, which is re-validated
 * by `parseNext` and the viewer's authorization re-checked server-side.
 *
 * CSRF: the session cookie is host-only and SameSite=Lax, so cross-site POSTs
 * arrive without a session; the operation is also idempotent and deduplicated
 * (one row + one email per project/email pair), so a forged submit is harmless.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  // formData() throws on a missing/non-form body — treat that as a bad request.
  const form = await req.formData().catch(() => null);
  const rawNext = form?.get('next');
  const target = parseNext(typeof rawNext === 'string' ? rawNext : null);
  if (!target) {
    return htmlResponse(400, 'Invalid link', '<p>This access link is malformed.</p>');
  }
  const handshake = `/access?next=${encodeURIComponent(`${target.origin}${target.path}`)}`;

  // Session expired mid-flow — restart the GET handshake via login.
  const session = await getSession();
  const user = session?.user ?? null;
  if (!user) {
    const login = new URL(routes.login, req.nextUrl.origin);
    login.searchParams.set('next', handshake);
    return NextResponse.redirect(login, 303);
  }

  const project = await getProjectBySubdomain(target.subdomain);
  if (!project) {
    return htmlResponse(404, 'Site not found', '<p>No site is published at this address.</p>');
  }

  // A request only makes sense when the viewer truly lacks access. Public,
  // private, owner, and already-shared viewers all pass canViewProject — bounce
  // them through the normal GET handshake instead of recording anything.
  const allowed = await canViewProject(project, { id: user.id, email: user.email });
  if (allowed) {
    return NextResponse.redirect(new URL(handshake, req.nextUrl.origin), 303);
  }

  const { created } = await requestProjectAccess({
    project,
    requester: { id: user.id, email: user.email },
  });
  return created
    ? htmlResponse(
        200,
        'Request sent',
        `<p>The owner has been notified that <strong>${escapeHtml(user.email)}</strong> would like access.</p><p>You'll get an email when they share the site with you.</p><p><a href="${env.APP_URL}">Go to ${BRAND_NAME}</a></p>`
      )
    : htmlResponse(
        200,
        'Request already sent',
        `<p>You've already requested access as <strong>${escapeHtml(user.email)}</strong>. The owner has been notified.</p><p><a href="${env.APP_URL}">Go to ${BRAND_NAME}</a></p>`
      );
}
