import { api, type ApiResponse, type Paginated } from "@/src/lib/api-client";
import type { GraduationProject, ProjectFacets, ProjectQuery } from "./project.type";

export const PROJECTS_PAGE_SIZE = 12;

type ProjectFacetQuery = Omit<ProjectQuery, "page" | "limit">;

export function buildProjectFilterParams({
  search,
  university,
  universities,
  projectField,
  projectFields,
  year,
  yearRange,
  sponsorship,
}: ProjectFacetQuery) {
  return {
    search: search?.trim() || undefined,
    university: university || undefined,
    projectField: projectField || undefined,
    universities,
    projectFields,
    year: year || undefined,
    ...yearRange,
    sponsorship: sponsorship || undefined,
  };
}

export async function fetchProjects(
  { page = 1, limit = PROJECTS_PAGE_SIZE, ...filters }: ProjectQuery,
  signal?: AbortSignal,
): Promise<Paginated<GraduationProject>> {
  const { data } = await api.get<Paginated<GraduationProject>>("/projects", {
    params: { page, limit, ...buildProjectFilterParams(filters) },
    paramsSerializer: { indexes: null },
    signal,
  });
  return data;
}

export async function fetchProjectFacets(
  filters: ProjectFacetQuery,
  signal: AbortSignal,
): Promise<ProjectFacets> {
  const { data } = await api.get<ApiResponse<ProjectFacets>>("/projects/filters", {
    params: buildProjectFilterParams(filters),
    paramsSerializer: { indexes: null },
    signal,
  });
  return data.data;
}
