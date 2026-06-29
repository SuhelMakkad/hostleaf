'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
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
