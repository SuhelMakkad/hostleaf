import { redirect } from 'next/navigation';
import { type NextRequest } from 'next/server';
import { routes } from '@/constants/routes';
import { completeLogin, SuspendedError } from '@/server/auth';

/**
 * OAuth callback. WorkOS redirects here after the user authorizes with Google or
 * GitHub. We exchange the `code` for a sealed session (set as a host-only cookie
 * by `completeLogin`) and bounce to the originally requested page carried in
 * `state`. This path must match `WORKOS_REDIRECT_URI` and is excluded from the
 * proxy gate (no session exists yet when it runs).
 */

// Only honor same-site, path-relative redirect targets so the callback can't be
// turned into an open redirect. Rejects absolute URLs and protocol-relative.
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return routes.home;
  }
  return raw;
}

/** Append `welcome=1` to a same-site path so the dashboard fires `sign_up` once. */
function withWelcomeParam(path: string): string {
  const url = new URL(path, 'http://localhost');
  url.searchParams.set('welcome', '1');
  return `${url.pathname}${url.search}`;
}

export async function GET(req: NextRequest): Promise<never> {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNext(req.nextUrl.searchParams.get('state'));

  if (!code) redirect(routes.login);

  let result: Awaited<ReturnType<typeof completeLogin>>;
  try {
    result = await completeLogin(code);
  } catch (error) {
    if (error instanceof SuspendedError) {
      redirect(`${routes.login}?error=suspended`);
    }
    console.error('[auth/callback] login failed', error);
    redirect(`${routes.login}?error=auth_failed`);
  }

  redirect(result.isNewUser ? withWelcomeParam(next) : next);
}
