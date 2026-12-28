import "dotenv/config";
import pg from "pg";

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set in environment or .env");
}

export const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err);
});

export async function closePool() {
    await pool.end();
}