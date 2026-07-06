'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { useEffect, useEffectEvent } from 'react';
import { trackSignUp } from '@/lib/analytics';

/**
 * Fires the one-time `sign_up` GA event when the post-login redirect carries
 * `?welcome=1` (set by the auth callback for freshly created accounts), then
 * strips the param so it doesn't refire on refresh/back navigation.
 */
export function WelcomeEvent() {
  const [welcome, setWelcome] = useQueryState('welcome', parseAsString.withDefault(''));

  const handleWelcome = useEffectEvent(() => {
    if (welcome !== '1') return;
    trackSignUp();
    setWelcome('');
  });

  useEffect(() => {
    handleWelcome();
  }, [welcome]);

  return null;
}
