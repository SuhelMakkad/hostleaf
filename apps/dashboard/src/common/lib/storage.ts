import 'server-only';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { env } from '@/utils/env';

// In-cluster: Workload Identity supplies ambient credentials (no JSON keys).
// Locally: GCS_API_ENDPOINT points at the fake-gcs-server emulator, which
// needs no credentials at all — so we skip auth when an endpoint is set.
let client: Storage | null = null;

const gcs = () =>
  (client ??= new Storage(
    env.GCS_API_ENDPOINT
      ? {
          apiEndpoint: env.GCS_API_ENDPOINT,
          projectId: env.GCS_PROJECT_ID ?? 'previews-local',
          // The emulator has no IAM; opt out of credential discovery so the
          // client doesn't try to reach the GCP metadata server.
          useAuthWithCustomEndpoint: false,
        }
      : { projectId: env.GCS_PROJECT_ID }
  ));

/** The bucket backing all hosted sites: gs://<bucket>/<id>/<path>. */
export const previewsBucket = () => gcs().bucket(env.GCS_BUCKET);

// --- Upload constraints (PRD §6/§8) ------------------------------------------

/** Per-file size cap. Static assets rarely exceed this; keeps abuse bounded. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB
/** Cap on the number of files accepted in a single upload (incl. expanded zip). */
export const MAX_UPLOAD_FILES = 500;

/**
 * Extensions a hosted static site may legitimately contain. Anything else is
 * rejected at upload time — no server runtimes, no surprises (PRD §6).
 */
const ALLOWED_EXTENSIONS = new Set([
  // markup / styles / scripts
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.cjs',
  '.map',
  // data
  '.json',
  '.xml',
  '.txt',
  '.csv',
  '.webmanifest',
  // images
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
  '.ico',
  '.bmp',
  // fonts
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  // media
  '.mp4',
  '.webm',
  '.mp3',
  '.ogg',
  '.wav',
  // misc
  '.pdf',
]);

/**
 * The subset of allowed extensions whose content is text the editor can open
 * and round-trip. Always a subset of ALLOWED_EXTENSIONS, so anything the editor
 * opens can also be saved back. Binary allowed types (images, fonts, media,
 * pdf) are intentionally excluded — they open as a non-editable placeholder.
 */
const EDITABLE_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.css',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.svg',
  '.txt',
  '.xml',
  '.csv',
  '.map',
  '.webmanifest',
]);

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
};

/** Thrown for any upload that violates the constraints above. User-safe text. */
export class UploadError extends Error {}

const ext = (p: string) => path.posix.extname(p).toLowerCase();

export const contentTypeFor = (p: string) => CONTENT_TYPES[ext(p)] ?? 'application/octet-stream';

/** Whether a file's content is text the editor can open and save back. */
export const isEditable = (p: string) => EDITABLE_EXTENSIONS.has(ext(p));

/**
 * Normalize a user-supplied relative path into a safe, prefix-relative key.
 * Strips leading slashes, `.` segments, and backslash quirks, and *rejects*
 * (rather than silently absorbing) any `..` segment or disallowed extension, so
 * a write can never escape the project prefix. Returns a clean forward-slash
 * path with no leading slash.
 */
export function safeRelativePath(input: string): string {
  // Browsers may hand us Windows separators via webkitRelativePath; normalize.
  const raw = input.replace(/\\/g, '/').trim();
  if (!raw || raw.endsWith('/')) {
    throw new UploadError(`Invalid file path: "${input}"`);
  }
  // Drop empty (leading/double-slash) and "." segments. A surviving ".." is a
  // traversal attempt — reject outright rather than collapse it.
  const segments = raw.split('/').filter((s) => s !== '' && s !== '.');
  if (segments.length === 0) {
    throw new UploadError(`Invalid file path: "${input}"`);
  }
  if (segments.includes('..')) {
    throw new UploadError(`Unsafe file path: "${input}"`);
  }
  const normalized = segments.join('/');
  if (!ALLOWED_EXTENSIONS.has(ext(normalized))) {
    throw new UploadError(`File type not allowed: "${normalized}".`);
  }
  return normalized;
}

/** The GCS object key for a file within a project: `<id>/<path>`. */
const objectKey = (projectId: string, relPath: string) => `${projectId}/${relPath}`;

export interface UploadInput {
  /** Project-relative path, e.g. "index.html" or "assets/app.js". */
  path: string;
  data: Buffer | Uint8Array;
}

export interface HostedFile {
  /** Project-relative path (the GCS key with the `<id>/` prefix stripped). */
  path: string;
  size: number;
  contentType: string;
  updatedAt: Date | null;
}

export interface FileContent {
  /** The validated, prefix-relative path. */
  path: string;
  /** Whether this file's content is text the editor can open and save back. */
  editable: boolean;
  /** UTF-8 text for editable files; null for binary/non-editable ones. */
  content: string | null;
  size: number;
  contentType: string;
}

/**
 * Write a batch of files under a project's prefix. Validates count, per-file
 * size, path safety, and extension before any write happens, so a bad batch is
 * rejected wholesale rather than half-applied.
 */
