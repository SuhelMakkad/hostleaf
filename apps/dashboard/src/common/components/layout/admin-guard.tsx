'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';

/** Full-screen centered spinner shown while the role check resolves. */
function AdminPending() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
      <span className="sr-only">Checking your access…</span>
    </div>
  );
}

/**
 * Role gate for admin-only pages. Sits inside the dashboard's existing
 * `AuthGuard` (so a session already exists) and additionally requires the
 * `admin` role — non-admins are bounced to the projects home. The server-side
 * `adminProcedure` is the real enforcement; this just keeps the UI honest.
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const trpc = useTRPC();
  const { data: me, isPending } = useQuery(trpc.auth.me.queryOptions());

  const forbidden = !isPending && !me?.isAdmin;

  useEffect(() => {
    if (forbidden) {
      router.replace(routes.home);
    }
  }, [forbidden, router]);

  if (isPending || forbidden) {
    return <AdminPending />;
  }

  return <>{children}</>;
}
