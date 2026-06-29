'use client';

import { Avatar, AvatarFallback } from '@workspace/ui/components/avatar';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Loader2, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { routes } from '@/constants/routes';
import { authClient } from '@/lib/auth-client';
import { initials } from '@/utils/initials';
import { ColorThemePicker } from './components/color-theme-picker';
import { ThemeModePicker } from './components/theme-mode-picker';

/** Read-only view of the signed-in user's account, with a sign-out shortcut. */
export function ProfilePage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!session) {
    return null;
  }

  const { name, email, createdAt } = session.user;
  const memberSince = createdAt ? new Date(createdAt).toLocaleDateString() : '—';

  const signOut = async () => {
    await authClient.signOut();
    router.replace(routes.login);
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-10">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">Profile</h1>
        <p className="text-sm text-muted-foreground">Your account information.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Avatar size="lg">
            <AvatarFallback>{initials(name || email)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <CardTitle className="text-base">{name || email}</CardTitle>
            {name && <span className="text-xs text-muted-foreground">{email}</span>}
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Name</dt>
              <dd className="text-sm">{name || '—'}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Email</dt>
              <dd className="text-sm">{email}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">Member since</dt>
              <dd className="text-sm">{memberSince}</dd>
            </div>
          </dl>
          <div className="mt-6 border-t pt-4">
            <Button variant="outline" onClick={signOut}>
              <LogOut />
              Sign out
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>Customize how the dashboard looks on this device.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Mode</span>
            <ThemeModePicker />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Color theme</span>
            <ColorThemePicker />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
