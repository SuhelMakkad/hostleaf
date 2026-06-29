'use client';

import { useEffect, useState } from 'react';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import { Input } from '@workspace/ui/components/input';

export function RenameFileDialog({
  open,
  onOpenChange,
  path,
  existingPaths,
  onRename,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The current path being renamed; empty when the dialog is closed. */
  path: string;
  existingPaths: Set<string>;
  onRename: (from: string, to: string) => void;
}) {
  const [value, setValue] = useState('');

  // Seed the field with the current path whenever the dialog (re)opens.
  useEffect(() => {
    if (open) setValue(path);
  }, [open, path]);

  // Normalize to a clean prefix-relative path. The server re-validates the path
  // and enforces the exact allowed-extension list on move, so the client only
  // does the cheap checks needed to keep the button sensible.
  const next = value.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  const hasExt = /\.[^./]+$/.test(next);
  const unchanged = next === path;
  // A collision is only a problem if it points at a *different* file.
  const exists = !unchanged && existingPaths.has(next);
  const canRename = next !== '' && !next.endsWith('/') && hasExt && !exists && !unchanged;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRename) return;
    onRename(path, next);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription>
              Enter a new path for <code className="text-xs">{path}</code>. Moving it to a different
              folder is allowed.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 space-y-2">
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="path/to/file.html"
              className="font-mono"
              aria-invalid={value !== '' && !unchanged && !canRename}
            />
            {value !== '' && !hasExt && (
              <p className="text-xs text-destructive">Include a file extension, e.g. .html.</p>
            )}
            {exists && (
              <p className="text-xs text-destructive">A file with this path already exists.</p>
            )}
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button type="submit" disabled={!canRename}>
              Rename file
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
