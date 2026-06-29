import 'server-only';
import path from 'node:path';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { MAX_FILE_SIZE_HARD_CAP } from '@/lib/plan-limits';
import { env } from '@/utils/env';

// Hosted sites live in an S3-compatible object store — Cloudflare R2 in
// production, MinIO locally. The same code path targets both; only the
// endpoint/credentials differ (see STORAGE_* env). Lazily constructed so the
// client isn't built at import time (keeps test/build environments clean).
let client: S3Client | null = null;

const s3 = () =>
  (client ??= new S3Client({
    endpoint: env.STORAGE_ENDPOINT,
    region: env.STORAGE_REGION,
    // Path-style is required for MinIO and accepted by R2.
    forcePathStyle: env.STORAGE_FORCE_PATH_STYLE,
    credentials: {
      accessKeyId: env.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
    },
  }));

const BUCKET = () => env.STORAGE_BUCKET;

// --- Upload constraints (PRD §6/§8) ------------------------------------------

/**
 * Absolute per-file size ceiling — the largest any plan allows (Pro's value),
 * so it bounds presigned/proxied uploads and the editor's save size. The actual
 * per-tier limit is enforced on top of this by the billing gate
 * (assertFileSizeAllowed), which rejects a Free/Standard user's oversized file
 * before this ceiling is reached.
 */
export const MAX_FILE_BYTES = MAX_FILE_SIZE_HARD_CAP;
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

/** The object key for a file within a project: `<id>/<path>`. */
const objectKey = (projectId: string, relPath: string) => `${projectId}/${relPath}`;

/** Whether an object exists, distinguishing a real 404 from other errors. */
async function objectExists(key: string): Promise<boolean> {
  try {
    await s3().send(new HeadObjectCommand({ Bucket: BUCKET(), Key: key }));
    return true;
  } catch (err) {
    if (isNotFound(err)) return false;
    throw err;
  }
}

/** True for the S3 "object does not exist" error across SDK/back-end variants. */
function isNotFound(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e.name === 'NotFound' || e.name === 'NoSuchKey' || e.$metadata?.httpStatusCode === 404;
}

// Default lifetime for a presigned upload URL — long enough to push a large
// asset over a slow link, short enough to bound a leaked URL's usefulness.
const PRESIGN_EXPIRES_SECONDS = 10 * 60;

export interface UploadInput {
  /** Project-relative path, e.g. "index.html" or "assets/app.js". */
  path: string;
  data: Buffer | Uint8Array;
}

export interface HostedFile {
  /** Project-relative path (the object key with the `<id>/` prefix stripped). */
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

  await Promise.all(
    prepared.map(({ relPath, data }) =>
      s3().send(
        new PutObjectCommand({
          Bucket: BUCKET(),
          Key: objectKey(projectId, relPath),
          Body: Buffer.from(data),
          ContentType: contentTypeFor(relPath),
        })
      )
    )
  );

  return { uploaded: prepared.length };
}

export interface PresignInput {
  /** Project-relative path, e.g. "index.html" or "assets/app.js". */
  path: string;
  /** Declared byte length — pinned into the presigned URL so the upload must
   * match it exactly (over-large or truncated bodies are rejected by R2). */
  size: number;
}

export interface PresignedUpload {
  /** The validated, prefix-relative path the client should report back. */
  path: string;
  /** Presigned PUT URL — the browser uploads the file bytes directly here. */
  url: string;
  /** Header the client MUST send with the PUT (it is part of the signature). */
  contentType: string;
}

/**
 * Issue presigned PUT URLs so the browser uploads files straight to the object
 * store, bypassing the dashboard for the bytes. Validates count, per-file size,
 * path safety, and extension up front — identical rules to {@link uploadFiles} —
 * then pins Content-Type and Content-Length into each signature so a client
 * can't smuggle a different type or an over-large body past the declared size.
 */
export async function presignUploads(
  projectId: string,
  files: PresignInput[]
): Promise<PresignedUpload[]> {
  if (files.length === 0) {
    throw new UploadError('No files to upload.');
  }
  if (files.length > MAX_UPLOAD_FILES) {
    throw new UploadError(
      `Too many files in one upload (${files.length}); max is ${MAX_UPLOAD_FILES}.`
    );
  }

  return Promise.all(
    files.map(async (f) => {
      const relPath = safeRelativePath(f.path);
      if (!Number.isFinite(f.size) || f.size < 0) {
        throw new UploadError(`Invalid size for "${relPath}".`);
      }
      if (f.size > MAX_FILE_BYTES) {
        throw new UploadError(
          `"${relPath}" is too large (${(f.size / 1024 / 1024).toFixed(1)} MiB); max is ${MAX_FILE_BYTES / 1024 / 1024} MiB.`
        );
      }
      const contentType = contentTypeFor(relPath);
      const url = await getSignedUrl(
        s3(),
        new PutObjectCommand({
          Bucket: BUCKET(),
          Key: objectKey(projectId, relPath),
          ContentType: contentType,
          ContentLength: f.size,
        }),
        { expiresIn: PRESIGN_EXPIRES_SECONDS }
      );
      return { path: relPath, url, contentType };
    })
  );
}

/**
 * List every object key under a prefix, following pagination tokens until the
 * store reports no more. Returns the raw S3 object summaries.
 */
