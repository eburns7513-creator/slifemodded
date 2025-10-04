import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@shared/schema";

let dbInstance: ReturnType<typeof drizzle> | null = null;

export function getDb() {
  if (!dbInstance) {
    let connectionString: string;
    
    // Option 1: Use DATABASE_URL if provided
    if (process.env.DATABASE_URL) {
      connectionString = process.env.DATABASE_URL;
    }
    // Option 2: Construct from individual parameters
    else if (process.env.PGHOST && process.env.PGUSER && process.env.PGPASSWORD && process.env.PGDATABASE) {
      const host = process.env.PGHOST;
      const user = process.env.PGUSER;
      const password = encodeURIComponent(process.env.PGPASSWORD); // URL encode password
      const database = process.env.PGDATABASE;
      const port = process.env.PGPORT || '5432';
      
      connectionString = `postgresql://${user}:${password}@${host}:${port}/${database}`;
    }
    else {
      throw new Error(
        "Database connection not configured. Please provide either DATABASE_URL or PGHOST, PGUSER, PGPASSWORD, PGDATABASE",
      );
    }
    
    const client = postgres(connectionString);
    dbInstance = drizzle(client, { schema });
  }
  
  return dbInstance;
}
