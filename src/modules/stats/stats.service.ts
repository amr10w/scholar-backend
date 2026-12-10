import { db } from "../../db/db_config.js";

// Headline counts for the Research and Industry hub pages. Every number is a plain count of
// what the matching list endpoint shows with no filters applied.

export interface HubStats {
	research: {
		researchers: number;
		universities: number;
		faculties: number;
		papers: number;
		publications: number;
		publishers: number;
		projects: number;
	};
	industry: {
		jobs: number;
		companies: number;
		countries: number;
	};
}

const statsService = {
	async getHubStats(): Promise<HubStats> {
		const [
			researchers,
			universities,
			faculties,
			papers,
			publications,
			publishers,
			projects,
			jobs,
			companies,
			countries,
		] = await Promise.all([
			db.universityStaff.count(),
			// Distinct values: one group per university / faculty / publisher / country.
			db.universityStaff.groupBy({ by: ["universityId"] }),
			db.universityStaff.groupBy({ by: ["facultyId"], where: { facultyId: { not: null } } }),
			db.researchPaper.count(),
			db.academicPublication.count(),
			db.academicPublication.groupBy({ by: ["publisher"] }),
			db.graduationProject.count(),
			db.job.count(),
			db.company.count(),
			db.companyBranch.groupBy({ by: ["country"], where: { country: { not: null } } }),
		]);

		return {
			research: {
				researchers,
				universities: universities.length,
				faculties: faculties.length,
				papers,
				publications,
				publishers: publishers.length,
				projects,
			},
			industry: {
				jobs,
				companies,
				countries: countries.length,
			},
		};
	},
};

export default statsService;
