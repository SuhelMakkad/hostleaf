import 'server-only';
import { WorkOS } from '@workos-inc/node';
import { cookies } from 'next/headers';
import { env } from '@/utils/env';

/**
 * Dashboard auth (control plane only). Identity is delegated to WorkOS User
 * Management — social OAuth (Google + GitHub), no passwords. We run headless:
 * our own branded `(auth)` page deep-links to each provider via
 * `getAuthorizationUrl`, the `/auth/callback` route exchanges the code, and the
 * session lives in a host-only sealed cookie. See previews/docs/AUTH.md.
 *
 * The auth seam is `ctx.userId` / `ctx.permissions` in tRPC
 * (src/server/trpc/init.ts). Role and suspension are stored in **WorkOS user
 * metadata** (`role`, `suspended`) — no organizations/RBAC. Admins manage both
 * from the admin users page; `ADMIN_EMAILS` is a bootstrap fallback so the first
 * admin can sign in before anyone can set metadata.
 */
export const workos = new WorkOS(env.WORKOS_API_KEY, { clientId: env.WORKOS_CLIENT_ID });

/** WorkOS OAuth provider identifiers for the social buttons. */
export const PROVIDERS = { google: 'GoogleOAuth', github: 'GitHubOAuth' } as const;
export type AuthProvider = keyof typeof PROVIDERS;

/** Synthetic permission gating the admin dashboard (see adminProcedure). */
export const ADMIN_PERMISSION = 'admin';

/** WorkOS user-metadata keys we own. */
const ROLE_KEY = 'role';
const SUSPENDED_KEY = 'suspended';
// Set to 'true' on a user's first successful login. Its absence is how we tell a
// brand-new account from a returning one, since WorkOS exposes no new-user flag.
const ONBOARDED_KEY = 'isOnboarded';
export type UserRole = 'admin' | 'member';

/** Host-only sealed-session cookie. Never shared across subdomains (PRD §8). */
const SESSION_COOKIE = 'wos-session';

const cookieOptions = {
  httpOnly: true,
  // HTTPS-only in the cluster; plain http on localhost for dev.
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  // No `domain` → host-only, so the hosted `*.hostleaf.cloud` sites can't read the
  // dashboard session.
} as const;

/** Thrown by `completeLogin` when a suspended user tries to sign in. */
export class SuspendedError extends Error {
  constructor() {
    super('This account is suspended.');
    this.name = 'SuspendedError';
  }
}

/** Minimal WorkOS-user shape the metadata helpers read. */
type MetaUser = { email: string; metadata?: Record<string, string> };

/** Effective role: the metadata `role`, or `admin` via the bootstrap allow-list. */
export function userRole(user: MetaUser): UserRole {
  if (user.metadata?.[ROLE_KEY] === 'admin') return 'admin';

  return 'member';
}

/** Whether the user has been suspended (locked out) via metadata. */
export function userIsSuspended(user: MetaUser): boolean {
  return user.metadata?.[SUSPENDED_KEY] === 'true';
}

/** Trimmed user shape exposed to the rest of the app. */
export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  profilePictureUrl: string | null;
  createdAt: string;
};

export type Session = {
  user: SessionUser;
  /** Synthetic permissions derived from the user's role. */
  permissions: string[];
};

/**
 * Build the authorization URL for a social provider. Returns a URL that
 * deep-links straight to Google/GitHub (no hosted AuthKit screen). `state`
 * round-trips the post-login redirect target back to the callback.
 */
export function getAuthorizationUrl(provider: AuthProvider, state?: string): string {
  return workos.userManagement.getAuthorizationUrl({
    provider: PROVIDERS[provider],
    redirectUri: env.WORKOS_REDIRECT_URI,
    ...(state ? { state } : {}),
  });
}

/**
 * Finish the OAuth flow: exchange the code for a sealed session and set the
 * host-only cookie. Rejects suspended users (`SuspendedError`). Returns the
 * authenticated user plus `isNewUser` — true on the account's first-ever login,
 * so the caller can fire the one-time `sign_up` analytics event.
 */
