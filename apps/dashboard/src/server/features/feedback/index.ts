import { TRPCError } from '@trpc/server';
import { desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '@/server/db';
import { feedbacks, type Feedback, type FeedbackType } from '@/server/db/schema';
import type { FeedbackFilter } from './schemas';

/** Store one piece of user feedback. `owner` is the submitter's session email. */
export const createFeedback = async (input: {
  owner: string;
  type: FeedbackType;
  message: string;
}): Promise<Feedback> => {
  const [row] = await db
    .insert(feedbacks)
    .values({ owner: input.owner, type: input.type, message: input.message })
    .returning();
  if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
  return row;
};

/**
 * All feedback matching `filter`, newest first. Full list (no pagination),
 * matching the other admin listings — volume is expected to stay small.
 */
export const listFeedback = (filter: FeedbackFilter): Promise<Feedback[]> =>
  db
    .select()
    .from(feedbacks)
    .where(
      filter === 'open'
        ? isNull(feedbacks.resolvedAt)
        : filter === 'resolved'
          ? isNotNull(feedbacks.resolvedAt)
          : undefined
    )
    .orderBy(desc(feedbacks.createdAt));

/** Mark feedback resolved (stamp `resolvedAt`) or reopen it (clear it). */
export const setFeedbackResolved = async (id: string, resolved: boolean): Promise<Feedback> => {
  const [row] = await db
    .update(feedbacks)
    .set({ resolvedAt: resolved ? new Date() : null })
    .where(eq(feedbacks.id, id))
    .returning();
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Feedback not found.' });
  return row;
};