async function listObjects(prefix?: string) {
  const out: { Key?: string; Size?: number; LastModified?: Date }[] = [];
  let token: string | undefined;
  do {
    const res = await s3().send(
      new ListObjectsV2Command({ Bucket: BUCKET(), Prefix: prefix, ContinuationToken: token })
    );
    if (res.Contents) out.push(...res.Contents);
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

/** List every hosted file in a project, sorted by path. */
export async function listFiles(projectId: string): Promise<HostedFile[]> {
  const prefix = `${projectId}/`;
  const objects = await listObjects(prefix);
  return objects
    .map((o) => {
      const name = o.Key ?? '';
      return {
        path: name.slice(prefix.length),
        size: typeof o.Size === 'number' ? o.Size : 0,
        // ListObjectsV2 omits Content-Type; derive it from the extension. The
        // editor and serving layer rely on extension anyway.
        contentType: contentTypeFor(name),
        updatedAt: o.LastModified ?? null,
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
  const objects = await listObjects();
  const byProject = new Map<string, ProjectStorage>();

  for (const o of objects) {
    const name = o.Key ?? '';
    const slash = name.indexOf('/');
    if (slash <= 0) continue; // skip stray root-level objects
    const projectId = name.slice(0, slash);
    const size = typeof o.Size === 'number' ? o.Size : 0;

    const entry = byProject.get(projectId) ?? { projectId, bytes: 0, files: 0 };
    entry.bytes += size;
    entry.files += 1;
    byProject.set(projectId, entry);
  }

  return [...byProject.values()].sort((a, b) => b.bytes - a.bytes);
}

/**
 * Total bytes stored across a set of projects (a user's own projects), summed
 * by listing each project's prefix. Used by the billing gate to enforce a
 * tier's total-storage quota before issuing upload URLs.
 *
 * Cost is O(number of projects) LIST calls — fine for the per-user project
 * counts the tiers cap at. If a user ever owns very many projects, replace this
 * with a maintained per-owner byte counter (updated on upload/delete).
 */
export async function usageForProjects(projectIds: string[]): Promise<number> {
  if (projectIds.length === 0) return 0;
  const totals = await Promise.all(
    projectIds.map(async (id) => {
      const objects = await listObjects(`${id}/`);
      return objects.reduce((sum, o) => sum + (typeof o.Size === 'number' ? o.Size : 0), 0);
    })
  );
  return totals.reduce((sum, n) => sum + n, 0);
}

/**
 * Read a single file's content for the editor. Validates the path, fetches
 * metadata (which also surfaces a missing object as a 404), and downloads the
 * bytes only for editable text types — binary/non-editable files return
 * `content: null` so callers can render a placeholder instead of garbage.
 */
export async function readFile(projectId: string, relPath: string): Promise<FileContent> {
  const safe = safeRelativePath(relPath);
  const key = objectKey(projectId, safe);
  const head = await s3().send(new HeadObjectCommand({ Bucket: BUCKET(), Key: key }));
  const size = typeof head.ContentLength === 'number' ? head.ContentLength : 0;
  const contentType = head.ContentType ?? contentTypeFor(safe);

  if (!isEditable(safe)) {
    return { path: safe, editable: false, content: null, size, contentType };
  }
  if (size > MAX_FILE_BYTES) {
    throw new UploadError(`"${safe}" is too large to edit.`);
  }
  const obj = await s3().send(new GetObjectCommand({ Bucket: BUCKET(), Key: key }));
  const content = (await obj.Body?.transformToString('utf-8')) ?? '';
  return { path: safe, editable: true, content, size, contentType };
}

/** Delete a single file from a project (path is validated before deletion). */
export async function deleteFile(projectId: string, relPath: string): Promise<void> {
  const safe = safeRelativePath(relPath);
  // DeleteObject is idempotent — a missing key is not an error.
  await s3().send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: objectKey(projectId, safe) }));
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

  const fromKey = objectKey(projectId, from);
  const toKey = objectKey(projectId, to);
  if (await objectExists(toKey)) {
    throw new UploadError(`A file already exists at "${to}".`);
  }

  // S3 has no atomic move: copy then delete the source. REPLACE the metadata so
  // the content-type is refreshed in case the extension changed on rename.
  await s3().send(
    new CopyObjectCommand({
      Bucket: BUCKET(),
      Key: toKey,
      CopySource: encodeS3Source(BUCKET(), fromKey),
      ContentType: contentTypeFor(to),
      MetadataDirective: 'REPLACE',
    })
  );
  await s3().send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: fromKey }));
  return { from, to };
}

/** Build a CopyObject `CopySource`, URL-encoding each path segment. */
function encodeS3Source(bucket: string, key: string): string {
  return `${bucket}/${key}`.split('/').map(encodeURIComponent).join('/');
}

/** Remove a project's entire prefix from the store. Safe to call when empty. */
export async function deleteProjectFiles(projectId: string): Promise<void> {
  const objects = await listObjects(`${projectId}/`);
  // DeleteObjects accepts at most 1000 keys per request.
  for (let i = 0; i < objects.length; i += 1000) {
    const chunk = objects.slice(i, i + 1000);
    await s3().send(
      new DeleteObjectsCommand({
        Bucket: BUCKET(),
        Delete: { Objects: chunk.map((o) => ({ Key: o.Key! })), Quiet: true },
      })
    );
  }
}
