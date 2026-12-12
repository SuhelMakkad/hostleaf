'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { sendAnalytics } from '@/lib/google-analytics';

export function GoogleAnalytics({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  useEffect(() => {
    sendAnalytics();
  }, [pathname]);

  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      strategy="afterInteractive"
    />
  );
}
