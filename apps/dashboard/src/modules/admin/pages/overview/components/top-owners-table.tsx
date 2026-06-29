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
import type { OwnerUsage } from '@/server/features/admin';

/** Ranking of the most active project creators. */
export function TopOwnersTable({
  data,
  isLoading,
}: {
  data: OwnerUsage[] | undefined;
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top creators</CardTitle>
        <CardDescription>Users with the most projects.</CardDescription>
      </CardHeader>
      <div className="px-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 px-2 pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <p className="px-2 pb-4 text-sm text-muted-foreground">No projects yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead className="text-right">Projects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((owner) => (
                <TableRow key={owner.owner}>
                  <TableCell>
                    <div className="font-medium">{owner.name ?? owner.owner}</div>
                    {owner.name && (
                      <div className="text-xs text-muted-foreground">{owner.owner}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{owner.projectCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
