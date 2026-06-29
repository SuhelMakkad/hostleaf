'use client';

import { Button } from '@workspace/ui/components/button';
import { ButtonGroup } from '@workspace/ui/components/button-group';
import { LayoutGrid, List } from 'lucide-react';
import { cn } from '@/utils/cn';
import { setViewMode, useViewModeStore, type ViewMode } from '../store';

const OPTIONS: { mode: ViewMode; label: string; Icon: typeof LayoutGrid }[] = [
  { mode: 'grid', label: 'Grid view', Icon: LayoutGrid },
  { mode: 'list', label: 'List view', Icon: List },
];

export function ViewToggle({ className }: { className?: string }) {
  const viewMode = useViewModeStore();

  return (
    <ButtonGroup className={className}>
      {OPTIONS.map(({ mode, label, Icon }) => {
        const active = viewMode === mode;
        return (
          <Button
            key={mode}
            type="button"
            variant="outline"
            size="icon"
            aria-label={label}
            aria-pressed={active}
            onClick={() => setViewMode(mode)}
            className={cn(active && 'bg-muted text-foreground')}
          >
            <Icon />
          </Button>
        );
      })}
    </ButtonGroup>
  );
}
