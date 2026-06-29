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
import { isEditableExt } from '../utils/language';

export function NewFileDialog({
  open,
  onOpenChange,
  existingPaths,
  initialPath = '',
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingPaths: Set<string>;
  /** Prefilled path, e.g. a folder prefix like `assets/` to create a file in. */
  initialPath?: string;
  onCreate: (path: string) => void;
}) {
  const [value, setValue] = useState('');

  // Seed the field from `initialPath` whenever the dialog (re)opens, so opening
  // it from a folder lands the cursor after that folder's prefix.
  useEffect(() => {
    if (open) setValue(initialPath);
  }, [open, initialPath]);

  // Normalize to a clean prefix-relative path (the server re-validates on save).
  const path = value.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  const hasExt = isEditableExt(path);
  const exists = existingPaths.has(path);
  const canCreate = path !== '' && !path.endsWith('/') && hasExt && !exists;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    onCreate(path);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>New file</DialogTitle>
            <DialogDescription>
              Enter a path, e.g. <code className="text-xs">about.html</code> or{' '}
              <code className="text-xs">assets/app.js</code>. The file is created when you save.
            </DialogDescription>
          </DialogHeader>

          <div className="my-6 space-y-2">
            <Input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="path/to/file.html"
              className="font-mono"
              aria-invalid={value !== '' && !canCreate}
            />
            {value !== '' && !hasExt && (
              <p className="text-xs text-destructive">
                Use a text file extension (.html, .css, .js, .json, .svg, .txt, .xml, .csv).
              </p>
            )}
            {exists && (
              <p className="text-xs text-destructive">A file with this path already exists.</p>
            )}
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="ghost" type="button" />}>Cancel</DialogClose>
            <Button type="submit" disabled={!canCreate}>
              Create file
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
