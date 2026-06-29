'use client';

import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '@/components/providers/trpc';
import { ActivityChart } from './components/activity-chart';
import { LabelUsageTable } from './components/label-usage-table';
import { StatCards } from './components/stat-cards';
import { StorageTable } from './components/storage-table';
import { TopOwnersTable } from './components/top-owners-table';
import { TrafficTable } from './components/traffic-table';

/** Number of days the activity charts span. */
const WINDOW_DAYS = 30;

/** Admin-only usage overview: platform KPIs, growth charts, and rankings. */
export function AdminDashboardPage() {
  const trpc = useTRPC();
  const overview = useQuery(trpc.admin.overview.queryOptions());
  const projectsSeries = useQuery(
    trpc.admin.projectsTimeseries.queryOptions({ days: WINDOW_DAYS })
  );
  const signupsSeries = useQuery(trpc.admin.signupsTimeseries.queryOptions({ days: WINDOW_DAYS }));
  const topOwners = useQuery(trpc.admin.topOwners.queryOptions());
  const labelUsage = useQuery(trpc.admin.labelUsage.queryOptions());
  const storageUsage = useQuery(trpc.admin.storageUsage.queryOptions());
  const trafficUsage = useQuery(trpc.admin.trafficUsage.queryOptions({ days: WINDOW_DAYS }));

  return (
    <div className="flex flex-col gap-6">
      <StatCards data={overview.data} isLoading={overview.isLoading} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ActivityChart
          title="Projects created"
          description={`New projects, last ${WINDOW_DAYS} days`}
          color="var(--chart-1)"
          days={WINDOW_DAYS}
          data={projectsSeries.data}
          isLoading={projectsSeries.isLoading}
        />
        <ActivityChart
          title="New signups"
          description={`New users, last ${WINDOW_DAYS} days`}
          color="var(--chart-2)"
          days={WINDOW_DAYS}
          data={signupsSeries.data}
          isLoading={signupsSeries.isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopOwnersTable data={topOwners.data} isLoading={topOwners.isLoading} />
        <LabelUsageTable data={labelUsage.data} isLoading={labelUsage.isLoading} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ActivityChart
          title="Site requests"
          description={`Hosted-site requests, last ${WINDOW_DAYS} days`}
          color="var(--chart-3)"
          days={WINDOW_DAYS}
          data={trafficUsage.data?.timeseries}
          isLoading={trafficUsage.isLoading}
        />
        <TrafficTable data={trafficUsage.data} isLoading={trafficUsage.isLoading} />
      </div>

      <StorageTable data={storageUsage.data} isLoading={storageUsage.isLoading} />
    </div>
  );
}