export async function completeLogin(
  code: string
): Promise<{ user: SessionUser; isNewUser: boolean; method: AuthProvider | 'social' }> {
  const auth = await workos.userManagement.authenticateWithCode({
    code,
    session: { sealSession: true, cookiePassword: env.WORKOS_COOKIE_PASSWORD },
  });

  if (userIsSuspended(auth.user)) throw new SuspendedError();

  if (!auth.sealedSession) {
    throw new Error('WorkOS did not return a sealed session — check session config.');
  }

  // First login iff we haven't stamped the onboarded marker yet. Stamp it now so
  // the next login reads it back and skips — exact-once, immune to request
  // latency (unlike a createdAt time window).
  const isNewUser = auth.user.metadata?.[ONBOARDED_KEY] !== 'true';
  if (isNewUser) {
    try {
      await workos.userManagement.updateUser({
        userId: auth.user.id,
        metadata: { [ONBOARDED_KEY]: 'true' },
      });
    } catch (err) {
      // Never block sign-in on the marker write — re-greeting a user is far
      // better than a failed login. Worst case it retries on the next login.
      console.error('[auth] failed to mark user onboarded', err);
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, auth.sealedSession, cookieOptions);

  const provider = 'authenticationMethod' in auth ? auth.authenticationMethod : null;
  const method =
    provider === PROVIDERS.google ? 'google' : provider === PROVIDERS.github ? 'github' : 'social';
  return { user: toSessionUser(auth.user), isNewUser, method };
}

/**
 * Resolve the current session from the sealed cookie, or `null` when signed out,
 * suspended, or the session can't be refreshed. Transparently refreshes an
 * expired access token (re-sealing the cookie) and clears the cookie on any
 * terminal failure so the edge gate doesn't loop. Suspension takes effect on the
 * next refresh (within the WorkOS access-token lifetime) since metadata is only
 * re-read from WorkOS on refresh.
 */
export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const sessionData = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionData) return null;

  const session = workos.userManagement.loadSealedSession({
    sessionData,
    cookiePassword: env.WORKOS_COOKIE_PASSWORD,
  });

  const result = await session.authenticate().catch(() => null);
  if (!result) {
    await signOutSession();
    return null;
  }

  if (result.authenticated) {
    // The sealed session JWT caches the user at seal-time; fetch fresh to pick
    // up metadata changes (role, suspended) made after login.
    const freshUser = await workos.userManagement.getUser(result.user.id);
    if (userIsSuspended(freshUser)) return clearAndReject(cookieStore);
    return toSession(freshUser);
  }

  // Access token expired but the refresh token may still be valid — refresh,
  // re-read metadata, and persist the new sealed cookie when we can write.
  const refreshed = await session.refresh();
  if (!refreshed.authenticated) return clearAndReject(cookieStore);
  if (userIsSuspended(refreshed.user)) return clearAndReject(cookieStore);
  if (refreshed.sealedSession) {
    try {
      cookieStore.set(SESSION_COOKIE, refreshed.sealedSession, cookieOptions);
    } catch {
      // Read-only context (Server Component render) — the refreshed session is
      // still valid for this request; the cookie persists on the next mutation.
    }
  }
  return toSession(refreshed.user);
}

/** Clear the session cookie and return the WorkOS logout URL to redirect to. */
export async function signOutSession(returnTo?: string): Promise<string> {
  const cookieStore = await cookies();
  const sessionData = cookieStore.get(SESSION_COOKIE)?.value;
  cookieStore.delete(SESSION_COOKIE);

  const fallback = returnTo ?? env.APP_URL;
  if (!sessionData) return fallback;
  try {
    const session = workos.userManagement.loadSealedSession({
      sessionData,
      cookiePassword: env.WORKOS_COOKIE_PASSWORD,
    });
    return await session.getLogoutUrl(returnTo ? { returnTo } : undefined);
  } catch {
    return fallback;
  }
}

// --- Admin metadata mutations -----------------------------------------------

/** Set a user's role (writes `metadata.role`). */
export async function setUserRole(userId: string, role: UserRole): Promise<void> {
  await workos.userManagement.updateUser({ userId, metadata: { [ROLE_KEY]: role } });
}

/** Suspend or un-suspend a user (writes/clears `metadata.suspended`). */
export async function setUserSuspended(userId: string, suspended: boolean): Promise<void> {
  await workos.userManagement.updateUser({
    userId,
    metadata: { [SUSPENDED_KEY]: suspended ? 'true' : null },
  });
}

// --- internals ---------------------------------------------------------------

function clearAndReject(cookieStore: Awaited<ReturnType<typeof cookies>>): null {
  try {
    cookieStore.delete(SESSION_COOKIE);
  } catch {
    // Read-only render context — nothing to clear here.
  }
  return null;
}

function toSession(user: MetaUser & Parameters<typeof toSessionUser>[0]): Session {
  return {
    user: toSessionUser(user),
    permissions: userRole(user) === 'admin' ? [ADMIN_PERMISSION] : [],
  };
}

function toSessionUser(user: {
  id: string;
  email: string;
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  profilePictureUrl?: string | null;
  createdAt: string;
}): SessionUser {
  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return {
    id: user.id,
    email: user.email,
    name: user.name || fullName || null,
    profilePictureUrl: user.profilePictureUrl ?? null,
    createdAt: user.createdAt,
  };
}
