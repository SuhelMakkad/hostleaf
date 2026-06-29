'use client';

import { Badge } from '@workspace/ui/components/badge';
import { LabelBadge } from '@/modules/labels/components/label-badge';
import type { Label } from '@/server/db/schema';
import { cn } from '@/utils/cn';
import { useLabelFilter } from '../hooks/use-label-filter';

/**
 * The labels shown on a project. Each label is a button that sets the
 * projects-list `label` filter; the active filter is highlighted with a ring.
 * Projects with no labels show a neutral "No label" badge instead.
 */
export function ProjectLabels({ labels }: { labels: Label[] }) {
  const { label: activeLabel, setLabel } = useLabelFilter();

  if (!labels.length) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        No label
      </Badge>
    );
  }

  return labels.map((label) => {
    const isActive = activeLabel === label.id;
    return (
      <LabelBadge
        key={label.id}
        label={label}
        className={cn('cursor-pointer', isActive && 'ring-1 ring-ring')}
        render={
          <button
            type="button"
            aria-pressed={isActive}
            aria-label={`Filter by ${label.name}`}
            onClick={() => (isActive ? setLabel(null) : setLabel(label.id))}
          />
        }
      />
    );
  });
}
