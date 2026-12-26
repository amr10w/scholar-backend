"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import CatalogCard, {
  catalogActionClasses,
} from "@/src/components/catalog/CatalogCard";
import Badge from "@/src/components/ui/Badge/Badge";
import ResearcherAvatar from "./ResearcherAvatar";
import { formatCompact } from "./researcher.utils";
import type { ResearcherSummary } from "./researcher.type";

interface ResearcherCardProps {
  researcher: ResearcherSummary;
  onViewProfile: (id: number) => void;
}

const MAX_TAGS = 3;

const ResearcherCard = ({ researcher, onViewProfile }: ResearcherCardProps) => {
  const {
    id,
    name,
    initials,
    position,
    university,
    bio,
    stats,
    tags,
  } = researcher;
  const [bookmarked, setBookmarked] = useState(researcher.bookmarked ?? false);

  const citations =
    typeof stats?.citations === "number" ? formatCompact(stats.citations) : undefined;
  const hIndex = typeof stats?.hIndex === "number" ? String(stats.hIndex) : undefined;
  const publications =
    typeof stats?.publications === "number" ? formatCompact(stats.publications) : undefined;

  const description = [position, bio].filter(Boolean).join(" · ") || undefined;

  return (
    <CatalogCard
      title={name}
      titleClassName="line-clamp-none min-h-0"
      eyebrow={university}
      description={description}
      icon={<ResearcherAvatar id={id} initials={initials} university={university} />}
      badge={
        <button
          type="button"
          aria-pressed={bookmarked}
          aria-label={bookmarked ? `Remove ${name} from saved` : `Save ${name}`}
          onClick={() => setBookmarked((value) => !value)}
          className="ml-auto shrink-0 rounded-lg p-1 text-neutral-200 transition-colors duration-200 hover:text-accent-200 cursor-pointer"
        >
          <Bookmark
            className="size-5"
            fill={bookmarked ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
      }
      action={
        <button
          type="button"
          className={catalogActionClasses}
          onClick={() => onViewProfile(id)}
        >
          View Profile
        </button>
      }
    >
      {(citations !== undefined || hIndex !== undefined || publications !== undefined) && (
        <ul
          aria-label="Research metrics"
          className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5"
        >
          {citations !== undefined && (
            <li className="flex items-baseline gap-1.5">
              <span className="text-2xl leading-none font-bold text-accent-200">
                {citations}
              </span>{" "}
              <span className="text-xs font-medium tracking-wide text-neutral-200 uppercase">
                Citations
              </span>
            </li>
          )}
          {hIndex !== undefined && (
            <li className="flex items-baseline gap-1.5">
              <span className="text-lg leading-none font-semibold text-primary-200">
                {hIndex}
              </span>{" "}
              <span className="text-xs font-medium tracking-wide text-neutral-200 uppercase">
                h-index
              </span>
            </li>
          )}
          {publications !== undefined && (
            <li className="flex items-baseline gap-1.5">
              <span className="text-lg leading-none font-semibold text-primary-200">
                {publications}
              </span>{" "}
              <span className="text-xs font-medium tracking-wide text-neutral-200 uppercase">
                Pubs
              </span>
            </li>
          )}
        </ul>
      )}

      {tags.length > 0 && (
        <ul aria-label="Research topics" className="flex flex-wrap gap-1.5">
          {tags.slice(0, MAX_TAGS).map((tag) => (
            <li key={tag} className="min-w-0">
              <Badge
                variant="outlined"
                intent="accent"
                size="sm"
                className="max-w-full leading-4 break-words"
              >
                {tag}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </CatalogCard>
  );
};

export default ResearcherCard;
