import { describe, it, expect, vi, beforeEach } from "vitest";
import statsService from "../stats.service.js";
import { db } from "../../../db/db_config.js";

vi.mock("../../../db/db_config.js", () => {
	const model = () => ({ count: vi.fn(), groupBy: vi.fn() });
	const db = {
		universityStaff: model(),
		researchPaper: model(),
		academicPublication: model(),
		graduationProject: model(),
		job: model(),
		company: model(),
		companyBranch: model(),
	};
	return { db, default: db };
});

const groups = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i }));

describe("statsService.getHubStats", () => {
	beforeEach(() => vi.clearAllMocks());

	it("returns plain counts and distinct-value counts for both hubs", async () => {
		(db.universityStaff.count as any).mockResolvedValue(879);
		(db.universityStaff.groupBy as any)
			.mockResolvedValueOnce(groups(12)) // universities
			.mockResolvedValueOnce(groups(30)); // faculties
		(db.researchPaper.count as any).mockResolvedValue(5000);
		(db.academicPublication.count as any).mockResolvedValue(400);
		(db.academicPublication.groupBy as any).mockResolvedValue(groups(3));
		(db.graduationProject.count as any).mockResolvedValue(120);
		(db.job.count as any).mockResolvedValue(250);
		(db.company.count as any).mockResolvedValue(20);
		(db.companyBranch.groupBy as any).mockResolvedValue(groups(9));

		await expect(statsService.getHubStats()).resolves.toEqual({
			research: {
				researchers: 879,
				universities: 12,
				faculties: 30,
				papers: 5000,
				publications: 400,
				publishers: 3,
				projects: 120,
			},
			industry: { jobs: 250, companies: 20, countries: 9 },
		});
	});

	it("ignores rows without a faculty or country when counting distinct values", async () => {
		for (const m of Object.values(db) as any[]) {
			m.count.mockResolvedValue(0);
			m.groupBy.mockResolvedValue([]);
		}
		await statsService.getHubStats();

		expect(db.universityStaff.groupBy).toHaveBeenCalledWith({ by: ["facultyId"], where: { facultyId: { not: null } } });
		expect(db.companyBranch.groupBy).toHaveBeenCalledWith({ by: ["country"], where: { country: { not: null } } });
	});
});
