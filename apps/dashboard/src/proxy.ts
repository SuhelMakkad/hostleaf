import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import { routes } from '@/constants/routes';

/**
 * Edge gate for the dashboard (Next 16 Proxy, formerly `middleware`). This is
 * an *optimistic* cookie check only — the authoritative session check happens
 * server-side in tRPC (`userProcedure`) and route handlers. See AUTH.md §2g.
 *
 * Only navigations are gated; `/api/*` is excluded via the matcher so XHR/tRPC
 * calls get real JSON errors instead of an HTML redirect.
 */
const PUBLIC_ROUTES: string[] = [routes.login, routes.signup];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_ROUTES.includes(pathname);
  const hasSession = Boolean(getSessionCookie(req));

  // Signed-in users have no business on the auth pages.
  if (isPublic && hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = routes.home;
    return NextResponse.redirect(url);
  }

  if (isPublic || hasSession) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = routes.login;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next internals, static assets, the API routes (auth + tRPC + uploads,
  // which guard themselves), the health endpoint, and the /access handshake
  // (which guards itself so a logged-out viewer keeps its `next` target).
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|healthz|access).*)'],
};
