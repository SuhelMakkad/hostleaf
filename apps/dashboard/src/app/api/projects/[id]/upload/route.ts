import { eq } from 'drizzle-orm';
import { unzipSync } from 'fflate';
import { MAX_UPLOAD_FILES, UploadError, uploadFiles, type UploadInput } from '@/lib/storage';
import { db } from '@/server/db';
import { projects } from '@/server/db/schema';

export const runtime = 'nodejs';

/**
 * Upload static files into a project's storage prefix (server-proxied fallback).
 *
 * The dashboard's dropzone now uploads directly to the object store via
 * presigned URLs; this route is kept as a fallback for programmatic/multipart
 * clients. Accepts `multipart/form-data` with one or more `file` parts. Each part's
 * relative path is taken from a sibling `path` part (added in matching order by
 * the client for folder uploads / `webkitRelativePath`), falling back to the
 * part's filename. A `.zip` part is expanded in-process and its entries are
 * uploaded individually under the project prefix.
 */
export async function POST(req: Request, ctx: RouteContext<'/api/projects/[id]/upload'>) {
  const { id } = await ctx.params;

  const project = await db.query.projects.findFirst({
    where: eq(projects.id, id),
  });
  if (!project) {
    return Response.json({ error: 'Project not found.' }, { status: 404 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: 'Expected multipart/form-data.' }, { status: 400 });
  }

  const fileParts = form.getAll('file').filter((p): p is File => p instanceof File);
  // Per-file relative paths, aligned positionally with `file` parts.
  const paths = form.getAll('path').map(String);

  if (fileParts.length === 0) {
    return Response.json({ error: 'No files provided.' }, { status: 400 });
  }

  try {
    const inputs: UploadInput[] = [];
    for (let i = 0; i < fileParts.length; i++) {
      const file = fileParts[i];
      const relPath = paths[i]?.trim() || file.name;
      const data = new Uint8Array(await file.arrayBuffer());

      if (isZip(file.name, relPath)) {
        inputs.push(...expandZip(data));
      } else {
        inputs.push({ path: relPath, data });
      }

      if (inputs.length > MAX_UPLOAD_FILES) {
        throw new UploadError(`Too many files in one upload; max is ${MAX_UPLOAD_FILES}.`);
      }
    }

    const { uploaded } = await uploadFiles(id, inputs);
    return Response.json({ uploaded });
  } catch (err) {
    if (err instanceof UploadError) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    console.error('[upload] failed', err);
    return Response.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
  }
}

const isZip = (name: string, relPath: string) => /\.zip$/i.test(name) || /\.zip$/i.test(relPath);

/** Expand a zip archive into upload inputs, skipping directory entries. */
function expandZip(data: Uint8Array): UploadInput[] {
  const entries = unzipSync(data);
  const out: UploadInput[] = [];
  for (const [name, bytes] of Object.entries(entries)) {
    // Directory entries have a trailing slash and empty contents.
    if (name.endsWith('/') || bytes.byteLength === 0) continue;
    // Drop common macOS/zip cruft that would otherwise be served.
    if (name.startsWith('__MACOSX/') || /(^|\/)\.DS_Store$/.test(name)) continue;
    out.push({ path: name, data: bytes });
  }
  if (out.length === 0) {
    throw new UploadError('The zip archive contained no usable files.');
  }
  // Zipping a folder nests every entry under that folder's name. Strip the
  // shared root segment so the folder's contents land at the project root;
  // nested subfolders are preserved.
  const root = commonRootFolder(out.map((f) => f.path));
  if (root) {
    const prefix = `${root}/`;
    for (const input of out) input.path = input.path.slice(prefix.length);
  }
  return out;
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
