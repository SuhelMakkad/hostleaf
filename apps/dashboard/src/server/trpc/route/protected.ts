import { createTRPCRouter } from '../init';
import { adminRouter } from './admin';
import { authRouter } from './auth';
import { billingRouter } from './billing';
import { labelRouter } from './label';
import { projectRouter } from './project';

export const appRouter = createTRPCRouter({
  auth: authRouter,
  project: projectRouter,
  label: labelRouter,
  admin: adminRouter,
  billing: billingRouter,
});

export type AppRouter = typeof appRouter;
