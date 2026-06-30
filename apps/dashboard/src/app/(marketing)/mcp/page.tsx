'use client';

import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { useTRPC } from '@/components/providers/trpc';
import { MarketingFooter } from '@/modules/marketing/components/marketing-footer';
import { ConsoleHeader } from '@/modules/marketing/pages/landing/_components/console-header';
import { McpPage } from '@/modules/marketing/pages/mcp';

const MCPPage = () => {
  const trpc = useTRPC();
  const { data: user, isPending, isError } = useQuery(trpc.auth.me.queryOptions());

  const unauthenticated = !isPending && (isError || !user);

  if (unauthenticated) {
    return (
      <>
        <ConsoleHeader />
        <McpPage />
        <MarketingFooter />
      </>
    );
  }

  return (
    <DashboardLayout>
      <McpPage />
    </DashboardLayout>
  );
};

export default MCPPage;
