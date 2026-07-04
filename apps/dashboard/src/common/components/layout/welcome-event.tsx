'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { trackSignUp } from '@/lib/analytics';

/**
 * Fires the one-time `sign_up` GA event when the post-login redirect carries
 * `?welcome=1` (set by the auth callback for freshly created accounts), then
 * strips the param so it doesn't refire on refresh/back navigation.
 */
export function WelcomeEvent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get('welcome') !== '1') return;
    trackSignUp();
    const params = new URLSearchParams(searchParams);
    params.delete('welcome');
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }, [searchParams, router, pathname]);

  return null;
}
