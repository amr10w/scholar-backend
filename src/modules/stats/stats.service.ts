import { db } from "../../db/db_config.js";

// Headline counts for the Research and Industry hub pages. Every number is a plain count of
// what the matching list endpoint shows with no filters applied.

export interface HubStats {
	research: {
		researchers: number;
		universities: number;
		faculties: number;
		papers: number;
		authors: number;
		publications: number;
		publishers: number;
		projects: number;
		projectUniversities: number;
	};
	industry: {
		jobs: number;
		companies: number;
		branches: number;
		countries: number;
		cities: number;
	};
}

const statsService = {
	async getHubStats(): Promise<HubStats> {
		const [
			researchers,
			universities,
			faculties,
			papers,
			authors,
			publications,
			publishers,
			projects,
			projectUniversities,
			jobs,
			companies,
			branches,
			countries,
			cities,
		] = await Promise.all([
			db.universityStaff.count(),
			// Distinct values: one group per university / faculty / publisher / country.
			db.universityStaff.groupBy({ by: ["universityId"] }),
			db.universityStaff.groupBy({ by: ["facultyId"], where: { facultyId: { not: null } } }),
			db.researchPaper.count(),
			db.researchPaper.groupBy({ by: ["staffId"] }),
			db.academicPublication.count(),
			db.academicPublication.groupBy({ by: ["publisher"] }),
			db.graduationProject.count(),
			db.graduationProject.groupBy({ by: ["university"], where: { university: { not: null } } }),
			db.job.count(),
			db.company.count(),
			db.companyBranch.count(),
			db.companyBranch.groupBy({ by: ["country"], where: { country: { not: null } } }),
			db.companyBranch.groupBy({ by: ["city"], where: { city: { not: null } } }),
		]);

		return {
			research: {
				researchers,
				universities: universities.length,
				faculties: faculties.length,
				papers,
				authors: authors.length,
				publications,
				publishers: publishers.length,
				projects,
				projectUniversities: projectUniversities.length,
			},
			industry: {
				jobs,
				companies,
				branches,
				countries: countries.length,
				cities: cities.length,
			},
		};
	},
};

export default statsService;
