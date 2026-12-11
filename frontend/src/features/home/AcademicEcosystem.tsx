"use client";

import Card from "@/src/components/ui/Card/Card";
import AccountGroupIcon from "@iconify-react/mdi/account-group";
import BookOpenOutlineIcon from "@iconify-react/mdi/book-open-outline";
import FileDocumentOutlineIcon from "@iconify-react/mdi/file-document-outline";
import GraduationCapIcon from "@iconify-react/mdi/graduation-cap";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const cards = [
  {
    title: "Meet the researchers",
    description:
      "Discover academic experts, research interests, and university connections.",
    icon: <AccountGroupIcon />,
    intent: "primary" as const,
    cardAction: "View researchers",
    href: "/research?tab=researchers",
  },
  {
    title: "Find where to publish",
    description:
      "Compare journals by research area, access model, metrics, and publication fees.",
    icon: <BookOpenOutlineIcon />,
    intent: "accent" as const,
    cardAction: "Compare publications",
    href: "/research?tab=publications",
  },
  {
    title: "Explore academic papers",
    description:
      "Browse studies in semiconductor design, embedded systems, and applied research.",
    icon: <FileDocumentOutlineIcon />,
    intent: "primary" as const,
    cardAction: "Explore papers",
    href: "/research?tab=papers",
  },
  {
    title: "Discover graduation projects",
    description:
      "See student ideas, academic supervisors, and industry-supported projects.",
    icon: <GraduationCapIcon />,
    intent: "accent" as const,
    cardAction: "Browse projects",
    href: "/research?tab=projects",
  },
];

const controlClassName =
  "grid size-11 cursor-pointer place-items-center rounded-full border border-neutral-500 bg-surface text-primary-100 transition-colors hover:border-primary-400 hover:bg-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:border-neutral-500 aria-disabled:hover:bg-surface";

const AcademicEcosystem = () => {
  const sliderRef = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const slider = sliderRef.current;
    if (!slider) return;

    const updateControls = () => {
      const { scrollLeft, scrollWidth, clientWidth } = slider;
      setAtStart(scrollLeft <= 1);
      setAtEnd(scrollWidth - clientWidth - scrollLeft <= 1);
    };

    const observer = new ResizeObserver(updateControls);
    observer.observe(slider);
    slider.addEventListener("scroll", updateControls, { passive: true });

    return () => {
      observer.disconnect();
      slider.removeEventListener("scroll", updateControls);
    };
  }, []);

  const moveSlider = (direction: -1 | 1) => {
    if (direction === -1 ? atStart : atEnd) return;

    const slider = sliderRef.current;
    const firstCard = slider?.firstElementChild;
    const secondCard = firstCard?.nextElementSibling;
    if (!slider || !firstCard || !secondCard) return;

    const cardStep =
      secondCard.getBoundingClientRect().left -
      firstCard.getBoundingClientRect().left;
    slider.scrollBy({ left: cardStep * direction });
  };

  return (
    <section
      aria-labelledby="academic-ecosystem-heading"
      className="mx-auto flex flex-col w-full max-w-7xl px-5 py-10 sm:px-8 lg:py-16 gap-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col gap-2 max-w-2xl">
          <h2
            id="academic-ecosystem-heading"
            className="font-main font-normal text-primary-200 text-h2-sm capitalize lg:text-h2"
          >
            Explore the academic ecosystem
          </h2>
          <p className="font-main font-normal text-neutral-100 text-base sm:text-lg lg:text-xl">
            Access researchers, papers, and graduation projects — all in one
            place.
          </p>
        </div>
        {/* Hidden once the viewport is wide enough for all four cards to fit. */}
        <div className="ml-auto flex shrink-0 gap-2 xl:hidden">
          <button
            type="button"
            aria-label="Previous cards"
            aria-controls="academic-ecosystem-cards"
            aria-disabled={atStart}
            className={controlClassName}
            onClick={() => moveSlider(-1)}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Next cards"
            aria-controls="academic-ecosystem-cards"
            aria-disabled={atEnd}
            className={controlClassName}
            onClick={() => moveSlider(1)}
          >
            <ArrowRight aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>

      <ul
        id="academic-ecosystem-cards"
        role="list"
        ref={sliderRef}
        className="grid snap-x snap-mandatory auto-cols-[min(87%,25rem)] grid-flow-col gap-4 overflow-x-auto pb-3 [scrollbar-color:var(--color-neutral-500)_transparent] [scrollbar-width:thin] motion-safe:scroll-smooth sm:auto-cols-[calc((100%-3.5rem)/2)] sm:gap-5 lg:auto-cols-[calc((100%-5.5rem)/3)] xl:auto-cols-[calc((100%-3.75rem)/4)]"
      >
        {cards.map((card) => (
          <li key={card.href} className="grid min-w-0 snap-start">
            <Card
              align="start"
              intent={card.intent}
              variant="outlined"
              icon={card.icon}
              title={card.title}
              description={card.description}
              callToAction={card.cardAction}
              href={card.href}
              className="w-full h-full items-start border!"
            />
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AcademicEcosystem;
