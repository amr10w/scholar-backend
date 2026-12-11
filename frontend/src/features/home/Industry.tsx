"use client";

import Badge from "@/src/components/ui/Badge/Badge";
import Card from "@/src/components/ui/Card/Card";
import BriefcaseIcon from "@iconify-react/mdi/briefcase-outline";
import ChipIcon from "@iconify-react/mdi/chip";
import OfficeBuildingIcon from "@iconify-react/mdi/office-building-outline";
import TargetIcon from "@iconify-react/mdi/target";
import ToolsIcon from "@iconify-react/mdi/tools";
import FireIcon from "@iconify-react/mdi/fire";

const cards = [
  {
    badgeString: "Career opportunities",
    title: "Your next role in engineering",
    description:
      "Explore jobs and internships across chip design, verification, embedded systems, and research.",
    icon: <BriefcaseIcon />,
    intent: "primary" as const,
    cardAction: "Explore jobs",
    href: "/jobs",
  },
  {
    badgeString: "Top employers",
    title: "Meet the companies behind the chips",
    description:
      "Browse employers across the semiconductor ecosystem, from regional teams to global leaders.",
    icon: <OfficeBuildingIcon />,
    intent: "accent" as const,
    cardAction: "Explore companies",
    href: "/jobs?tab=companies",
  },
  {
    badgeString: "Industry landscape",
    title: "Understand the semiconductor chain",
    description:
      "Meet the companies and technologies that connect chip architecture to finished products.",
    icon: <ChipIcon />,
    intent: "primary" as const,
    cardAction: "Explore the industry",
    href: "/semiconductor-chain",
  },
  {
    badgeString: "Interview practice",
    title: "Sharpen your engineering skills",
    description:
      "Work through real interview-style questions for digital verification and analog design.",
    icon: <TargetIcon />,
    intent: "accent" as const,
    cardAction: "Start practising",
    href: "/practice",
  },
  {
    badgeString: "Engineering tools",
    title: "Master the design toolchain",
    description:
      "Explore the open-source and industry EDA tools used at every stage of chip design.",
    icon: <ToolsIcon />,
    intent: "primary" as const,
    cardAction: "Explore tools",
    href: "/tools",
  },
];

const Industry = () => {
  return (
    <section className="mx-auto flex flex-col w-full max-w-7xl px-5 sm:px-8 py-10 lg:py-16 gap-6">
      <div className="flex flex-col gap-2 max-w-2xl">
        <h2 className="font-main font-normal text-primary-200 text-h2-sm lg:text-h2 capitalize">
          Explore the industry
        </h2>
        <p className="font-main font-normal text-neutral-100 text-base sm:text-lg lg:text-xl">
          Discover companies and find the right opportunity to start your
          career.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-8 w-full">
        {cards.map((card) => (
          <Card
            key={card.href}
            badge={
              <Badge
                variant="solid"
                intent={card.intent}
                leftIcon={<FireIcon height="24" />}
              >
                {card.badgeString}
              </Badge>
            }
            icon={card.icon}
            align="start"
            intent={card.intent}
            variant="outlined"
            title={card.title}
            description={card.description}
            clickable
            callToAction={card.cardAction}
            href={card.href}
            className="w-full h-full items-start border!"
          />
        ))}
      </div>
    </section>
  );
};

export default Industry;
