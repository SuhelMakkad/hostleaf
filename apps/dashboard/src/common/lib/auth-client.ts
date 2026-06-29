import { adminClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/**
 * Browser auth client. Talks to the /api/auth/* route handler on the same
 * origin, so no baseURL is needed.
 *
 * Exposes: authClient.signUp.email(...), authClient.signIn.email(...),
 * authClient.signOut(), authClient.useSession(). The `adminClient` plugin
 * mirrors the server `admin` plugin so `session.user.role` is typed.
 */
export const authClient = createAuthClient({ plugins: [adminClient()] });
