'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { metaPixelTrack } from '@/lib/meta-pixel';

/**
 * The pixel only tracks the initial page load by itself; client-side App
 * Router navigations need a manual PageView per pathname change.
 */
export const RouteChangePageView = () => {
  const pathname = usePathname();
  const lastPathname = useRef(pathname);

  useEffect(() => {
    // The base snippet already tracked the initial load.
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    metaPixelTrack('PageView');
  }, [pathname]);

  return null;
};
