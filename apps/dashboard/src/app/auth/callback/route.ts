import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { type NextRequest } from 'next/server';
import { AUTH_EVENT_COOKIE, SECURE_AUTH_EVENT } from '@/constants/analytics';
import { routes } from '@/constants/routes';
import { completeLogin, SuspendedError } from '@/server/auth';
import { env } from '@/utils/env';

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

async function recordAuth(event: 'login' | 'sign_up' | 'login_failed', method = 'social') {
  if (!env.NEXT_PUBLIC_GA_ID && !(env.NEXT_PUBLIC_META_PIXEL_ID && event === 'sign_up')) return;
  try {
    (await cookies()).set(AUTH_EVENT_COOKIE, `${event}.${method}`, {
      path: '/',
      secure: SECURE_AUTH_EVENT,
      sameSite: 'lax',
      maxAge: 120,
    });
  } catch {
    // Losing an analytics event must never prevent the OAuth redirect.
  }
}

export async function GET(req: NextRequest): Promise<never> {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeNext(req.nextUrl.searchParams.get('state'));

  if (!code) {
    if (req.nextUrl.searchParams.has('error')) await recordAuth('login_failed');
    redirect(routes.login);
  }

  let result: Awaited<ReturnType<typeof completeLogin>>;
  try {
    result = await completeLogin(code);
  } catch (error) {
    await recordAuth('login_failed');
    if (error instanceof SuspendedError) {
      redirect(`${routes.login}?error=suspended`);
    }
    console.error('[auth/callback] login failed', error);
    redirect(`${routes.login}?error=auth_failed`);
  }

  await recordAuth(result.isNewUser ? 'sign_up' : 'login', result.method);
  redirect(next);
}
