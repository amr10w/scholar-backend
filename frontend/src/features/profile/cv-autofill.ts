import { z } from "zod";
import { parseSkillsText, profileFormSchema, splitFullName } from "./profile.schema";
import type { ProfileFormValues } from "./profile.type";

export const MAX_CV_SIZE = 5 * 1024 * 1024;

const text = z.string().nullish();
const experienceEntry = z.object({
  position: text,
  company: text,
  institution: text,
  start_date: text,
  end_date: text,
  description: text,
});

const parsedCvSchema = z.object({
  personal_information: z.object({
    full_name: text,
    location: z.object({ city: text, state: text, country: text }).nullish(),
  }).nullish(),
  education: z.array(z.object({
    institution: text,
    faculty: text,
    department: text,
    graduation_year: z.number().int().nullish(),
  })).nullish(),
  online_profiles: z.record(z.string(), z.array(z.string())).nullish(),
  skills: z.array(z.object({ name: z.string() })).nullish(),
  work_experience: z.array(experienceEntry).nullish(),
  internships: z.array(experienceEntry).nullish(),
  research_experience: z.array(experienceEntry).nullish(),
});

export interface CvSuggestion {
  field: keyof ProfileFormValues;
  value: string;
}

export function cvToProfileSuggestions(raw: unknown): CvSuggestion[] {
  const cv = parsedCvSchema.parse(raw);
  const personal = cv.personal_information;
  const location = personal?.location;
  const education = cv.education?.at(-1);
  const online = cv.online_profiles;
  const skills = parseSkillsText(cv.skills?.map(({ name }) => name).join(", ") ?? "");
  const skillsText = skills.reduce((list, skill) => {
    const next = list ? list + ", " + skill : skill;
    return next.length <= 1000 ? next : list;
  }, "");
  const experience = [
    ...(cv.work_experience ?? []),
    ...(cv.internships ?? []),
    ...(cv.research_experience ?? []),
  ].map((entry) => {
    const job = [entry.position, entry.company || entry.institution].filter(Boolean).join(" at ");
    const dates = [entry.start_date, entry.end_date].filter(Boolean).join(" – ");
    const title = [job, dates].filter(Boolean).join(" · ");
    return [title, entry.description].filter(Boolean).join("\n");
  }).filter(Boolean).join("\n\n").slice(0, 2000);

  const candidates = {
    ...splitFullName(personal?.full_name),
    country: location?.country,
    governorate: location?.city || location?.state,
    university: education?.institution,
    faculty: education?.faculty,
    department: education?.department,
    graduationYear: education?.graduation_year?.toString(),
    linkedinUrl: online?.["linkedin.com"]?.[0],
    githubUrl: online?.["github.com"]?.[0],
    scholarUrl: online?.["scholar.google.com"]?.[0],
    skillsText,
    experience,
  };

  const suggestions: CvSuggestion[] = [];
  for (const field of Object.keys(candidates) as (keyof typeof candidates)[]) {
    const parsed = profileFormSchema.shape[field].safeParse(candidates[field]?.trim());
    if (parsed.success && parsed.data) {
      suggestions.push({ field, value: parsed.data });
    }
  }
  return suggestions;
}
