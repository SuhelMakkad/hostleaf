'use client';

import { useQuery } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from '@workspace/ui/components/avatar';
import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Loader2, LogOut } from 'lucide-react';
import { useTRPC } from '@/components/providers/trpc';
import { signOutAction } from '@/modules/auth/actions';
import { initials } from '@/utils/initials';
import { ColorThemePicker } from './components/color-theme-picker';
import { ThemeModePicker } from './components/theme-mode-picker';

/** Read-only view of the signed-in user's account, with a sign-out shortcut. */
export function ProfilePage() {
  const trpc = useTRPC();
  const { data: user, isPending } = useQuery(trpc.auth.me.queryOptions());

  if (isPending) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) {
    return null;
  }

  const { name, email, createdAt, profilePictureUrl } = user;
  const memberSince = createdAt ? new Date(createdAt).toLocaleDateString() : '—';

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-10">
      <header className="mb-6">
        <h1 className="text-xl font-semibold">Profile</h1>
        <p className="text-sm text-muted-foreground">Your account information.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Avatar size="lg">
            <AvatarImage src={profilePictureUrl ?? undefined} />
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
            <form action={signOutAction}>
              <Button variant="outline" type="submit">
                <LogOut />
                Sign out
              </Button>
            </form>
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
