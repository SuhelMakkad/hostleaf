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
import { LabelBadge } from '@/modules/labels/components/label-badge';
import type { LabelListItem } from '@/server/features/labels';

/** Labels ranked by how many projects use them. */
export function LabelUsageTable({
  data,
  isLoading,
}: {
  data: LabelListItem[] | undefined;
  isLoading: boolean;
}) {
  // Most-used first; the labels feature returns them alphabetically.
  const sorted = data ? [...data].sort((a, b) => b.projectCount - a.projectCount) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Label usage</CardTitle>
        <CardDescription>Projects assigned to each label.</CardDescription>
      </CardHeader>
      <div className="px-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 px-2 pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded" />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <p className="px-2 pb-4 text-sm text-muted-foreground">No labels yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Label</TableHead>
                <TableHead className="text-right">Projects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((label) => (
                <TableRow key={label.id}>
                  <TableCell>
                    <LabelBadge label={label} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{label.projectCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </Card>
  );
}
