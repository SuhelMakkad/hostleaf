import { createFeedback } from '@/server/features/feedback';
import { createFeedbackInput } from '@/server/features/feedback/schemas';
import { createTRPCRouter, userProcedure } from '../init';

/**
 * User-facing feedback submission (the "Send feedback" popover in the header).
 * The owner email comes from the session, never from the client.
 */
export const feedbackRouter = createTRPCRouter({
  create: userProcedure
    .input(createFeedbackInput)
    .mutation(({ ctx, input }) =>
      createFeedback({ owner: ctx.user.email, type: input.type, message: input.message })
    ),
});
