import { z } from 'zod';
import { FEEDBACK_TYPES } from '@/server/db/schema';

export const feedbackTypeSchema = z.enum(FEEDBACK_TYPES);

// Mirrors the DB check constraint (1–4000 chars after trimming) so a tampered
// request fails validation instead of surfacing a raw constraint violation.
export const feedbackMessageSchema = z
  .string()
  .trim()
  .min(1, 'Message is required.')
  .max(4000, 'Message must be at most 4000 characters.');

export const createFeedbackInput = z.object({
  type: feedbackTypeSchema,
  message: feedbackMessageSchema,
});

/** Admin list filter: open (unresolved), resolved, or everything. */
export const feedbackFilterSchema = z.enum(['open', 'resolved', 'all']);
export type FeedbackFilter = z.infer<typeof feedbackFilterSchema>;
