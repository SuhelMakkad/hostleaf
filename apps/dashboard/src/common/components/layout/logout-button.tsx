'use client';

import { Button } from '@workspace/ui/components/button';
import { useRouter } from 'next/navigation';
import { routes } from '@/constants/routes';
import { authClient } from '@/lib/auth-client';

export function LogoutButton() {
  const router = useRouter();

  const signOut = async () => {
    await authClient.signOut();
    router.replace(routes.login);
    router.refresh();
  };

  return (
    <Button variant="ghost" size="sm" onClick={signOut}>
      Sign out
    </Button>
  );
}
