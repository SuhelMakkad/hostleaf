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
import type { StorageUsage } from '@/server/features/admin';
import { formatBytes } from '@/utils/format';

/** Total storage plus the heaviest projects by bytes. */
export function StorageTable({
  data,
  isLoading,
}: {
  data: StorageUsage | undefined;
  isLoading: boolean;
}) {
  const top = data?.topProjects ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-baseline justify-between gap-2">
          <span>Storage</span>
          {!isLoading && data && (
            <span className="text-sm font-normal text-muted-foreground tabular-nums">
              {formatBytes(data.totalBytes)} · {data.totalFiles.toLocaleString()} files
            </span>
          )}
        </CardTitle>
        <CardDescription>Largest projects by storage used.</CardDescription>
      </CardHeader>
      <div className="px-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 px-2 pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded" />
            ))}
          </div>
        ) : top.length === 0 ? (
          <p className="px-2 pb-4 text-sm text-muted-foreground">No files uploaded yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead className="text-right">Files</TableHead>
                <TableHead className="text-right">Size</TableHead>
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
                  <TableCell className="text-right tabular-nums">{project.files}</TableCell>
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
