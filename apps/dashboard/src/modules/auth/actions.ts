'use server';

import { redirect } from 'next/navigation';
import { routes } from '@/constants/routes';
import { type AuthProvider, getAuthorizationUrl, signOutSession } from '@/server/auth';

// Only honor same-site, path-relative `next` targets so sign-in can't be turned
// into an open redirect. Rejects absolute URLs and protocol-relative `//host`.
function safeNext(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return routes.home;
  }
  return raw;
}

/**
 * Start a social sign-in: redirect straight to the provider (Google/GitHub). The
 * post-login target is round-tripped through OAuth `state` and validated again in
 * the callback. PKCE/state handling lives inside the WorkOS SDK.
 */
export async function startLogin(provider: AuthProvider, next?: string): Promise<never> {
  redirect(getAuthorizationUrl(provider, safeNext(next)));
}

/** Sign out (POST server action): clear the session and redirect to WorkOS logout. */
export async function signOutAction(): Promise<never> {
  redirect(await signOutSession());
}
