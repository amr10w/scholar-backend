import { z } from "zod";
import { isValidUniversityEmail } from "@/src/lib/university-email";
import {
  parseSkillsText,
  profileFormSchema,
  splitFullName,
} from "./profile.schema";
import type { ProfileFormValues } from "./profile.type";

export const MAX_CV_SIZE = 2 * 1024 * 1024;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTH_NAMES: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

const text = z.string().nullish();
const stringList = z.array(z.string()).nullish();

const experienceEntry = z.object({
  position: text,
  company: text,
  institution: text,
  work_email: text,
  start_date: text,
  end_date: text,
  still_working: z.boolean().nullish(),
  domains: stringList,
  supervisor_name: text,
  description: text,
});

const trainingProgramEntry = z.object({
  program: z.enum(["iti", "nti"]),
  track: text,
  start_date: text,
  end_date: text,
});

const courseEntry = z.object({
  course_name: text,
  platform: text,
  start_date: text,
  end_date: text,
  domain: text,
  project_title: text,
  github_url: text,
  details: text,
});

const personalProjectEntry = z.object({
  project_title: text,
  github_url: text,
  domain: text,
  details: text,
});

const graduationProjectSchema = z.object({
  title: text,
  university: text,
  graduation_year: z.number().int().nullish(),
  domain: text,
  link: text,
  supervisor1: text,
  supervisor2: text,
  peers: z.number().int().nullish(),
  sponsored: z.boolean().nullish(),
  company_name: text,
  company_mentor: text,
  details: text,
});

const supervisorSchema = z.object({
  name: text,
  email: text,
});

const postgraduateDegreeSchema = z.object({
  active: z.boolean().nullish(),
  status: z.enum(["in_progress", "completed"]).nullish(),
  thesis_title: text,
  keywords: stringList,
  research_area: text,
  university: text,
  department: text,
  supervisors: z.array(supervisorSchema).nullish(),
});

const ambiguitySchema = z.object({
  field: z.string(),
  reason: z.string(),
});

const parsedCvSchema = z.object({
  personal_information: z
    .object({
      full_name: text,
      university_email: text,
      gender: z.enum(["male", "female", "other"]).nullish(),
      location: z
        .object({ city: text, state: text, country: text })
        .nullish(),
    })
    .nullish(),
  education: z
    .array(
      z.object({
        institution: text,
        faculty: text,
        department: text,
        graduation_year: z.number().int().nullish(),
      }),
    )
    .nullish(),
  online_profiles: z.record(z.string(), z.array(z.string())).nullish(),
  skills: z.array(z.object({ name: z.string() })).nullish(),
  work_experience: z.array(experienceEntry).nullish(),
  internships: z.array(experienceEntry).nullish(),
  research_experience: z.array(experienceEntry).nullish(),
  training_programs: z.array(trainingProgramEntry).nullish(),
  courses: z.array(courseEntry).nullish(),
  personal_projects: z.array(personalProjectEntry).nullish(),
  graduation_project: graduationProjectSchema.nullish(),
  postgraduate_research: z
    .object({
      masters: postgraduateDegreeSchema.nullish(),
      phd: postgraduateDegreeSchema.nullish(),
    })
    .nullish(),
  ambiguities: z.array(ambiguitySchema).nullish(),
});

export interface CvSuggestion {
  field: keyof ProfileFormValues;
  value: string;
}

export interface CvReviewNote {
  field: string;
  reason: string;
}

export interface RegistrationCvAutofill {
  fields: Record<string, unknown>;
  reviewNotes: CvReviewNote[];
}

function cleanStr(val: string | null | undefined, max = 300): string {
  if (!val) return "";
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, max) : "";
}

function cleanUrl(val: string | null | undefined): string {
  const s = cleanStr(val, 500);
  if (!s) return "";
  try {
    const parsed = new URL(s);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? s : "";
  } catch {
    return "";
  }
}

function cleanEmail(val: string | null | undefined): string {
  const s = cleanStr(val, 254);
  return s && EMAIL_REGEX.test(s) ? s : "";
}

