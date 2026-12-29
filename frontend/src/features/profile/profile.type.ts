export type ProfileAccountType = "student" | "graduate" | "industry";

export interface ProfileExperienceEntry {
  company: string;
  title: string;
  email?: string;
  startDate?: string;
  stillWorking?: boolean;
  endDate?: string;
  domains?: string[];
}

export interface ProfileInternshipEntry {
  companyName: string;
  startDate?: string;
  endDate?: string;
  domain?: string;
  supervisorName?: string;
}

export interface ProfileCourseEntry {
  courseName: string;
  platform?: string;
  startDate?: string;
  endDate?: string;
  domain?: string;
  projectTitle?: string;
  githubUrl?: string;
  details?: string;
}

export interface ProfilePersonalProjectEntry {
  projectTitle: string;
  githubUrl?: string;
  domain?: string;
  details?: string;
}

export interface ProfileTrainingInfo {
  active?: boolean;
  track?: string;
  startDate?: string;
  endDate?: string;
}

export interface ProfileGraduationProject {
  title?: string;
  university?: string;
  graduationYear?: number | null;
  domain?: string;
  link?: string;
  supervisor1?: string;
  supervisor2?: string;
  peers?: number | null;
  sponsored?: boolean;
  companyName?: string;
  companyMentor?: string;
  details?: string;
}

export interface ProfileSupervisor {
  name?: string;
  email?: string;
}

export interface ProfilePostgradDegree {
  active?: boolean;
  status?: "in_progress" | "completed" | "";
  thesisTitle?: string;
  keywords?: string[];
  researchArea?: string;
  university?: string;
  department?: string;
  supervisors?: ProfileSupervisor[];
}

export interface ProfilePostgraduateResearch {
  masters?: ProfilePostgradDegree | null;
  phd?: ProfilePostgradDegree | null;
}

export interface UserProfile {
  userId: string;
  firstName: string;
  lastName: string;
  gender: string | null;
  country: string | null;
  governorate: string | null;
  university: string | null;
  faculty: string | null;
  department: string | null;
  graduationYear: number | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  scholarUrl: string | null;
  skills: string[];
  /** Legacy plain-text experience string (null when structured experienceEntries are used). */
  experience: string | null;
  /** Structured work experience entries from two-step registration. */
  experienceEntries?: ProfileExperienceEntry[];
  accountType?: ProfileAccountType | null;
  universityEmail?: string | null;
  graduationProject?: ProfileGraduationProject | null;
  postgraduateResearch?: ProfilePostgraduateResearch | null;
  itiTraining?: ProfileTrainingInfo | null;
  ntiTraining?: ProfileTrainingInfo | null;
  internships?: ProfileInternshipEntry[];
  courses?: ProfileCourseEntry[];
  personalProjects?: ProfilePersonalProjectEntry[];
  extraData?: Record<string, unknown> | null;
  cvStoragePath?: string | null;
  cvFileName?: string | null;
  cvMimeType?: string | null;
  cvUpdatedAt?: string | null;
}

export interface UploadedCvMetadata {
  cvStoragePath: string;
  cvFileName: string;
  cvMimeType: string;
  cvUpdatedAt: string;
  previewable: boolean;
}

export interface CvSignedUrlResponse {
  url: string;
  fileName: string | null;
  mimeType: string | null;
  updatedAt: string | null;
  previewable: boolean;
  expiresIn: number;
}

export interface CreateProfileInput {
  firstName: string;
  lastName: string;
  gender?: string | null;
  country?: string | null;
  governorate?: string | null;
  university?: string | null;
  faculty?: string | null;
  department?: string | null;
  graduationYear?: number | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  scholarUrl?: string | null;
  skills?: string[];
  experience?: string | ProfileExperienceEntry[] | null;
  accountType?: ProfileAccountType | null;
  universityEmail?: string | null;
  graduationProject?: ProfileGraduationProject | null;
  postgraduateResearch?: ProfilePostgraduateResearch | null;
  itiTraining?: ProfileTrainingInfo | null;
  ntiTraining?: ProfileTrainingInfo | null;
  internships?: ProfileInternshipEntry[] | null;
  courses?: ProfileCourseEntry[] | null;
  personalProjects?: ProfilePersonalProjectEntry[] | null;
}

export type UpdateProfileInput = Partial<CreateProfileInput>;

export interface ProfileFormValues {
  firstName: string;
  lastName: string;
  gender: string;
  country: string;
  governorate: string;
  university: string;
  faculty: string;
  department: string;
  graduationYear: string;
  linkedinUrl: string;
  githubUrl: string;
  scholarUrl: string;
  skillsText: string;
  experience: string;
  accountType?: string;
  universityEmail?: string;
}

export type ProfileErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "validation"
  | "conflict"
  | "rate_limited"
  | "network"
  | "server"
  | "unknown";
