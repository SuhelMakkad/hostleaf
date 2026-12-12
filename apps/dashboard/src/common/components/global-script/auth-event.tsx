'use client';

import { useEffect } from 'react';
import { AUTH_EVENT_COOKIE, SECURE_AUTH_EVENT } from '@/constants/analytics';
import { track } from '@/lib/analytics';
import { metaPixelTrack } from '@/lib/meta-pixel';

function takeAuthEvent() {
  try {
    const prefix = `${AUTH_EVENT_COOKIE}=`;
    const value = document.cookie.split('; ').find((cookie) => cookie.startsWith(prefix));
    if (!value) return;
    document.cookie = `${prefix}; Max-Age=0; Path=/; SameSite=Lax${SECURE_AUTH_EVENT ? '; Secure' : ''}`;
    return value.slice(prefix.length);
  } catch {
    // Some browsers deny document.cookie access entirely.
    return undefined;
  }
}

export function AuthEvent() {
  useEffect(() => {
    const value = takeAuthEvent();
    if (!value) return;
    const [event, provider] = value.split('.');
    if (event === 'login_failed') {
      track('login_failed');
    } else if (event === 'sign_up' || event === 'login') {
      const method = provider === 'google' || provider === 'github' ? provider : 'social';
      track(event, { method });
      if (event === 'sign_up') metaPixelTrack('CompleteRegistration');
    }
  }, []);
  return null;
}
