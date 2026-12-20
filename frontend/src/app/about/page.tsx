import { connection } from "next/server";
import { fetchTeams } from "@/src/features/about/about.api";
import type { MissionTab, TeamsData } from "@/src/features/about/about.type";
import AboutTabs, { resolveMissionTab } from "@/src/features/about/AboutTabs";
import AboutTitle from "@/src/features/about/AboutTitle";
import Contact from "@/src/features/about/Contact";
import JoinUs from "@/src/features/about/JoinUs";
import MeetOurTeam from "@/src/features/about/MeetOurTeam";
import Pillars from "@/src/features/about/Pillars";
import WhyNexus from "@/src/features/about/WhyNexus";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mission | NEXUS",
  description:
    "Learn about our mission, meet the researchers, developers, and industry experts behind Nexus, and get in touch.",
};

async function loadTeams(): Promise<TeamsData | null> {
  // Fetch on every request, not once at build time
  await connection();
  try {
    return await fetchTeams();
  } catch (cause) {
    console.error("Failed to load teams:", cause);
    return null;
  }
}

interface MissionPageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MissionPage({ searchParams }: MissionPageProps) {
  const params = await searchParams;
  const activeTab: MissionTab = resolveMissionTab(params?.tab);
  const teams = activeTab === "team" ? await loadTeams() : null;

  return (
    <main className="mx-auto w-full max-w-7xl px-5 pb-14 pt-26 font-main tracking-display lg:py-21.5">
      <AboutTitle />
      <AboutTabs activeTab={activeTab} />

      {activeTab === "about" ? (
        <div className="space-y-14 pt-10 md:space-y-16 md:pt-12 lg:space-y-20 lg:pt-14">
          <Pillars />
          <WhyNexus />
        </div>
      ) : null}

      {activeTab === "team" ? (
        <div className="space-y-14 pt-4 md:space-y-16 lg:space-y-20">
          <MeetOurTeam teams={teams} />
          <JoinUs />
        </div>
      ) : null}

      {activeTab === "contact" ? (
        <div className="pt-8">
          <Contact />
        </div>
      ) : null}
    </main>
  );
}
