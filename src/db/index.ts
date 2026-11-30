import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const g = globalThis as unknown as { __copilotoDb?: NodePgDatabase<typeof schema> };

export const db: NodePgDatabase<typeof schema> =
  g.__copilotoDb ??
  (g.__copilotoDb = drizzle(new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }), { schema }));
