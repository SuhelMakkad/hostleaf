'use client';

import { useQueryClient } from '@tanstack/react-query';
import { FolderUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

interface PickedFile {
  file: File;
  /** Relative path within the upload (preserves folder structure). */
  path: string;
}

export function UploadDropzone({ projectId }: { projectId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const upload = async (files: PickedFile[]) => {
    if (files.length === 0) {
      toast.error('No files found to upload.');
      return;
    }
    setUploading(true);
    const form = new FormData();
    for (const { file, path } of files) {
      form.append('file', file);
      form.append('path', path);
    }
    try {
      const res = await fetch(`/api/projects/${projectId}/upload`, {
        method: 'POST',
        body: form,
      });
      const body = (await res.json().catch(() => ({}))) as {
        uploaded?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? 'Upload failed.');
      }
      await queryClient.invalidateQueries(trpc.project.files.queryFilter({ id: projectId }));
      toast.success(
        `Uploaded ${body.uploaded ?? files.length} file${
          (body.uploaded ?? files.length) === 1 ? '' : 's'
        }.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    const picked = await collectFromDataTransfer(e.dataTransfer);
    void upload(picked);
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list) return;
    const picked = Array.from(list).map((file) => ({
      file,
      path: relativePathOf(file),
    }));
    e.target.value = ''; // allow re-picking the same files
    void upload(picked);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragging(false);
      }}
      onDrop={onDrop}
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center transition-colors',
        dragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/30 hover:bg-muted/50',
        uploading && 'pointer-events-none opacity-60'
      )}
    >
      <Upload className="size-6 text-muted-foreground" />
      <div>
        <p className="text-sm font-medium">
          {uploading ? 'Uploading…' : 'Drag & drop files or a folder here'}
        </p>
        <p className="text-xs text-muted-foreground">
          Or pick files below. A <code className="text-xs">.zip</code> is expanded automatically.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload />
          Choose files
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => folderInputRef.current?.click()}
        >
          <FolderUp />
          Choose folder
        </Button>
      </div>

      <input ref={fileInputRef} type="file" multiple hidden onChange={onPick} />
      <input
        ref={folderInputRef}
        type="file"
        hidden
        onChange={onPick}
        // Non-standard but widely supported; enables directory selection.
        {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
      />
    </div>
  );
}

/**
 * Relative path of a picked File, preserving folder structure when present.
 * The root folder name is dropped so hosted URLs aren't prefixed with it;
 * nested subfolders are kept.
 */
function relativePathOf(file: File): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return rel && rel.length > 0 ? stripRootFolder(rel) : file.name;
}

/** Remove the first path segment (the root folder), keeping nested subfolders. */
function stripRootFolder(path: string): string {
  const slash = path.indexOf('/');
  return slash === -1 ? path : path.slice(slash + 1);
}

/**
 * Collect files from a drop, recursing into dropped directories via the
 * (non-standard but broadly supported) webkitGetAsEntry filesystem API. Falls
 * back to a flat file list when entries aren't available.
 */
async function collectFromDataTransfer(dt: DataTransfer): Promise<PickedFile[]> {
  const items = Array.from(dt.items).filter((i) => i.kind === 'file');
  const entries = items
    .map((i) => i.webkitGetAsEntry?.() ?? null)
    .filter((e): e is FileSystemEntry => e != null);

  if (entries.length === 0) {
    return Array.from(dt.files).map((file) => ({
      file,
      path: relativePathOf(file),
    }));
  }

  const out: PickedFile[] = [];
  // Don't include the name of a dropped root folder in the path — recurse into
  // its children directly so only nested subfolders are preserved.
  await Promise.all(
    entries.map(async (entry) => {
      if (entry.isDirectory) {
        const children = await readAllEntries((entry as FileSystemDirectoryEntry).createReader());
        await Promise.all(children.map((child) => walkEntry(child, '', out)));
      } else {
        await walkEntry(entry, '', out);
      }
    })
  );
  return out;
}

async function walkEntry(entry: FileSystemEntry, prefix: string, out: PickedFile[]): Promise<void> {
  if (entry.isFile) {
    const file = await fileFromEntry(entry as FileSystemFileEntry);
    out.push({ file, path: prefix + entry.name });
    return;
  }
  if (entry.isDirectory) {
    const dir = entry as FileSystemDirectoryEntry;
    const children = await readAllEntries(dir.createReader());
    await Promise.all(children.map((child) => walkEntry(child, `${prefix}${entry.name}/`, out)));
  }
}

const fileFromEntry = (entry: FileSystemFileEntry) =>
  new Promise<File>((resolve, reject) => entry.file(resolve, reject));

/** readEntries returns results in batches; keep reading until it's empty. */
async function readAllEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  const all: FileSystemEntry[] = [];
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject)
    );
    if (batch.length === 0) break;
    all.push(...batch);
  }
  return all;
}
