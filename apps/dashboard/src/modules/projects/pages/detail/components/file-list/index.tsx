'use client';

import { useQuery } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@workspace/ui/components/empty';
import { Skeleton } from '@workspace/ui/components/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@workspace/ui/components/table';
import { ChevronRight, ExternalLink, FileText, Folder, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { formatBytes, formatRelativeTime } from '@/utils/format';
import { siteUrl } from '@/utils/site-url';
import { DeleteFileDialog } from './delete-file-dialog';
import { buildTree, flattenTree } from './tree';

export function FileList({ projectId, subdomain }: { projectId: string; subdomain: string }) {
  const trpc = useTRPC();
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const { data: files, isLoading } = useQuery(trpc.project.files.queryOptions({ id: projectId }));

  const rows = useMemo(() => flattenTree(buildTree(files ?? []), collapsed), [files, collapsed]);

  const toggleFolder = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const base = siteUrl(subdomain);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (!files || files.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FileText />
          </EmptyMedia>
          <EmptyTitle>No files yet</EmptyTitle>
          <EmptyDescription>
            Upload an <code className="text-xs">index.html</code> (plus any assets) to bring this
            site online.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>File</TableHead>
            <TableHead className="w-24 text-right">Size</TableHead>
            <TableHead className="w-36">Updated</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ node, depth }) => {
            // Tree depth → indentation. Folder rows carry only the chevron + name.
            const indent = { paddingLeft: `${depth * 16 + 12}px` };

            if (node.kind === 'folder') {
              const isCollapsed = collapsed.has(node.path);
              return (
                <TableRow key={`folder:${node.path}`}>
                  <TableCell colSpan={4} className="p-0">
                    <button
                      type="button"
                      onClick={() => toggleFolder(node.path)}
                      aria-expanded={!isCollapsed}
                      className="flex w-full items-center gap-1.5 py-2 pr-3 font-mono text-xs font-medium hover:bg-muted/50"
                      style={indent}
                    >
                      <ChevronRight
                        className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${
                          isCollapsed ? '' : 'rotate-90'
                        }`}
                      />
                      <Folder className="size-3.5 shrink-0 text-muted-foreground" />
                      {node.name}
                    </button>
                  </TableCell>
                </TableRow>
              );
            }

            const file = node.file;
            return (
              <TableRow key={file.path}>
                <TableCell className="font-mono text-xs">
                  <a
                    href={`${base}/${file.path}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:underline"
                    style={indent}
                  >
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                    {node.name}
                    <ExternalLink className="size-3 text-muted-foreground" />
                  </a>
                </TableCell>
                <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                  {formatBytes(file.size)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {file.updatedAt ? formatRelativeTime(file.updatedAt) : '—'}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${file.path}`}
                    onClick={() => setFileToDelete(file.path)}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <DeleteFileDialog
        projectId={projectId}
        path={fileToDelete}
        onOpenChange={(open) => {
          if (!open) setFileToDelete(null);
        }}
      />
    </div>
  );
}
