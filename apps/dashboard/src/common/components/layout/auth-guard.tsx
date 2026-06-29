'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTRPC } from '@/components/providers/trpc';
import { routes } from '@/constants/routes';

/** Full-screen centered spinner shown while auth is resolving / redirecting. */
function AuthPending() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Loader2 className="size-5 animate-spin text-muted-foreground" />
      <span className="sr-only">Checking your session…</span>
    </div>
  );
}

/**
 * Client-side auth gate for the dashboard. Asks the server (`auth.me`) whether
 * there's a valid session and redirects to /login if not. This is the
 * authoritative check rendered in the browser; `proxy.ts` is the fast,
 * optimistic edge check that runs first. Until the query resolves, only the
 * spinner renders — so the gated pages (and their `useSearchParams` usage)
 * never run during prerender.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const trpc = useTRPC();
  const { data: user, isPending, isError } = useQuery(trpc.auth.me.queryOptions());

  const unauthenticated = !isPending && (isError || !user);

  useEffect(() => {
    if (unauthenticated) {
      router.replace(routes.login);
    }
  }, [unauthenticated, router]);

  if (isPending || unauthenticated) {
    return <AuthPending />;
  }

  return <>{children}</>;
}
