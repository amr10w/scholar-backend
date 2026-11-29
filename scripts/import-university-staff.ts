/**
 * Idempotently imports all university SQL dumps from src/db/data/*.sql
 * into PostgreSQL (universities, faculties, departments, universityStaff).
 *
 * Safety guarantees:
 * - Preserves existing rows (including Jane Doe / Sample University and all researchPapers).
 * - Checks whether each university already has staff rows before running its SQL file,
 *   so re-running the script will never duplicate universityStaff records.
 * - Uses DIRECT_URL when set (recommended for Neon bulk imports), falling back to DATABASE_URL.
 *
 * Usage:
 *   ./node_modules/.bin/tsx scripts/import-university-staff.ts
 */

import dotenv from "dotenv";
dotenv.config();

import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Client } = pg;

const DATA_DIR = path.resolve(process.cwd(), "src/db/data");

function extractUniversityName(sql: string, filename: string): string {
    const match = sql.match(
        /INSERT INTO "universities"[\s\S]*?VALUES\s*\(\s*'((?:[^']|'')*)'/i,
    );
    if (!match) {
        throw new Error(`Could not extract university name from ${filename}`);
    }
    return match[1].replace(/''/g, "'");
}

async function main() {
    const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
    if (!connectionString) {
        throw new Error("DIRECT_URL or DATABASE_URL environment variable is required.");
    }

    const files = fs
        .readdirSync(DATA_DIR)
        .filter((f) => f.endsWith(".sql"))
        .sort((a, b) => a.localeCompare(b));

    if (files.length === 0) {
        console.log("No .sql files found in src/db/data.");
        return;
    }

    const client = new Client({ connectionString });
    await client.connect();

    let importedFiles = 0;
    let skippedFiles = 0;

    try {
        // Sync autoincrement sequences in case seed rows were inserted with explicit IDs
        for (const table of ["universities", "faculties", "departments", "universityStaff"]) {
            await client.query(`
                SELECT setval(
                    pg_get_serial_sequence('"${table}"', 'id'),
                    COALESCE((SELECT MAX("id") FROM "${table}"), 1),
                    (SELECT COUNT(*) > 0 FROM "${table}")
                )
            `);
        }

        console.log(`Found ${files.length} SQL files in src/db/data/`);

        for (const file of files) {
            const fullPath = path.join(DATA_DIR, file);
            const sql = fs.readFileSync(fullPath, "utf8");
            const universityName = extractUniversityName(sql, file);

            const { rows } = await client.query<{ cnt: number }>(
                `SELECT COUNT(*)::int AS cnt
                 FROM "universityStaff" s
                 JOIN "universities" u ON u."id" = s."universityId"
                 WHERE u."name" = $1`,
                [universityName],
            );

            const existingCount = rows[0]?.cnt ?? 0;
            if (existingCount > 0) {
                console.log(
                    `  [SKIP] ${file.padEnd(25)} (${universityName} already has ${existingCount} staff)`,
                );
                skippedFiles++;
                continue;
            }

            const started = Date.now();
            await client.query(sql);
            const elapsedMs = Date.now() - started;

            const { rows: afterRows } = await client.query<{ cnt: number }>(
                `SELECT COUNT(*)::int AS cnt
                 FROM "universityStaff" s
                 JOIN "universities" u ON u."id" = s."universityId"
                 WHERE u."name" = $1`,
                [universityName],
            );
            const inserted = afterRows[0]?.cnt ?? 0;
            console.log(
                `  [OK]   ${file.padEnd(25)} ${universityName.padEnd(18)} -> ${String(inserted).padStart(5)} staff (${elapsedMs}ms)`,
            );
            importedFiles++;
        }

        const summary = await client.query(`
            SELECT
                (SELECT COUNT(*)::int FROM "universities") AS universities,
                (SELECT COUNT(*)::int FROM "faculties") AS faculties,
                (SELECT COUNT(*)::int FROM "departments") AS departments,
                (SELECT COUNT(*)::int FROM "universityStaff") AS staff,
                (SELECT COUNT(*)::int FROM "researchPapers") AS papers
        `);

        console.log("\nImport complete:");
        console.log(`  Imported files: ${importedFiles}, Skipped files: ${skippedFiles}`);
        console.log("  Database totals:", summary.rows[0]);
    } finally {
        await client.end();
    }
}

main().catch((err) => {
    console.error("University staff import failed:", err);
    process.exit(1);
});
