'use client';

import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { FileIcon } from '../utils/file-icon';

const basename = (p: string): string => {
  const slash = p.lastIndexOf('/');
  return slash === -1 ? p : p.slice(slash + 1);
};

export function EditorTabs({
  openPaths,
  activePath,
  dirtyPaths,
  onSelect,
  onClose,
}: {
  openPaths: string[];
  activePath: string;
  /** Paths with unsaved edits — each shows a dot on its tab, active or not. */
  dirtyPaths: Set<string>;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}) {
  if (openPaths.length === 0) return null;

  return (
    <div className="flex shrink-0 items-stretch overflow-x-auto border-b bg-muted/30">
      {openPaths.map((path) => {
        const isActive = path === activePath;
        const isFileDirty = dirtyPaths.has(path);

        return (
          <div
            key={path}
            className={cn(
              'group flex items-center gap-1.5 border-r pr-1 pl-3 text-xs',
              isActive
                ? 'bg-background text-foreground'
                : 'text-muted-foreground hover:bg-background/50'
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(path)}
              title={path}
              aria-current={isActive ? 'true' : undefined}
              className="flex items-center gap-1.5 py-2 font-mono"
            >
              <FileIcon path={path} className="size-3.5 shrink-0" />
              <span className="max-w-40 truncate">{basename(path)}</span>
              {isFileDirty && (
                <span
                  className="size-1.5 shrink-0 rounded-full bg-amber-500"
                  aria-label="Unsaved"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onClose(path)}
              aria-label={`Close ${path}`}
              className={cn(
                'rounded p-0.5 text-muted-foreground transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground',
                isActive ? 'opacity-100' : 'opacity-0'
              )}
            >
              <X className="size-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
