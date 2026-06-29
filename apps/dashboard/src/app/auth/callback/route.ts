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

export async function GET(req: NextRequest): Promise<never> {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNext(req.nextUrl.searchParams.get('state'));

  if (!code) redirect(routes.login);

  try {
    await completeLogin(code);
  } catch (error) {
    if (error instanceof SuspendedError) {
      redirect(`${routes.login}?error=suspended`);
    }
    console.error('[auth/callback] login failed', error);
    redirect(`${routes.login}?error=auth_failed`);
  }

  redirect(next);
}
