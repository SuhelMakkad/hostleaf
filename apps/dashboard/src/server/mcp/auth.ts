import 'server-only';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { PlanLimits, PlanSlug } from '@/lib/plan-limits';
import { userIsSuspended, userRole, workos } from '@/server/auth';
import { resolvePlanForEmail } from '@/server/features/billing/plan';
import type { Actor } from '@/server/features/projects';
import { env } from '@/utils/env';

/**
 * MCP authentication bridge. AI agents authenticate with WorkOS AuthKit acting as
 * the OAuth 2.1 Authorization Server (the MCP route is the Resource Server). This
 * module verifies the bearer JWT and rebuilds the exact same `actor` + `limits`
 * the tRPC `userProcedure` derives from the sealed cookie — only the credential
 * differs, so every project action enforces identical ownership and billing
 * rules whether it's driven by a human or an agent. See workos.com/docs/authkit/mcp.
 *
 * Suspension takes effect within the access token's lifetime plus the user-cache
 * TTL below — no looser than the cookie path, which only re-reads WorkOS metadata
 * on token refresh (see getSession in src/server/auth/index.ts).
 */

/** Raised when MCP is hit but its env (AuthKit domain / resource URL) is unset. */
export class McpConfigError extends Error {}

/** Raised when a bearer token is missing, invalid, expired, or the user is locked
 * out. The route maps this to a 401 (never a tool error). */
export class McpAuthError extends Error {}

export type McpAuthContext = {
  actor: Actor;
  plan: PlanSlug;
  limits: PlanLimits;
};

/** AuthKit domain + resource URL, or throw a clear error if MCP isn't configured. */
function mcpConfig(): { authkitDomain: string; resource: string } {
  const authkitDomain = env.WORKOS_AUTHKIT_DOMAIN;
  const resource = env.MCP_SERVER_URL;
  if (!authkitDomain || !resource) {
    throw new McpConfigError(
      'MCP is not configured: set WORKOS_AUTHKIT_DOMAIN and MCP_SERVER_URL.'
    );
  }
  return { authkitDomain, resource };
}

// Module-level JWKS so jose caches AuthKit's signing keys across requests instead
// of refetching them on every verify. Built lazily on first use (the domain may
// be unset in non-MCP environments, and env is validated at module load).
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
function getJwks(authkitDomain: string) {
  return (jwks ??= createRemoteJWKSet(new URL(`${authkitDomain}/oauth2/jwks`)));
}

// Short-TTL cache of the resolved WorkOS user keyed by id (the JWT `sub`), so a
// chatty agent doesn't trigger a getUser round-trip per tool call. Kept ≤60s so
// a suspension/role change is honoured promptly (see header note).
const USER_CACHE_TTL_MS = 60_000;
type WorkOSUser = Awaited<ReturnType<typeof workos.userManagement.getUser>>;
const userCache = new Map<string, { user: WorkOSUser; expiresAt: number }>();

async function getCachedUser(userId: string, now: number): Promise<WorkOSUser> {
  const hit = userCache.get(userId);
  if (hit && hit.expiresAt > now) return hit.user;
  const user = await workos.userManagement.getUser(userId);
  userCache.set(userId, { user, expiresAt: now + USER_CACHE_TTL_MS });
  return user;
}

/**
 * Verify an AuthKit-issued bearer token and resolve the agent's authorization
 * context. Throws {@link McpAuthError} on any failure (missing/invalid/expired
 * token, or a suspended user) so the caller can return a 401 with the right
 * `WWW-Authenticate` challenge.
 */
export async function authContextFromBearer(token: string): Promise<McpAuthContext> {
  const { authkitDomain, resource } = mcpConfig();

  let sub: string | undefined;
  try {
    const { payload } = await jwtVerify(token, getJwks(authkitDomain), {
      issuer: authkitDomain,
      audience: resource,
    });
    sub = payload.sub;
  } catch {
    throw new McpAuthError('Invalid or expired token.');
  }
  if (!sub) throw new McpAuthError('Token is missing a subject.');

  const now = Date.now();
  let user: WorkOSUser;
  try {
    user = await getCachedUser(sub, now);
  } catch {
    throw new McpAuthError('Could not resolve the authenticated user.');
  }

  // A suspended user is treated as no longer authenticated (mirrors the cookie
  // path's clear-and-reject), so the agent gets a 401 rather than a tool error.
  if (userIsSuspended(user)) throw new McpAuthError('This account is suspended.');

  const actor: Actor = {
    id: user.id,
    email: user.email,
    isAdmin: userRole(user) === 'admin',
  };
  const { plan, limits } = await resolvePlanForEmail(user.email);
  return { actor, plan, limits };
}
