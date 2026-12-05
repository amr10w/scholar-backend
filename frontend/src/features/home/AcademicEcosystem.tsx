"use client";

import Card from "@/src/components/ui/Card/Card";
import LightingGlow from "@/src/components/ui/LightingGlow/LightingGlow";
import GlobeIcon from "@iconify-react/lucide/globe";

const ecosystemCards = [
  {
    title: "Meet the researchers",
    description:
      "Discover academic experts, research interests, and university connections.",
    cardAction: "View researchers",
    href: "/research?tab=researchers",
  },
  {
    title: "Find where to publish",
    description:
      "Compare journals by research area, access model, metrics, and publication fees.",
    cardAction: "Compare publications",
    href: "/research?tab=publications",
  },
  {
    title: "Explore academic papers",
    description:
      "Browse studies in semiconductor design, embedded systems, and applied research.",
    cardAction: "Explore papers",
    href: "/research?tab=papers",
  },
  {
    title: "Discover graduation projects",
    description:
      "See student ideas, academic supervisors, and industry-supported projects.",
    cardAction: "Browse projects",
    href: "/research?tab=projects",
  },
];

const AcademicEcosystem = () => {
  return (
    <section className="flex flex-col gap-8 px-5 sm:px-8 py-12 lg:py-20 mx-auto w-full max-w-7xl">
      {/* Globe icon for mobile/tablet */}
      <div className="flex justify-center lg:hidden">
        <GlobeIcon height="4.5em" className="globe-animation text-accent-400" />
      </div>

      {/* Heading & subtext */}
      <div className="flex flex-col items-center text-center mx-auto w-full max-w-2xl gap-3">
        <h2 className="font-main font-bold capitalize text-h2-sm lg:text-h1-sm tracking-display">
          Explore the Academic Ecosystem
        </h2>
        <p className="font-main text-base sm:text-lg tracking-eyebrow text-accent-400">
          Access researchers, papers, and graduation projects — all in one
          place.
        </p>
      </div>

      {/* Cards container */}
      <div className="relative w-full lg:mt-6">
        {/* Mobile/Tablet glows */}
        <div
          className="pointer-events-none absolute top-[-5%] right-[45%] w-64 h-48 lg:hidden"
          aria-hidden="true"
        >
          <LightingGlow variant="primary" className="blur-[150px]" />
        </div>
        <div
          className="pointer-events-none absolute bottom-[5%] left-[50%] w-64 h-48 lg:hidden"
          aria-hidden="true"
        >
          <LightingGlow variant="accent" className="blur-[150px]" />
        </div>

        {/* Center globe and glow for desktop */}
        <div
          className="pointer-events-none hidden lg:flex items-center justify-center absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-52 z-0"
          aria-hidden="true"
        >
          <LightingGlow variant="accent" className="blur-[150px]" />
          <GlobeIcon height="7.5em" className="globe-animation relative z-10" />
        </div>

        {/* 2x2 Card Grid */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-x-36 lg:gap-y-12 w-full">
          {ecosystemCards.map((card) => (
            <Card
              key={card.href}
              title={card.title}
              description={card.description}
              callToAction={card.cardAction}
              href={card.href}
              intent="primary"
              btnIntent="accent"
              className="flex-col w-full h-full items-start p-5!"
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default AcademicEcosystem;
