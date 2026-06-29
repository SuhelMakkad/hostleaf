import { Card, CardDescription, CardHeader, CardTitle } from '@workspace/ui/components/card';
import { Skeleton } from '@workspace/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@workspace/ui/components/table';
import type { TrafficUsage } from '@/server/features/admin';
import { formatBytes } from '@/utils/format';

/** Busiest hosted sites by request count, plus headline totals. */
export function TrafficTable({
  data,
  isLoading,
}: {
  data: TrafficUsage | undefined;
  isLoading: boolean;
}) {
  const top = data?.topProjects ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-baseline justify-between gap-2">
          <span>Traffic</span>
          {!isLoading && data && (
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              {data.totalRequests.toLocaleString()} requests · {formatBytes(data.totalBytes)}
            </span>
          )}
        </CardTitle>
        <CardDescription>Most-visited hosted sites.</CardDescription>
      </CardHeader>
      <div className="px-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 px-2 pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded" />
            ))}
          </div>
        ) : top.length === 0 ? (
          <p className="px-2 pb-4 text-sm text-muted-foreground">No traffic recorded yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead className="text-right">Requests</TableHead>
                <TableHead className="text-right">Served</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {top.map((project) => (
                <TableRow key={project.projectId}>
                  <TableCell>
                    <div className="font-medium">{project.name ?? project.projectId}</div>
                    {project.subdomain && (
                      <div className="text-xs text-muted-foreground">{project.subdomain}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {project.requests.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatBytes(project.bytes)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
