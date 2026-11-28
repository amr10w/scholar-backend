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
  online_profiles: z.object({ linkedin: text, github: text, google_scholar: text }).nullish(),
  skills: z.array(z.object({ name: z.string() })).nullish(),
  work_experience: z.array(experienceEntry).nullish(),
  internships: z.array(experienceEntry).nullish(),
  research_experience: z.array(experienceEntry).nullish(),
});

const fieldLabels = {
  firstName: "First name",
  lastName: "Last name",
  country: "Country",
  governorate: "Governorate / city",
  university: "University",
  faculty: "Faculty",
  department: "Department",
  graduationYear: "Graduation year",
  linkedinUrl: "LinkedIn URL",
  githubUrl: "GitHub URL",
  scholarUrl: "Google Scholar URL",
  skillsText: "Skills",
  experience: "Experience",
} satisfies Partial<Record<keyof ProfileFormValues, string>>;

export interface CvSuggestion {
  field: keyof typeof fieldLabels;
  label: string;
  value: string;
}

export function cvToProfileSuggestions(raw: unknown): CvSuggestion[] {
  const cv = parsedCvSchema.parse(raw);
  const personal = cv.personal_information;
  const location = personal?.location;
  const education = cv.education?.find((entry) => entry.institution?.trim()) ?? cv.education?.[0];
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
    linkedinUrl: online?.linkedin,
    githubUrl: online?.github,
    scholarUrl: online?.google_scholar,
    skillsText,
    experience,
  };

  const suggestions: CvSuggestion[] = [];
  for (const field of Object.keys(fieldLabels) as CvSuggestion["field"][]) {
    const parsed = profileFormSchema.shape[field].safeParse(candidates[field]?.trim());
    if (parsed.success && parsed.data) {
      suggestions.push({ field, label: fieldLabels[field], value: parsed.data });
    }
  }
  return suggestions;
}