function cleanTags(
  items: string[] | null | undefined,
  maxItems = 20,
  itemMaxLen = 80,
): string[] {
  if (!items || items.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const t = raw.trim().slice(0, itemMaxLen);
    if (!t) continue;
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

const ONGOING_DATE_MARKERS = new Set([
  "present",
  "current",
  "currently",
  "ongoing",
  "now",
  "to date",
  "till now",
  "till date",
  "until now",
  "in progress",
  "active",
]);

/**
 * Normalizes unambiguous dates to YYYY-MM. Never guesses a month from a bare year
 * or ambiguous range — leaves the field blank and adds a review note instead.
 * For end dates, ongoing indicators ("Present", "Current", "Ongoing", etc.) map
 * cleanly to an empty string with no review warning.
 */
function normalizeMonthDate(
  raw: string | null | undefined,
  fieldPath: string,
  reviewNotes: CvReviewNote[],
  isEndDate = false,
): string {
  const s = cleanStr(raw, 60);
  if (!s) return "";
  if (isEndDate && ONGOING_DATE_MARKERS.has(s.toLowerCase())) {
    return "";
  }
  if (MONTH_REGEX.test(s)) return s;

  // YYYY/MM or YYYY.MM
  const ymSlash = s.match(/^(\d{4})[/.](0?[1-9]|1[0-2])$/);
  if (ymSlash) {
    return `${ymSlash[1]}-${ymSlash[2].padStart(2, "0")}`;
  }

  // MM/YYYY
  const mySlash = s.match(/^(0?[1-9]|1[0-2])[/-](\d{4})$/);
  if (mySlash) {
    return `${mySlash[2]}-${mySlash[1].padStart(2, "0")}`;
  }

  // "Jan 2025", "January 2025", "Sep, 2024"
  const monthName = s.match(/^([A-Za-z]+)\.?,?\s+(\d{4})$/);
  if (monthName) {
    const mm = MONTH_NAMES[monthName[1].toLowerCase()];
    if (mm) return `${monthName[2]}-${mm}`;
  }

  // Ambiguous or year-only date: do not guess
  reviewNotes.push({
    field: fieldPath,
    reason: `Date "${s}" is partial or ambiguous; please review and enter YYYY-MM manually.`,
  });
  return "";
}

/**
 * Backward-compatible mapper for `ProfileForm` (`/profile`).
 */
export function cvToProfileSuggestions(raw: unknown): CvSuggestion[] {
  const cv = parsedCvSchema.parse(raw);
  const personal = cv.personal_information;
  const location = personal?.location;
  const education = cv.education?.at(-1);
  const online = cv.online_profiles;
  const skills = parseSkillsText(
    cv.skills?.map(({ name }) => name).join(", ") ?? "",
  );
  const skillsText = skills.reduce((list, skill) => {
    const next = list ? list + ", " + skill : skill;
    return next.length <= 1000 ? next : list;
  }, "");
  const experience = [
    ...(cv.work_experience ?? []),
    ...(cv.internships ?? []),
    ...(cv.research_experience ?? []),
  ]
    .map((entry) => {
      const job = [entry.position, entry.company || entry.institution]
        .filter(Boolean)
        .join(" at ");
      const dates = [entry.start_date, entry.end_date]
        .filter(Boolean)
        .join(" – ");
      const title = [job, dates].filter(Boolean).join(" · ");
      return [title, entry.description].filter(Boolean).join("\n");
    })
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 2000);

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
    const parsed = profileFormSchema.shape[field].safeParse(
      candidates[field]?.trim(),
    );
    if (parsed.success && parsed.data) {
      suggestions.push({ field, value: parsed.data });
    }
  }
  return suggestions;
}

/**
 * Full structured mapper for Step 2 `RegisterFlow` (`/signup`).
 * Covers all registration fields reliably present in a CV and flags ambiguities for review.
 * Leaves `accountType` and `agreeToTerms` untouched by design.
 */
