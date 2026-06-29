import { Button } from '@workspace/ui/components/button';
import { signOutAction } from '@/modules/auth/actions';

/**
 * Sign-out control. Posts to the `signOutAction` server action (sign-out mutates
 * state, so it must never be a GET) which clears the session cookie and redirects
 * to the WorkOS logout URL.
 */
export function LogoutButton() {
  return (
    <form action={signOutAction}>
      <Button variant="ghost" size="sm" type="submit">
        Sign out
      </Button>
    </form>
  );
}