export async function uploadFiles(
  projectId: string,
  files: UploadInput[]
): Promise<{ uploaded: number }> {
  if (files.length === 0) {
    throw new UploadError('No files to upload.');
  }
  if (files.length > MAX_UPLOAD_FILES) {
    throw new UploadError(
      `Too many files in one upload (${files.length}); max is ${MAX_UPLOAD_FILES}.`
    );
  }

  // Validate everything up front so a bad file aborts the whole batch.
  const prepared = files.map((f) => {
    const relPath = safeRelativePath(f.path);
    if (f.data.byteLength > MAX_FILE_BYTES) {
      throw new UploadError(
        `"${relPath}" is too large (${(f.data.byteLength / 1024 / 1024).toFixed(1)} MiB); max is ${MAX_FILE_BYTES / 1024 / 1024} MiB.`
      );
    }
    return { relPath, data: f.data };
  });

  const bucket = previewsBucket();
  await Promise.all(
    prepared.map(({ relPath, data }) =>
      bucket.file(objectKey(projectId, relPath)).save(Buffer.from(data), {
        resumable: false,
        contentType: contentTypeFor(relPath),
      })
    )
  );

  return { uploaded: prepared.length };
}

/** List every hosted file in a project, sorted by path. */
export async function listFiles(projectId: string): Promise<HostedFile[]> {
  const prefix = `${projectId}/`;
  const [objects] = await previewsBucket().getFiles({ prefix });
  return objects
    .map((o) => {
      const size =
        typeof o.metadata.size === 'string' ? Number(o.metadata.size) : (o.metadata.size ?? 0);
      const updated = o.metadata.updated ?? o.metadata.timeCreated;
      return {
        path: o.name.slice(prefix.length),
        size: Number.isFinite(size) ? size : 0,
        contentType: o.metadata.contentType ?? contentTypeFor(o.name),
        updatedAt: updated ? new Date(updated) : null,
      } satisfies HostedFile;
    })
    .filter((f) => f.path.length > 0)
    .sort((a, b) => a.path.localeCompare(b.path));
}

export interface ProjectStorage {
  projectId: string;
  bytes: number;
  files: number;
}

/**
 * Storage consumed per project, aggregated from a single bucket-wide object
 * listing. The project id is the first path segment of each object key
 * (`<id>/<path>`). Used by the admin usage dashboard.
 *
 * NOTE: this scans every object in the bucket, so cost grows with total file
 * count — fine for the current scale, but cache or move to a maintained
 * rollup if the bucket grows large.
 */
export async function usageByProject(): Promise<ProjectStorage[]> {
  const [objects] = await previewsBucket().getFiles();
  const byProject = new Map<string, ProjectStorage>();

  for (const o of objects) {
    const slash = o.name.indexOf('/');
    if (slash <= 0) continue; // skip stray root-level objects
    const projectId = o.name.slice(0, slash);
    const rawSize =
      typeof o.metadata.size === 'string' ? Number(o.metadata.size) : (o.metadata.size ?? 0);
    const size = Number.isFinite(rawSize) ? rawSize : 0;

    const entry = byProject.get(projectId) ?? { projectId, bytes: 0, files: 0 };
    entry.bytes += size;
    entry.files += 1;
    byProject.set(projectId, entry);
  }

  return [...byProject.values()].sort((a, b) => b.bytes - a.bytes);
}

/**
 * Read a single file's content for the editor. Validates the path, fetches
 * metadata (which also surfaces a missing object as a 404), and downloads the
 * bytes only for editable text types — binary/non-editable files return
 * `content: null` so callers can render a placeholder instead of garbage.
 */
export async function readFile(projectId: string, relPath: string): Promise<FileContent> {
  const safe = safeRelativePath(relPath);
  const file = previewsBucket().file(objectKey(projectId, safe));
  const [meta] = await file.getMetadata();
  const size = typeof meta.size === 'string' ? Number(meta.size) : (meta.size ?? 0);
  const contentType = meta.contentType ?? contentTypeFor(safe);

  if (!isEditable(safe)) {
    return { path: safe, editable: false, content: null, size, contentType };
  }
  if (size > MAX_FILE_BYTES) {
    throw new UploadError(`"${safe}" is too large to edit.`);
  }
  const [buf] = await file.download();
  return { path: safe, editable: true, content: buf.toString('utf-8'), size, contentType };
}

/** Delete a single file from a project (path is validated before deletion). */
export async function deleteFile(projectId: string, relPath: string): Promise<void> {
  const safe = safeRelativePath(relPath);
  await previewsBucket().file(objectKey(projectId, safe)).delete({ ignoreNotFound: true });
}

/**
 * Move/rename a single file within a project. Both paths are validated; the
 * move is rejected if the destination already exists so a rename can't silently
 * clobber another file. Content-type is refreshed in case the extension changed.
 */
export async function moveFile(
  projectId: string,
  fromPath: string,
  toPath: string
): Promise<{ from: string; to: string }> {
  const from = safeRelativePath(fromPath);
  const to = safeRelativePath(toPath);
  if (from === to) return { from, to };

  const bucket = previewsBucket();
  const dest = bucket.file(objectKey(projectId, to));
  const [exists] = await dest.exists();
  if (exists) {
    throw new UploadError(`A file already exists at "${to}".`);
  }

  await bucket.file(objectKey(projectId, from)).move(dest);
  await dest.setMetadata({ contentType: contentTypeFor(to) });
  return { from, to };
}

/** Remove a project's entire prefix from GCS. Safe to call when empty. */
export async function deleteProjectFiles(projectId: string): Promise<void> {
  await previewsBucket().deleteFiles({ prefix: `${projectId}/`, force: true });
}
