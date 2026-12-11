"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import papersImage from "@/public/images/academic-ecosystem/papers.webp";
import projectsImage from "@/public/images/academic-ecosystem/projects.webp";
import publicationsImage from "@/public/images/academic-ecosystem/publications.webp";
import researchersImage from "@/public/images/academic-ecosystem/researchers.webp";

const cards = [
  {
    title: "Meet the researchers",
    description:
      "Discover academic experts, research interests, and university connections.",
    cardAction: "View researchers",
    href: "/research?tab=researchers",
    image: researchersImage,
  },
  {
    title: "Find where to publish",
    description:
      "Compare journals by research area, access model, metrics, and publication fees.",
    cardAction: "Compare publications",
    href: "/research?tab=publications",
    image: publicationsImage,
  },
  {
    title: "Explore academic papers",
    description:
      "Browse studies in semiconductor design, embedded systems, and applied research.",
    cardAction: "Explore papers",
    href: "/research?tab=papers",
    image: papersImage,
  },
  {
    title: "Discover graduation projects",
    description:
      "See student ideas, academic supervisors, and industry-supported projects.",
    cardAction: "Browse projects",
    href: "/research?tab=projects",
    image: projectsImage,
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
        <div className="ml-auto flex shrink-0 gap-2">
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
        className="grid snap-x snap-mandatory auto-cols-[min(87%,25rem)] grid-flow-col gap-4 overflow-x-auto pb-3 [scrollbar-color:var(--color-neutral-500)_transparent] [scrollbar-width:thin] motion-safe:scroll-smooth sm:auto-cols-[calc((100%-3.5rem)/2)] sm:gap-5 lg:auto-cols-[calc((100%-5.5rem)/3)]"
      >
        {cards.map((card) => (
          <li key={card.href} className="grid min-w-0 snap-start">
            <Link
              href={card.href}
              className="group grid min-h-[26rem] grid-rows-[1.6fr_1fr] overflow-hidden rounded-2xl border border-neutral-500 bg-surface transition-colors hover:border-primary-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-400 sm:min-h-[28rem]"
            >
              <div className="relative overflow-hidden bg-neutral-700">
                <Image
                  src={card.image}
                  alt=""
                  fill
                  unoptimized
                  loading="eager"
                  fetchPriority="low"
                  placeholder="blur"
                  className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col gap-1.5 p-3.5 sm:p-4 xl:p-5">
                <h3 className="text-lg leading-tight font-semibold text-neutral-50 sm:text-xl">
                  {card.title}
                </h3>
                <p className="text-[0.9375rem] leading-snug text-neutral-100 sm:text-base">
                  {card.description}
                </p>
                <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-accent-300">
                  {card.cardAction}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 shrink-0 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
                  />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default AcademicEcosystem;