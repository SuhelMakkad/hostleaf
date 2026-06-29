'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import type { FileNode } from '../../../detail/components/file-list/tree';
import { FileIcon } from '../../utils/file-icon';

export function EditorFileRow({
  node,
  indent,
  isActive,
  onSelect,
  onRename,
  onDelete,
}: {
  node: FileNode;
  indent: React.CSSProperties;
  isActive: boolean;
  onSelect: (path: string) => void;
  onRename: (path: string) => void;
  onDelete: (path: string) => void;
}) {
  return (
    <li
      className={cn(
        'group flex items-center pr-1',
        isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/50'
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(node.path)}
        aria-current={isActive ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 pr-2 text-left font-mono text-xs"
        style={indent}
      >
        <FileIcon path={node.path} className="size-3.5 shrink-0" />
        <span className="truncate">{node.name}</span>
      </button>
      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={() => onRename(node.path)}
          aria-label={`Rename ${node.name}`}
          title="Rename"
          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          <Pencil className="size-3" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(node.path)}
          aria-label={`Delete ${node.name}`}
          title="Delete"
          className="rounded p-0.5 text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="size-3" />
        </button>
      </div>
    </li>
  );
}
