import { createTRPCRouter } from '../init';
import { adminRouter } from './admin';
import { authRouter } from './auth';
import { billingRouter } from './billing';
import { feedbackRouter } from './feedback';
import { labelRouter } from './label';
import { projectRouter } from './project';

export const appRouter = createTRPCRouter({
  auth: authRouter,
  project: projectRouter,
  label: labelRouter,
  feedback: feedbackRouter,
  admin: adminRouter,
  billing: billingRouter,
});

export type AppRouter = typeof appRouter;
