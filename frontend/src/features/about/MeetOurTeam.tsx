"use client";
import Link from "next/link";
import Accordion from "@/src/components/ui/accordion/Accordion";
import getButtonClasses from "@/src/components/ui/Button/button.style";
import CodeIcon from "@iconify-react/tabler/code";
import BookOutlineIcon from "@iconify-react/basil/book-outline";
import IndustryIcon from "@iconify-react/cil/industry";
import AccountGroupIcon from "@iconify-react/mdi/account-group";
import BriefcaseOutlineIcon from "@iconify-react/mdi/briefcase-outline";
import ChartBoxOutlineIcon from "@iconify-react/mdi/chart-box-outline";
import ShieldCheckOutlineIcon from "@iconify-react/mdi/shield-check-outline";
import TeamCard from "./TeamCard";
import { MeetOurTeamProps, TeamKey } from "./about.type";
import { ComponentType } from "react";

const teamIcons: Record<TeamKey, ComponentType<{ className?: string }>> = {
  PRODUCT_OPERATIONS: BriefcaseOutlineIcon,
  SOFTWARE_ENGINEERING: CodeIcon,
  DATA_ANALYTICS: ChartBoxOutlineIcon,
  QUALITY_ASSURANCE: ShieldCheckOutlineIcon,
  web: CodeIcon,
  academia: BookOutlineIcon,
  industry: IndustryIcon,
};

export default function MeetOurTeam({ teams }: MeetOurTeamProps) {
  return (
    <section>
      {/* header */}
      <div className="flex flex-col gap-5 py-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="text-center lg:text-start">
          <span className="text-base font-normal capitalize leading-5 text-accent-300">
            The people behind it
          </span>
          <h2 className="mb-4 text-4xl font-semibold capitalize leading-10 text-neutral-50 lg:text-5xl">
            Meet our <span className="text-accent-400">teams</span>
          </h2>
          <p className="text-lg text-neutral-100 lg:max-w-xl">
            Specialized teams. One shared mission — bridging academia, industry,
            and the web.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-5 text-center">
          <div className="rounded-xl border border-accent-300 bg-linear-to-b from-primary-300/30 to-accent-400/10 p-2.5">
            <p className="text-3xl font-normal text-neutral-50 sm:text-[32px]">
              {teams?.stats.totalTeams ?? "—"}
            </p>
            <p className="text-xl font-normal capitalize text-accent-300 sm:text-2xl">
              Teams
            </p>
          </div>
          <div className="rounded-xl border border-accent-300 bg-linear-to-b from-primary-300/30 to-accent-400/10 p-2.5">
            <p className="text-3xl font-normal text-neutral-50 sm:text-[32px]">
              {teams?.stats.totalMembers ?? "—"}
            </p>
            <p className="text-xl font-normal capitalize text-accent-300 sm:text-2xl">
              Members
            </p>
          </div>
          <div className="col-span-2">
            <Link
              href="/about?tab=team#join-us"
              className={`${getButtonClasses({ variant: "outlined", intent: "accent", size: "2xl" })} w-full`}
            >
              Join the Team
            </Link>
          </div>
        </div>
      </div>
      {/* groups */}
      {!teams ? (
        <p className="text-center text-neutral-200">
          We couldn&apos;t load the team list right now. Please try again
          later.
        </p>
      ) : teams.teams.length === 0 ? (
        <p className="text-center text-neutral-200">
          No team members have been added yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {teams.teams.map((team) => {
            const teamIcon =
              teamIcons[team.key as TeamKey] ?? AccountGroupIcon;
            return (
              <Accordion
                key={team.key}
                title={team.name}
                subtitle={`${team.membersCount} members`}
                icon={teamIcon}
                defaultOpen={false}
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {team.members.map((member) => (
                    <TeamCard key={member.id} {...member} />
                  ))}
                </div>
              </Accordion>
            );
          })}
        </div>
      )}
    </section>
  );
}
