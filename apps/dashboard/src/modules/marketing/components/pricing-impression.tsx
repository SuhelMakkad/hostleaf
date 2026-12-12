'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';

export function PricingImpression() {
  useEffect(() => {
    const section = document.getElementById('pricing');
    if (!section || typeof IntersectionObserver === 'undefined') return;
    let inView = false;
    let stopped = false;
    const stop = () => {
      stopped = true;
      observer.disconnect();
      document.removeEventListener('visibilitychange', recordIfVisible);
    };
    const recordIfVisible = () => {
      if (stopped || !inView || document.hidden) return;
      stop();
      track('pricing_viewed');
    };
    const observer = new IntersectionObserver((entries) => {
      inView = entries.at(-1)?.isIntersecting ?? false;
      recordIfVisible();
    });
    document.addEventListener('visibilitychange', recordIfVisible);
    observer.observe(section);
    return stop;
  }, []);
  return null;
}
