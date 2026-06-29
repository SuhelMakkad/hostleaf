import { z } from 'zod';
import { isLabelColor, LABEL_COLORS } from '@/constants/label';
import {
  assignLabel,
  createLabel,
  deleteLabel,
  listLabels,
  unassignLabel,
} from '@/server/features/labels';
import { labelErrorMessage, normalizeLabelName, validateLabelName } from '@/utils/label';
import { createTRPCRouter, userProcedure } from '../init';

// Shared name schema: normalize then apply the same rules the client uses so a
// tampered request can't bypass them.
const nameSchema = z
  .string()
  .transform(normalizeLabelName)
  .superRefine((value, ctx) => {
    const error = validateLabelName(value);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: labelErrorMessage(error) });
  });

const colorSchema = z
  .string()
  .refine(isLabelColor, { message: `Color must be one of: ${LABEL_COLORS.join(', ')}.` });

const assignmentInput = z.object({
  projectId: z.string().min(1),
  labelId: z.string().min(1),
});

// Authenticated throughout: labels are per-user. Each procedure threads the
// signed-in user so the feature layer scopes the list and gates ownership.
const requesterOf = (ctx: { userId: string; user: { email: string } }) => ({
  id: ctx.userId,
  email: ctx.user.email,
});

export const labelRouter = createTRPCRouter({
  list: userProcedure.query(({ ctx }) => listLabels(requesterOf(ctx))),

  create: userProcedure
    .input(z.object({ name: nameSchema, color: colorSchema }))
    .mutation(({ ctx, input }) =>
      createLabel({ name: input.name, color: input.color, owner: ctx.user.email })
    ),

  delete: userProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ ctx, input }) => deleteLabel({ id: input.id, requester: requesterOf(ctx) })),

  assign: userProcedure
    .input(assignmentInput)
    .mutation(({ ctx, input }) => assignLabel({ ...input, requester: requesterOf(ctx) })),

  unassign: userProcedure
    .input(assignmentInput)
    .mutation(({ ctx, input }) => unassignLabel({ ...input, requester: requesterOf(ctx) })),
});
