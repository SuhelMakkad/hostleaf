'use client';

import { FilePlus, Folder, FolderOpen } from 'lucide-react';
import type { FolderNode } from '../../../detail/components/file-list/tree';

export function EditorFolderRow({
  node,
  indent,
  isCollapsed,
  onToggle,
  onCreateInFolder,
}: {
  node: FolderNode;
  indent: React.CSSProperties;
  isCollapsed: boolean;
  onToggle: (path: string) => void;
  onCreateInFolder: (folderPath: string) => void;
}) {
  const FolderIcon = isCollapsed ? Folder : FolderOpen;

  return (
    <li className="group flex items-center pr-1 hover:bg-muted">
      <button
        type="button"
        onClick={() => onToggle(node.path)}
        aria-expanded={!isCollapsed}
        className="flex flex-1 items-center gap-1.5 py-1.5 pr-2 font-mono text-xs font-medium"
        style={indent}
      >
        <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" />
        {node.name}
      </button>
      <button
        type="button"
        onClick={() => onCreateInFolder(node.path)}
        aria-label={`New file in ${node.name}`}
        title={`New file in ${node.name}`}
        className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground"
      >
        <FilePlus className="size-3.5" />
      </button>
    </li>
  );
}
