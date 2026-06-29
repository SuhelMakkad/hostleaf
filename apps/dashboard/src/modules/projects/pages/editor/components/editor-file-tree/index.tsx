'use client';

import { useMemo, useState } from 'react';
import { buildTree, flattenTree, type FileEntry } from '../../../detail/components/file-list/tree';
import { EditorFileRow } from './file-row';
import { EditorFolderRow } from './folder-row';

export function EditorFileTree({
  entries,
  activePath,
  onSelect,
  onCreateInFolder,
  onRename,
  onDelete,
}: {
  entries: FileEntry[];
  activePath: string;
  onSelect: (path: string) => void;
  /** Create a new file nested under the given folder path. */
  onCreateInFolder: (folderPath: string) => void;
  /** Rename the file at the given path. */
  onRename: (path: string) => void;
  /** Delete the file at the given path. */
  onDelete: (path: string) => void;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const rows = useMemo(
    () => flattenTree(buildTree(entries, 'folders-first'), collapsed),
    [entries, collapsed]
  );

  const toggleFolder = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  if (entries.length === 0) {
    return (
      <p className="px-3 py-4 text-xs text-muted-foreground">
        No files yet. Create or upload one to start editing.
      </p>
    );
  }

  return (
    <ul className="py-1">
      {rows.map(({ node, depth }) => {
        // Tree depth → indentation. Folder rows carry only the chevron + name.
        const indentWidth = depth * 16 + 12;
        const indent = { paddingLeft: `${indentWidth}px` };

        if (node.kind === 'folder') {
          return (
            <EditorFolderRow
              key={`folder:${node.path}`}
              node={node}
              indent={indent}
              isCollapsed={collapsed.has(node.path)}
              onToggle={toggleFolder}
              onCreateInFolder={onCreateInFolder}
            />
          );
        }

        return (
          <EditorFileRow
            key={node.path}
            node={node}
            indent={indent}
            isActive={node.path === activePath}
            onSelect={onSelect}
            onRename={onRename}
            onDelete={onDelete}
          />
        );
      })}
    </ul>
  );
}
