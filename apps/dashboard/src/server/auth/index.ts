import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { db, schema } from '@/server/db';
import { env } from '@/utils/env';

/**
 * Emails that should be granted the `admin` role on signup, from the
 * `ADMIN_EMAILS` env allow-list. Normalized to lowercase so the comparison is
 * case-insensitive. Existing accounts must be promoted manually (the create
 * hook below only runs for new users).
 */
const ADMIN_EMAILS = new Set(
  (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
);

/**
 * Dashboard auth (control plane only). Email + password with self-serve signup,
 * backed by the existing Postgres via Drizzle. See previews/docs/AUTH.md.
 *
 * The auth seam is `ctx.userId` in tRPC (src/server/trpc/init.ts); adding an
 * OIDC/JumpCloud provider later is additive and needs no change elsewhere.
 */
export const auth = betterAuth({
  appName: 'Previews',
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    // Frictionless for the first internal cut. Flip on (and wire an email
    // sender) once verification/password-reset is needed — see AUTH.md §2i.
    requireEmailVerification: false,
    minPasswordLength: 12,
  },
  // CSRF allow-list: the dashboard's own origin.
  trustedOrigins: [env.APP_URL],
  advanced: {
    // HTTPS-only cookies in the cluster; host-only cookie on
    // previews.hostleaf.cloud (do NOT share across subdomains — PRD §8) so the
    // hosted `*.previews` sites can't read the dashboard session.
    useSecureCookies: env.NODE_ENV === 'production',
    crossSubDomainCookies: { enabled: false },
  },
  // Throttle credential stuffing on /api/auth/*.
  rateLimit: { enabled: true, storage: 'database' },
  // Role-based access (admin/user) backing the usage dashboard. Adds `role`,
  // `banned`, `banReason`, `banExpires` to user and `impersonatedBy` to session
  // — mirrored in src/server/db/auth-schema.ts.
  plugins: [admin()],
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // Bootstrap admins from the env allow-list; everyone else defaults to
          // a regular user (null role, treated as non-admin downstream).
          const role = ADMIN_EMAILS.has(user.email.toLowerCase()) ? 'admin' : undefined;
          return { data: { ...user, ...(role ? { role } : {}) } };
        },
      },
    },
  },
});
