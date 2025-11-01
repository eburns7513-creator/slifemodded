import postgres from "postgres";

async function setupDatabase() {
  const url = process.env.DATABASE_URL;
  
  if (!url) {
    console.error("DATABASE_URL not set");
    process.exit(1);
  }

  // Parse the DATABASE_URL and replace the database name with 'postgres' (default database)
  const defaultDbUrl = url.replace(/\/[^/]+(\?|$)/, '/postgres$1');
  
  console.log("Connecting to default postgres database...");
  const sql = postgres(defaultDbUrl, {
    ssl: { rejectUnauthorized: false },
    max: 1
  });

  try {
    // Check if storylife database exists
    const result = await sql`
      SELECT 1 FROM pg_database WHERE datname = 'storylife'
    `;

    if (result.length === 0) {
      console.log("Creating storylife database...");
      await sql.unsafe(`CREATE DATABASE storylife`);
      console.log("✓ Database 'storylife' created successfully!");
    } else {
      console.log("✓ Database 'storylife' already exists");
    }
  } catch (error) {
    console.error("Error setting up database:", error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

setupDatabase();