export function cvToRegistrationAutofill(raw: unknown): RegistrationCvAutofill {
  const cv = parsedCvSchema.parse(raw);
  const fields: Record<string, unknown> = {};
  const reviewNotes: CvReviewNote[] = (cv.ambiguities ?? [])
    .map((a) => ({ field: a.field.trim(), reason: a.reason.trim() }))
    .filter((a) => a.field && a.reason);

  const setIfPresent = (key: string, val: unknown) => {
    if (typeof val === "string" && val.trim()) {
      fields[key] = val.trim();
    } else if (typeof val === "number" && Number.isFinite(val)) {
      fields[key] = val;
    } else if (typeof val === "boolean") {
      fields[key] = val;
    } else if (Array.isArray(val) && val.length > 0) {
      fields[key] = val;
    }
  };

  // 1. Personal info
  const personal = cv.personal_information;
  const { firstName, lastName } = splitFullName(personal?.full_name);
  setIfPresent("firstName", cleanStr(firstName, 100));
  setIfPresent("lastName", cleanStr(lastName, 100));
  if (personal?.gender) {
    fields.gender = personal.gender;
  }
  const rawUniEmail = cleanEmail(personal?.university_email);
  if (rawUniEmail && isValidUniversityEmail(rawUniEmail)) {
    fields.universityEmail = rawUniEmail;
  }
  setIfPresent("country", cleanStr(personal?.location?.country, 120));
  setIfPresent(
    "governorate",
    cleanStr(personal?.location?.city || personal?.location?.state, 120),
  );

  // 2. Academic (most recent education entry)
  const education = cv.education?.at(-1);
  setIfPresent("university", cleanStr(education?.institution, 150));
  setIfPresent("faculty", cleanStr(education?.faculty, 150));
  setIfPresent("department", cleanStr(education?.department, 150));
  if (
    education?.graduation_year &&
    education.graduation_year >= 1970 &&
    education.graduation_year <= 2040
  ) {
    fields.graduationYear = String(education.graduation_year);
  }

  // 3. Online presence
  const online = cv.online_profiles;
  setIfPresent("linkedinUrl", cleanUrl(online?.["linkedin.com"]?.[0]));
  setIfPresent("githubUrl", cleanUrl(online?.["github.com"]?.[0]));
  setIfPresent("scholarUrl", cleanUrl(online?.["scholar.google.com"]?.[0]));

  // 4. Skills
  const skills = cleanTags(
    cv.skills?.map((s) => s.name),
    30,
    60,
  );
  setIfPresent("skills", skills);

  // 5. Structured Work Experience (repeatable group, max 10)
  const workEntries = (cv.work_experience ?? [])
    .slice(0, 10)
    .map((entry, idx) => {
      const company = cleanStr(entry.company || entry.institution, 150);
      const title = cleanStr(entry.position, 150);
      const email = cleanEmail(entry.work_email);
      const startDate = normalizeMonthDate(
        entry.start_date,
        `experience.${idx}.startDate`,
        reviewNotes,
      );
      const endDate = normalizeMonthDate(
        entry.end_date,
        `experience.${idx}.endDate`,
        reviewNotes,
        true,
      );
      const stillWorking =
        entry.still_working !== undefined && entry.still_working !== null
          ? entry.still_working
          : !endDate && Boolean(startDate);
      const domains = cleanTags(entry.domains, 20, 80);
      return {
        company,
        title,
        email,
        startDate,
        stillWorking,
        endDate: stillWorking ? "" : endDate,
        domains,
      };
    })
    .filter((row) => row.company || row.title);
  setIfPresent("experience", workEntries);

  // 6. ITI & NTI Training Programs (distinct from generic education)
  const iti = cv.training_programs?.find((t) => t.program === "iti");
  if (iti) {
    fields.itiActive = true;
    setIfPresent("itiTrack", cleanStr(iti.track, 150));
    setIfPresent(
      "itiStartDate",
      normalizeMonthDate(iti.start_date, "itiStartDate", reviewNotes),
    );
    setIfPresent(
      "itiEndDate",
      normalizeMonthDate(iti.end_date, "itiEndDate", reviewNotes, true),
    );
  }
  const nti = cv.training_programs?.find((t) => t.program === "nti");
  if (nti) {
    fields.ntiActive = true;
    setIfPresent("ntiTrack", cleanStr(nti.track, 150));
    setIfPresent(
      "ntiStartDate",
      normalizeMonthDate(nti.start_date, "ntiStartDate", reviewNotes),
    );
    setIfPresent(
      "ntiEndDate",
      normalizeMonthDate(nti.end_date, "ntiEndDate", reviewNotes, true),
    );
  }

  // 7. Structured Internships (repeatable group, max 10)
  const internshipEntries = (cv.internships ?? [])
    .slice(0, 10)
    .map((entry, idx) => ({
      companyName: cleanStr(entry.company || entry.institution, 150),
      startDate: normalizeMonthDate(
        entry.start_date,
        `internships.${idx}.startDate`,
        reviewNotes,
      ),
      endDate: normalizeMonthDate(
        entry.end_date,
        `internships.${idx}.endDate`,
        reviewNotes,
        true,
      ),
      domain: cleanStr(entry.domains?.[0] ?? entry.position, 120),
      supervisorName: cleanStr(entry.supervisor_name, 150),
    }))
    .filter((row) => row.companyName || row.domain);
  setIfPresent("internships", internshipEntries);

  // 8. Courses & Learning (repeatable group, max 10)
  const courseEntries = (cv.courses ?? [])
    .slice(0, 10)
    .map((entry, idx) => ({
      courseName: cleanStr(entry.course_name, 200),
      platform: cleanStr(entry.platform, 150),
      startDate: normalizeMonthDate(
        entry.start_date,
        `courses.${idx}.startDate`,
        reviewNotes,
      ),
      endDate: normalizeMonthDate(
        entry.end_date,
        `courses.${idx}.endDate`,
        reviewNotes,
        true,
      ),
      domain: cleanStr(entry.domain, 120),
      projectTitle: cleanStr(entry.project_title, 200),
      githubUrl: cleanUrl(entry.github_url),
      details: cleanStr(entry.details, 1000),
    }))
    .filter((row) => row.courseName || row.platform);
  setIfPresent("courses", courseEntries);

  // 9. Personal Projects (repeatable group, max 10)
  const projectEntries = (cv.personal_projects ?? [])
    .slice(0, 10)
    .map((entry) => ({
      projectTitle: cleanStr(entry.project_title, 200),
      githubUrl: cleanUrl(entry.github_url),
      domain: cleanStr(entry.domain, 120),
      details: cleanStr(entry.details, 1000),
    }))
    .filter((row) => row.projectTitle || row.details);
  setIfPresent("personalProjects", projectEntries);

  // 10. Graduation Project
  const gp = cv.graduation_project;
  if (gp && (gp.title || gp.domain || gp.supervisor1 || gp.details)) {
    setIfPresent("gpTitle", cleanStr(gp.title, 200));
    setIfPresent("gpUniversity", cleanStr(gp.university, 150));
    if (
      gp.graduation_year &&
      gp.graduation_year >= 1970 &&
      gp.graduation_year <= 2040
    ) {
      fields.gpGraduationYear = String(gp.graduation_year);
    }
    setIfPresent("gpDomain", cleanStr(gp.domain, 150));
    setIfPresent("gpLink", cleanUrl(gp.link));
    setIfPresent("gpSupervisor1", cleanStr(gp.supervisor1, 150));
    setIfPresent("gpSupervisor2", cleanStr(gp.supervisor2, 150));
    if (gp.peers && gp.peers >= 1 && gp.peers <= 50) {
      fields.gpPeers = String(gp.peers);
    }
    if (gp.sponsored === true || gp.company_name) {
      fields.gpSponsored = true;
      setIfPresent("gpCompanyName", cleanStr(gp.company_name, 150));
      setIfPresent("gpCompanyMentor", cleanStr(gp.company_mentor, 150));
    }
    setIfPresent("gpDetails", cleanStr(gp.details, 500));
  }

  // 11. Postgraduate Research (Masters & PhD)
  const ms = cv.postgraduate_research?.masters;
  if (
    ms &&
    (ms.active === true ||
      ms.thesis_title ||
      ms.university ||
      ms.department)
  ) {
    fields.mastersActive = true;
    if (ms.status) fields.mastersStatus = ms.status;
    setIfPresent("msThesisTitle", cleanStr(ms.thesis_title, 250));
    setIfPresent("msKeywords", cleanTags(ms.keywords, 20, 80));
    setIfPresent("msResearchArea", cleanStr(ms.research_area, 150));
    setIfPresent("msUniversity", cleanStr(ms.university, 150));
    setIfPresent("msDepartment", cleanStr(ms.department, 150));
    const msSups = (ms.supervisors ?? [])
      .slice(0, 5)
      .map((s) => ({
        name: cleanStr(s.name, 150),
        email: cleanEmail(s.email),
      }))
      .filter((s) => s.name || s.email);
    setIfPresent("msSupervisors", msSups);
  }

  const phd = cv.postgraduate_research?.phd;
  if (
    phd &&
    (phd.active === true ||
      phd.thesis_title ||
      phd.university ||
      phd.department)
  ) {
    fields.phdActive = true;
    if (phd.status) fields.phdStatus = phd.status;
    setIfPresent("phdThesisTitle", cleanStr(phd.thesis_title, 250));
    setIfPresent("phdKeywords", cleanTags(phd.keywords, 20, 80));
    setIfPresent("phdResearchArea", cleanStr(phd.research_area, 150));
    setIfPresent("phdUniversity", cleanStr(phd.university, 150));
    setIfPresent("phdDepartment", cleanStr(phd.department, 150));
    const phdSups = (phd.supervisors ?? [])
      .slice(0, 5)
      .map((s) => ({
        name: cleanStr(s.name, 150),
        email: cleanEmail(s.email),
      }))
      .filter((s) => s.name || s.email);
    setIfPresent("phdSupervisors", phdSups);
  }

  return { fields, reviewNotes };
}
