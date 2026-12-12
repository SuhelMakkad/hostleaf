'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { setAnalyticsPlan } from '@/lib/google-analytics';

export function DashboardAnalytics() {
  const trpc = useTRPC();
  const { data } = useQuery(trpc.billing.getSubscription.queryOptions());
  const plan = data?.plan;
  useEffect(() => {
    setAnalyticsPlan(plan);
    return () => setAnalyticsPlan(undefined);
  }, [plan]);
  return null;
}
