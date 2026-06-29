import { drizzle } from 'drizzle-orm/node-postgres';
import { env } from '@/utils/env';
import * as schema from './schema';

// Standard node-postgres driver for both dev and prod — the production
// metadata store is the existing infra Postgres (not a serverless provider).
export const db = drizzle(env.DATABASE_URL, { schema });

export { schema };
