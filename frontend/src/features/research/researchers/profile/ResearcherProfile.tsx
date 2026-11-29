"use client";

import { Loader2 } from "lucide-react";
import {
  ResearchDetailShell,
  ResearchDetailState,
} from "../../ResearchDetailShell";
import ProfileHeader from "./ProfileHeader";
import { ProfileStats, ProfileStatsSkeleton } from "./ProfileStats";
import ProfileTabs, { type ProfileTabId } from "./ProfileTabs";
import PapersTab from "./PapersTab";
import CoAuthorsTab from "./CoAuthorsTab";
import AnalyticsTab from "./AnalyticsTab";
import ProfileEmptyState from "./ProfileEmptyState";
import { useResearcherProfile, type ScholarState } from "./useResearcherProfile";
import { formatNumber, staffPapersToResearchPapers } from "../researcher.utils";
import type { AcademicResearcher } from "../researcher.type";

interface ResearcherProfileProps {
  id: number;
  /** Row already loaded by the grid, so the header renders without a round trip */
  initialResearcher?: AcademicResearcher;
  onBack: () => void;
}

const CONTENT_PANEL = "rounded-2xl border border-neutral-500 bg-neutral-800/40 p-3 md:p-6";

function renderTab(
  tab: ProfileTabId,
  scholar: ScholarState,
  record: AcademicResearcher,
) {
  if (scholar.status === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-neutral-200" role="status">
        <Loader2 className="size-5 animate-spin text-accent-300" aria-hidden="true" />
        Loading publication data…
      </div>
    );
  }

  const localPapers = staffPapersToResearchPapers(record.researchPapers);

  if (scholar.status === "error") {
    if (tab === "papers" && localPapers.length > 0) {
      return <PapersTab papers={localPapers} />;
    }
    return (
      <ProfileEmptyState title="Publication data is unavailable">
        {scholar.message}
      </ProfileEmptyState>
    );
  }
  const { profile } = scholar;
  if (!profile) {
    if (tab === "papers" && localPapers.length > 0) {
      return <PapersTab papers={localPapers} />;
    }
    return (
      <ProfileEmptyState title="No Semantic Scholar profile found">
        We couldn&apos;t match this researcher to a Semantic Scholar author yet.
      </ProfileEmptyState>
    );
  }

  switch (tab) {
    case "papers":
      return <PapersTab papers={profile.papers.length > 0 ? profile.papers : localPapers} />;
    case "coauthors":
      return <CoAuthorsTab coAuthors={profile.coAuthors} />;
    case "analytics":
      return <AnalyticsTab fields={profile.fields} stats={profile.stats} />;
  }
}

const ResearcherProfile = ({ id, initialResearcher, onBack }: ResearcherProfileProps) => {
  const { researcher, scholar, retry } = useResearcherProfile(id, initialResearcher);
  const profile = scholar.status === "ready" ? scholar.profile : null;
  const record = researcher.status === "ready" ? researcher.researcher : null;
  const hasLocalCitations =
    record !== null && typeof record.citations === "number" && record.citations >= 0;

  return (
    <ResearchDetailShell onBack={onBack} backParam="researcher">
      <ResearchDetailState
        label="Researcher"
        loading={researcher.status === "loading"}
        notFound={researcher.status === "not_found"}
        error={researcher.status === "error" ? researcher.message : undefined}
        onRetry={retry}
      />

      {record && (
        <>
          <ProfileHeader researcher={record} scholar={profile}>
            {scholar.status === "loading" && <ProfileStatsSkeleton />}
            {profile ? (
              <ProfileStats stats={profile.stats} />
            ) : (
              scholar.status !== "loading" &&
              hasLocalCitations && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-6">
                  <div className="flex flex-col-reverse items-center justify-center gap-1 rounded-xl border border-neutral-500/60 bg-neutral-800/60 px-2 py-5">
                    <dt className="text-[11px] md:text-xs uppercase tracking-widest text-neutral-200">
                      Citations
                    </dt>
                    <dd className="text-3xl md:text-4xl font-bold text-accent-300">
                      {formatNumber(record.citations as number)}
                    </dd>
                  </div>
                  {typeof record.papersCount === "number" && record.papersCount > 0 && (
                    <div className="flex flex-col-reverse items-center justify-center gap-1 rounded-xl border border-neutral-500/60 bg-neutral-800/60 px-2 py-5">
                      <dt className="text-[11px] md:text-xs uppercase tracking-widest text-neutral-200">
                        Catalog Papers
                      </dt>
                      <dd className="text-3xl md:text-4xl font-bold text-primary-300">
                        {formatNumber(record.papersCount)}
                      </dd>
                    </div>
                  )}
                </dl>
              )
            )}
          </ProfileHeader>

          <ProfileTabs
            renderPanel={(tab) =>
              // Analytics brings its own two sub-panels; everything else sits in one panel
              tab === "analytics" && profile ? (
                renderTab(tab, scholar, record)
              ) : (
                <div className={CONTENT_PANEL}>{renderTab(tab, scholar, record)}</div>
              )
            }
          />
        </>
      )}
    </ResearchDetailShell>
  );
};

export default ResearcherProfile;
