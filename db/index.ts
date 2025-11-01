import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@shared/schema";

let dbInstance: ReturnType<typeof drizzle> | null = null;

export function getDb() {
  if (!dbInstance) {
    if (!process.env.DATABASE_URL) {
      throw new Error(
        "DATABASE_URL must be set. Did you forget to provision a database?",
      );
    }
    
    const client = postgres(process.env.DATABASE_URL, {
      ssl: { rejectUnauthorized: false }
    });
    dbInstance = drizzle(client, { schema });
  }
  
  return dbInstance;
}
