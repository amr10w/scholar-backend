import type { ReactNode } from "react";
import { Landmark, Tag } from "lucide-react";
import ResearcherAvatar from "../ResearcherAvatar";
import type { AcademicResearcher, ScholarProfile } from "../researcher.type";
import ResearcherLinkIcon from "./ResearcherLinkIcon";
import {
  fullName,
  getInitials,
  googleScholarUrl,
  hasValue,
  researcherExternalLinks,
  semanticScholarUrl,
  toTopicList,
} from "../researcher.utils";

interface ProfileHeaderProps {
  researcher: AcademicResearcher;
  scholar: ScholarProfile | null | undefined;
  /** Stats row (or its skeleton) rendered inside the header panel */
  children?: ReactNode;
}

export const PROFILE_NAME_ID = "researcher-profile-name";

const ProfileHeader = ({ researcher, scholar, children }: ProfileHeaderProps) => {
  const name = fullName(researcher);
  const institution = [researcher.institutionName, researcher.affiliation].find(hasValue);
  const roleParts = [researcher.title, researcher.department, researcher.faculty]
    .filter(hasValue)
    .map((part) => part.trim())
    .filter(
      (part, index, parts) =>
        part.toLowerCase() !== institution?.trim().toLowerCase() &&
        parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index,
    );
  const field = hasValue(researcher.mainTopic)
    ? researcher.mainTopic.trim()
    : scholar?.primaryField;
  const interests = toTopicList([researcher.researchInterests, researcher.subtopics]).filter(
    (topic) => topic.toLowerCase() !== field?.toLowerCase(),
  );
  const bio = hasValue(researcher.bio) ? researcher.bio.trim() : undefined;
  const links = [
    { label: "Google Scholar", href: googleScholarUrl(researcher) },
    { label: "Semantic Scholar", href: semanticScholarUrl(researcher, scholar) },
    ...researcherExternalLinks(researcher),
  ];

  return (
    <section
      aria-labelledby={PROFILE_NAME_ID}
      className="relative overflow-hidden rounded-2xl border border-neutral-500 bg-neutral-800/60 p-5 md:p-8 flex flex-col gap-8"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-5 md:gap-7 min-w-0">
          <ResearcherAvatar
            id={researcher.id}
            initials={getInitials(name)}
            university={researcher.institutionName}
            size="lg"
          />
          <div className="flex min-w-0 flex-col gap-2">
            <h2
              id={PROFILE_NAME_ID}
              className="text-3xl md:text-4xl font-bold text-primary-100 wrap-break-word"
            >
              {name}
            </h2>
            {roleParts.length > 0 && (
              <p className="text-sm md:text-base text-neutral-100 wrap-break-word">
                {roleParts.join(" · ")}
              </p>
            )}
            <p className="flex items-center gap-2 text-neutral-200">
              <Landmark className="size-4 shrink-0" aria-label="Institution" />
              {institution?.trim() ?? "Unknown Institution"}
            </p>
            {field && <p className="text-accent-300">{field}</p>}
            {interests.length > 0 && (
              <p className="flex items-start gap-2 text-sm text-neutral-100">
                <Tag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  <span className="text-neutral-200">Interests: </span>
                  {interests.join(" / ")}
                </span>
              </p>
            )}
            {bio && (
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-neutral-200">
                {bio}
              </p>
            )}
          </div>
        </div>

        <nav aria-label="Academic profiles" className="w-full max-w-xs lg:w-56 lg:shrink-0">
          <ul className="flex flex-col gap-2">
            {links.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex w-full items-center gap-2.5 rounded-xl border border-neutral-500 bg-neutral-800/80 px-3.5 py-2 text-sm font-medium text-neutral-100 transition-colors hover:border-accent-300 hover:text-accent-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-200"
                >
                  <ResearcherLinkIcon
                    label={link.label}
                    className="size-4 shrink-0 text-accent-300 transition-colors group-hover:text-accent-200"
                  />
                  <span>{link.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {children}
    </section>
  );
};

export default ProfileHeader;
