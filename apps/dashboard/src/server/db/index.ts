import { drizzle } from 'drizzle-orm/node-postgres';
import { env } from '@/utils/env';
import * as schema from './schema';

// Standard node-postgres driver. The dashboard runs as a persistent Node server
// (Railway), so a TCP pool is fine — no serverless driver needed here. In
// production DATABASE_URL is Neon's pooled connection string (include
// `?sslmode=require`); locally it's the docker-compose Postgres. SSL is driven
// entirely by the connection string, so the same code works in both. The
// site-server Worker, which can't open TCP, uses @neondatabase/serverless.
export const db = drizzle(env.DATABASE_URL, { schema });

export { schema };
