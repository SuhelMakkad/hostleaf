import { z } from 'zod';
import { MAX_FILE_BYTES, MAX_UPLOAD_FILES } from '@/lib/storage';
import { ACCESS_REQUEST_STATUSES, VISIBILITIES } from '@/server/db/schema';
import { normalizeSubdomain, subdomainErrorMessage, validateSubdomain } from '@/utils/subdomain';

/**
 * Input schemas shared by the tRPC project router and the MCP server, so the two
 * transports validate identically and can't drift. Each piece mirrors the field
 * rules the dashboard relies on (RFC 1123 subdomains, the upload caps, …).
 */

// Normalize then apply the same RFC 1123 / reserved-word rules the client uses,
// so a tampered request can't bypass them.
export const subdomainSchema = z
  .string()
  .transform(normalizeSubdomain)
  .superRefine((value, ctx) => {
    const error = validateSubdomain(value);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: subdomainErrorMessage(error) });
  });

/** A project id (the immutable storage prefix). */
export const projectIdSchema = z.string().min(1);

/** A single project-relative file path, bounded like the storage layer expects. */
export const filePathSchema = z.string().min(1).max(1024);

/** A share-grant email — trimmed, lowercased, bounded. */
export const shareEmailSchema = z.string().trim().toLowerCase().email().max(254);

/** A project visibility level. */
export const visibilitySchema = z.enum(VISIBILITIES);

/** An access request's lifecycle status (pending/approved/rejected). */
export const accessRequestStatusSchema = z.enum(ACCESS_REQUEST_STATUSES);

/** Project name as entered on the create form. */
export const projectNameSchema = z.string().trim().min(1).max(120);

/** Optional Notion-style page icon. */
export const emojiSchema = z.string().max(16);

/** Blank/whitespace subdomain means "give me a random URL" — drop it. */
export const optionalSubdomainSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  subdomainSchema.optional()
);

/** A batch of files declared for a presigned (browser) upload. */
export const presignFilesSchema = z
  .array(
    z.object({
      path: filePathSchema,
      size: z.number().int().nonnegative().max(MAX_FILE_BYTES),
    })
  )
  .min(1)
  .max(MAX_UPLOAD_FILES);

/** A batch of just-uploaded paths to invalidate from the edge cache. */
export const purgePathsSchema = z.array(filePathSchema).min(1).max(MAX_UPLOAD_FILES);

/** File content for a text-file write, capped at the per-file byte limit. */
export const fileContentSchema = z.string().max(MAX_FILE_BYTES);
