import { api, type Paginated } from "@/src/lib/api-client";
import type {
  GraduationProject,
  ProjectFilters,
  ProjectQuery,
} from "./project.type";

export const PROJECTS_PAGE_SIZE = 12;

/** Active filters in the shape GET /api/projects/filters understands. */
export function buildProjectFacetParams(
  filters: Partial<ProjectFilters> = {},
): Record<string, string | string[]> {
  const params: Record<string, string | string[]> = {};
  if (filters.universities?.length) params.universities = filters.universities;
  if (filters.projectFields?.length) params.projectFields = filters.projectFields;
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.yearRange) {
    params.fromYear = String(filters.yearRange.fromYear);
    params.toYear = String(filters.yearRange.toYear);
  }
  if (filters.sponsorship) params.sponsorship = filters.sponsorship;
  return params;
}

export async function fetchProjects(
  { page = 1, limit = PROJECTS_PAGE_SIZE, search, university, universities, projectField, projectFields, year, yearRange, sponsorship }: ProjectQuery,
  signal?: AbortSignal,
): Promise<Paginated<GraduationProject>> {
  const { data } = await api.get<Paginated<GraduationProject>>("/projects", {
    params: {
      page,
      limit,
      search: search?.trim() || undefined,
      university: university || undefined,
      projectField: projectField || undefined,
      universities,
      projectFields,
      year: year || undefined,
      ...yearRange,
      sponsorship: sponsorship || undefined,
    },
    paramsSerializer: { indexes: null },
    signal,
  });
  return data;
}
