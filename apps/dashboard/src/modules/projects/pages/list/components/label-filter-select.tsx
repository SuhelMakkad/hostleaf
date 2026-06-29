'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { useTRPC } from '@/components/providers/trpc';
import { LabelBadge } from '@/modules/labels/components/label-badge';
import { ALL_LABELS, useLabelFilter } from '../hooks/use-label-filter';

export function LabelFilterSelect({ className }: { className?: string }) {
  const trpc = useTRPC();
  const { data: labels } = useQuery(trpc.label.list.queryOptions());
  const { label, setLabel } = useLabelFilter();

  const selectedLabelName = labels?.find((l) => l.id === label)?.name;

  if (!labels?.length) return null;

  return (
    <Select value={label} onValueChange={(v) => setLabel(v as string)}>
      <SelectTrigger className={className ?? 'w-40'} aria-label="Filter by label">
        <SelectValue className="capitalize">
          {(value) => (value === ALL_LABELS ? 'All labels' : (selectedLabelName ?? 'All labels'))}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_LABELS}>All labels</SelectItem>
        {labels.map((l) => (
          <SelectItem key={l.id} value={l.id}>
            <LabelBadge label={l} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
