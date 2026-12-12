'use client';

import { Icon } from '@iconify/react';
import { Button } from '@workspace/ui/components/button';
import { useState, useTransition } from 'react';
import { track } from '@/lib/analytics';
import { startLogin } from '@/modules/auth/actions';

type Provider = 'google' | 'github';

/**
 * Social sign-in buttons. Each kicks off a provider-specific OAuth redirect via
 * the `startLogin` server action (which deep-links straight to Google/GitHub).
 * The post-login target is read from the URL's `next` param and round-tripped
 * through OAuth `state`. Auth is social-only — there is no email/password form.
 */
export function SocialButtons() {
  const [isPending, startTransition] = useTransition();
  const [active, setActive] = useState<Provider | null>(null);

  const signIn = (provider: Provider) => {
    setActive(provider);
    track('login_started', { provider, method: provider });
    const next = new URLSearchParams(window.location.search).get('next') ?? undefined;
    startTransition(() => {
      void startLogin(provider, next);
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={isPending}
        onClick={() => signIn('google')}
        className="gap-2.5"
        size="lg"
      >
        <Icon icon="logos:google-icon" className="size-4" />
        {active === 'google' && isPending ? 'Redirecting…' : 'Continue with Google'}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={isPending}
        onClick={() => signIn('github')}
        className="gap-2.5"
        size="lg"
      >
        <Icon icon="mdi:github" className="size-4" />
        {active === 'github' && isPending ? 'Redirecting…' : 'Continue with GitHub'}
      </Button>
    </div>
  );
}
