import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/utils/env';

/**
 * Per-site access tokens for private/shared hosted sites.
 *
 * The dashboard verifies the viewer's Better Auth session and authorization (in
 * the /access route handler), then mints a short-lived, signed token scoped to a
 * single project. The site-server Worker verifies that token offline with the
 * same shared secret (`HOSTLEAF_ACCESS_SECRET`) — no dashboard session is ever
 * shared across subdomains (PRD §8) and no DB lookup happens on the serving path.
 *
 * Token format (must stay in lockstep with the Worker's verifier in
 * apps/site-server/src/access.ts):
 *   `<base64url(payloadJSON)>.<base64url(HMAC_SHA256(secret, base64url(payload)))>`
 */

/** Host-only cookie the site-server sets on a preview subdomain to remember a
 * granted viewer. Must match the site-server constant. */
export const ACCESS_COOKIE_NAME = '__preview_access';

/** Lifetime of a minted token. Kept short so a removed share or a visibility
 * downgrade stops working soon after: the viewer silently re-handshakes while
 * their dashboard session is still valid. Must match the cookie Max-Age the
 * site-server sets. */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

type AccessTokenPayload = {
  /** project id (immutable storage prefix) the token grants access to */
  p: string;
  /** subject — the granted user's email (informational, for logs/audit) */
  s: string;
  /** expiry, unix seconds */
  e: number;
};

function requireSecret(): string {
  const secret = env.SITE_ACCESS_SECRET;
  if (!secret) {
    throw new Error(
      'SITE_ACCESS_SECRET is not set; cannot issue access tokens for private/shared sites.'
    );
  }
  return secret;
}

function sign(segment: string, secret: string): string {
  return createHmac('sha256', secret).update(segment).digest('base64url');
}

/**
 * Mint a compact, stateless access token proving the bearer may view `projectId`
 * until it expires. Throws if no signing secret is configured.
 */
export function signAccessToken(input: { projectId: string; email: string }): string {
  const secret = requireSecret();
  const payload: AccessTokenPayload = {
    p: input.projectId,
    s: input.email,
    e: Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  return `${body}.${sign(body, secret)}`;
}
