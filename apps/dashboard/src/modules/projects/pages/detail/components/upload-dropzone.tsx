'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@workspace/ui/components/button';
import { unzipSync } from 'fflate';
import { FolderUp, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import { useTRPC } from '@/components/providers/trpc';
import { track } from '@/lib/analytics';
import { cn } from '@/utils/cn';

interface PickedFile {
  file: File;
  /** Relative path within the upload (preserves folder structure). */
  path: string;
}

/** A single file ready to PUT directly to the object store. */
interface UploadItem {
  path: string;
  /** Always a Blob (a File is a Blob; zip entries are wrapped in one). */
  body: Blob;
  size: number;
}

export function UploadDropzone({ projectId }: { projectId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const createUploadUrls = useMutation(trpc.project.createUploadUrls.mutationOptions());
  const purgeUploads = useMutation(trpc.project.purgeUploads.mutationOptions());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  /**
   * Upload picked files directly to the object store. Any `.zip` is expanded in
   * the browser, then the server issues presigned PUT URLs (validating path /
   * type / size) and the bytes go straight to the store — never through the
   * dashboard. Finally the edge cache for the new paths is purged.
   */
  const upload = async (picked: PickedFile[], method: 'drop' | 'files' | 'folder') => {
    const started = performance.now();
    const attributes = {
      upload_method: method,
      has_zip: picked.some(({ file, path }) => isZip(file.name, path)),
    };
    track('upload_started', attributes);
    setUploading(true);
    let stage: 'expand' | 'prepare' | 'transfer' = 'expand';
    try {
      const items = await expandPicked(picked);
      if (items.length === 0) throw new Error('No files found to upload.');
      stage = 'prepare';
      // Presigned PUT URLs come back in the same order as the files sent.
      const targets = await createUploadUrls.mutateAsync({
        id: projectId,
        files: items.map((it) => ({ path: it.path, size: it.size })),
      });

      stage = 'transfer';
      await Promise.all(
        targets.map(async (target, i) => {
          const res = await fetch(target.url, {
            method: 'PUT',
            headers: { 'content-type': target.contentType },
            body: items[i].body,
          });
          if (!res.ok) {
            throw new Error(`Failed to upload "${target.path}" (${res.status}).`);
          }
        })
      );

      track('site_published', {
        ...attributes,
        file_count: items.length,
        has_index: items.some((item) => item.path === 'index.html'),
        duration_ms: Math.round(performance.now() - started),
      });

      // Best-effort: drop the new paths from the edge cache so they serve fresh.
      await purgeUploads
        .mutateAsync({ id: projectId, paths: targets.map((t) => t.path) })
        .catch(() => {});

      await queryClient
        .invalidateQueries(trpc.project.files.queryFilter({ id: projectId }))
        .catch(() => {});
      toast.success(`Uploaded ${items.length} file${items.length === 1 ? '' : 's'}.`);
    } catch (err) {
      track('upload_failed', { ...attributes, failure_stage: stage });
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    if (
      e.dataTransfer.files.length === 0 &&
      !Array.from(e.dataTransfer.items).some((item) => item.kind === 'file')
    )
      return;
    try {
      const picked = await collectFromDataTransfer(e.dataTransfer);
      void upload(picked, 'drop');
    } catch {
      const attributes = { upload_method: 'drop', has_zip: false } as const;
      track('upload_started', attributes);
      track('upload_failed', { ...attributes, failure_stage: 'read' });
      toast.error('Could not read the dropped files.');
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list?.length) return;
    const picked = Array.from(list).map((file) => ({
      file,
      path: relativePathOf(file),
    }));
    e.target.value = ''; // allow re-picking the same files
    void upload(picked, e.target === folderInputRef.current ? 'folder' : 'files');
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

const isZip = (name: string, relPath: string) => /\.zip$/i.test(name) || /\.zip$/i.test(relPath);

/**
 * Turn picked files into a flat list of upload items, expanding any `.zip` in
 * the browser (its entries are uploaded individually under the project prefix).
 * Mirrors the previous server-side expansion so behavior is unchanged.
 */
async function expandPicked(picked: PickedFile[]): Promise<UploadItem[]> {
  const out: UploadItem[] = [];
  for (const { file, path } of picked) {
    if (isZip(file.name, path)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      out.push(...expandZip(bytes));
    } else {
      out.push({ path, body: file, size: file.size });
    }
  }
  return out;
}

/** Expand a zip archive into upload items, skipping directory entries and cruft. */
function expandZip(data: Uint8Array): UploadItem[] {
  const entries = unzipSync(data);
  const out: { path: string; bytes: Uint8Array }[] = [];
  for (const [name, bytes] of Object.entries(entries)) {
    // Directory entries have a trailing slash and empty contents.
    if (name.endsWith('/') || bytes.byteLength === 0) continue;
    // Drop common macOS/zip cruft that would otherwise be served.
    if (name.startsWith('__MACOSX/') || /(^|\/)\.DS_Store$/.test(name)) continue;
    out.push({ path: name, bytes });
  }
  if (out.length === 0) {
    throw new Error('The zip archive contained no usable files.');
  }
  // Zipping a folder nests every entry under that folder's name. Strip the
  // shared root segment so the folder's contents land at the project root.
  const root = commonRootFolder(out.map((f) => f.path));
  const prefix = root ? `${root}/` : '';
  return out.map((f) => ({
    path: prefix ? f.path.slice(prefix.length) : f.path,
    // Copy into a fresh ArrayBuffer so the Blob part is a plain ArrayBuffer
    // (fflate's view may be backed by a non-transferable buffer).
    body: new Blob([toArrayBuffer(f.bytes)]),
    size: f.bytes.byteLength,
  }));
}

/** Copy a byte view into a standalone ArrayBuffer (a valid BlobPart). */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  return ab;
}

/**
 * Return the single top-level folder shared by every path, or null if the
 * entries don't all live under one common root.
 */
function commonRootFolder(paths: string[]): string | null {
  const first = paths[0];
  const slash = first.indexOf('/');
  if (slash === -1) return null;
  const root = first.slice(0, slash);
  return paths.every((p) => p.startsWith(`${root}/`)) ? root : null;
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
