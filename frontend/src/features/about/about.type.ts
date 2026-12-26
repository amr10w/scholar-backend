export interface ContactData {
  name: string;
  email: string;
  message: string;
}

export interface ContactsList {
  icon: React.ElementType;
  title: string;
  url: string;
}

export interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
}

export interface TimelineItem {
  id: string;
  idColor: string;
  title: string;
  description: string;
}

export type MissionTab = "about" | "team" | "contact";

// Shapes returned by GET /api/about/teams.
// Current database groups are the SubTeam enum values; the legacy keys are kept
// so older API responses still render with the right icon.
export type TeamKey =
  | "PRODUCT_OPERATIONS"
  | "SOFTWARE_ENGINEERING"
  | "DATA_ANALYTICS"
  | "QUALITY_ASSURANCE"
  | "web"
  | "industry"
  | "academia";

export interface Member {
  id: number;
  name: string;
  role: string | null;
  linkedinUrl: string | null;
  university?: string | null;
  faculty?: string | null;
  department?: string | null;
  graduationYear?: number | null;
  githubUrl?: string | null;
  scholarUrl?: string | null;
}

export interface Team {
  key: TeamKey | string;
  name: string;
  membersCount: number;
  members: Member[];
}

export interface TeamsData {
  stats: {
    totalTeams: number;
    totalMembers: number;
  };
  teams: Team[];
}

export interface MeetOurTeamProps {
  // null when the teams request failed
  teams: TeamsData | null;
}
