'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { track } from '@/lib/analytics';
import type { PlanSlug } from '@/lib/plan-limits';

const destinations = {
  '/login': 'login',
  '/signup': 'signup',
  '#pricing': 'pricing',
  '#features': 'features',
  '#mcp': 'mcp',
} as const;

// Keep the marketing sections server-rendered. Only known destinations have
// analytics labels, never link text or a raw href.
export function MarketingLink({
  placement,
  plan,
  onClick,
  ...props
}: ComponentProps<typeof Link> & {
  placement: 'header' | 'hero' | 'pricing' | 'closing' | 'footer';
  plan?: PlanSlug;
}) {
  return (
    <Link
      {...props}
      onClick={(event) => {
        onClick?.(event);
        const href = props.href;
        if (typeof href !== 'string' || !Object.hasOwn(destinations, href)) return;
        const destination = destinations[href as keyof typeof destinations];
        track('marketing_cta_clicked', { placement, destination, ...(plan && { plan }) });
      }}
    />
  );
}
