import { FolderGit2, Radio, Tags, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@workspace/ui/components/card';
import { Skeleton } from '@workspace/ui/components/skeleton';
import type { AdminOverview } from '@/server/features/admin';

type Stat = { key: keyof AdminOverview; label: string; icon: LucideIcon };

const STATS: Stat[] = [
  { key: 'totalProjects', label: 'Projects', icon: FolderGit2 },
  { key: 'totalUsers', label: 'Users', icon: Users },
  { key: 'activeSessions', label: 'Active sessions', icon: Radio },
  { key: 'totalLabels', label: 'Labels', icon: Tags },
];

/** Four headline KPI cards. */
export function StatCards({
  data,
  isLoading,
}: {
  data: AdminOverview | undefined;
  isLoading: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {STATS.map(({ key, label, icon: Icon }) => (
        <Card key={key}>
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <Icon className="size-4" />
              {label}
            </CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {isLoading || !data ? <Skeleton className="h-9 w-16" /> : data[key].toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
