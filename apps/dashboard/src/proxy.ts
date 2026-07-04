import { NextResponse, type NextRequest } from 'next/server';
import { routes } from '@/constants/routes';

/**
 * Edge gate for the dashboard (Next 16 Proxy, formerly `middleware`). This is
 * an *optimistic* cookie-presence check only — the authoritative session check
 * (verifying/refreshing the sealed WorkOS session) happens server-side in tRPC
 * (`userProcedure`) and route handlers. See AUTH.md.
 *
 * Only navigations are gated; `/api/*` and the OAuth callback are excluded via
 * the matcher so XHR/tRPC calls get real JSON errors and the callback can set
 * the session before any gate runs.
 */
const AUTH_ROUTES: string[] = [routes.login, routes.signup];
// Publicly reachable marketing pages: the landing page at the root.
const MARKETING_ROUTES: string[] = [routes.landing, routes.mcp];
const PUBLIC_ROUTES: string[] = [...AUTH_ROUTES, ...MARKETING_ROUTES];

// Host-only sealed-session cookie set by the WorkOS auth module
// (src/server/auth). Kept in sync by name — the edge runtime can't import the
// server-only auth module.
const SESSION_COOKIE = 'wos-session';

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);

  // Signed-in users have no business on the auth pages or the marketing root —
  // send them to the dashboard.
  const redirectsAuthedAway = AUTH_ROUTES.includes(pathname) || pathname === routes.landing;
  if (hasSession && redirectsAuthedAway) {
    const url = req.nextUrl.clone();
    url.pathname = routes.home;
    return NextResponse.redirect(url);
  }

  if (PUBLIC_ROUTES.includes(pathname) || hasSession) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = routes.login;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next internals, static assets, the API routes (tRPC + uploads + MCP,
  // which guard themselves), the OAuth callback (`/auth/callback`, which sets the
  // session), the health endpoint, the /access handshake (which guards itself so
  // a logged-out viewer keeps its `next` target), the `.well-known/*` OAuth
  // metadata (MCP clients must reach it unauthenticated to discover AuthKit), and
  // the SEO metadata routes (crawlers have no session cookie and must not be
  // bounced to /login).
  matcher: [
    '/((?!api|_next/static|_next/image|favicon|healthz|access|auth/callback|robots\\.txt|sitemap\\.xml|opengraph-image|\\.well-known).*)',
  ],
};
