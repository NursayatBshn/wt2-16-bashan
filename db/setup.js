import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path"
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function setupDatabase() {
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not set in environment or .env");
    
    }

    const pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        const schemaSql = await readFile(path.join(__dirname, "schema.sql"), "utf-8");
        const seedSql = await readFile(path.join(__dirname, "seed.sql"), "utf-8");

        console.log("Applying db/schema.sql...");
        await pool.query(schemaSql);

        console.log("Applying db/seed.sql...");
        await pool.query(seedSql);

        console.log("Database setup complete");
    } finally {
        await pool.end();
    }
}

setupDatabase().catch((err)=> {
    console.error("Database setup failed:", err.message);
    process.exit(1);
})