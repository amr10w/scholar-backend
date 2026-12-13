import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { db } from "../src/db/db_config.js";

// Imports the team roster from prisma/data/team_sheet.xlsx into team_members.
// Run with: npx tsx prisma/import-team-sheet.ts

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHEET_PATH = path.join(__dirname, "data", "team_sheet.xlsx");

const SHEET_COLUMNS = {
    fullName: 2,
    university: 3,
    faculty: 4,
    department: 5,
    graduationYear: 6,
    subTeam: 7,
    role: 8,
    linkedinUrl: 9,
    githubUrl: 10,
    scholarUrl: 11,
};

const SUB_TEAM_MAP: Record<string, string> = {
    "product & operations": "PRODUCT_OPERATIONS",
    "software engineering": "SOFTWARE_ENGINEERING",
    "data & analytics": "DATA_ANALYTICS",
    "quality assurance": "QUALITY_ASSURANCE",
};

const cellStr = (v: any): string => {
    if (v == null) return "";
    if (typeof v === "object" && "text" in v) return String((v as any).text ?? "").trim();
    return String(v).trim();
};

async function main() {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(SHEET_PATH);
    const ws = wb.getWorksheet("Team (cleaned)") ?? wb.worksheets[0];

    const rows: any[] = [];
    const warnings: string[] = [];
    ws.eachRow({ includeEmpty: false }, (row, i) => {
        if (i === 1 || !row.hasValues) return;
        const fullName = cellStr(row.getCell(SHEET_COLUMNS.fullName).value);
        if (!fullName) {
            warnings.push(`row ${i}: skipped (no full name)`);
            return;
        }
        const subTeamRaw = cellStr(row.getCell(SHEET_COLUMNS.subTeam).value).toLowerCase();
        const subTeam = SUB_TEAM_MAP[subTeamRaw];
        if (!subTeam) {
            warnings.push(`row ${i} "${fullName}": unknown sub-team "${subTeamRaw}" -> skipped`);
            return;
        }
        const yearRaw = cellStr(row.getCell(SHEET_COLUMNS.graduationYear).value);
        const graduationYear = /^\d{4}$/.test(yearRaw) ? Number(yearRaw) : null;
        if (yearRaw && graduationYear === null) {
            warnings.push(`row ${i} "${fullName}": invalid graduation year "${yearRaw}" -> null`);
        }
        rows.push({
            fullName,
            university: cellStr(row.getCell(SHEET_COLUMNS.university).value) || null,
            faculty: cellStr(row.getCell(SHEET_COLUMNS.faculty).value) || null,
            department: cellStr(row.getCell(SHEET_COLUMNS.department).value) || null,
            graduationYear,
            subTeam,
            role: cellStr(row.getCell(SHEET_COLUMNS.role).value) || null,
            linkedinUrl: cellStr(row.getCell(SHEET_COLUMNS.linkedinUrl).value) || null,
            githubUrl: cellStr(row.getCell(SHEET_COLUMNS.githubUrl).value) || null,
            scholarUrl: cellStr(row.getCell(SHEET_COLUMNS.scholarUrl).value) || null,
        });
    });

    const deleted = await db.teamMember.deleteMany({});
    const created = await db.teamMember.createMany({ data: rows });
    const total = await db.teamMember.count();

    console.log(`deleted ${deleted.count} existing rows`);
    console.log(`inserted ${created.count} rows from ${SHEET_PATH}`);
    console.log(`team_members total: ${total}`);
    for (const w of warnings) console.warn("warning:", w);
}

main().finally(() => process.exit(0));
