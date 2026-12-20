"use client";
import Link from "next/link";
import AccountMultiplePlusIcon from "@iconify-react/mdi/account-multiple-plus-outline";
import getButtonClasses from "@/src/components/ui/Button/button.style";

export default function JoinUs() {
  return (
    <section id="join-us" aria-labelledby="join-us-heading">
      <div className="flex flex-col items-center gap-6 rounded-3xl bg-neutral-50/5 px-6 py-10.5 shadow-[0px_2px_5px_0px_#70B5DF] sm:px-8 md:flex-row md:gap-8 md:px-10 lg:gap-10 lg:px-17.5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-linear-to-b from-primary-300/30 to-accent-400/10">
          <AccountMultiplePlusIcon className="h-12 w-12 text-accent-400" />
        </div>

        <div className="flex-1 space-y-2 text-center md:text-start">
          <span className="text-base font-normal capitalize leading-5 text-accent-300">
            Be part of the mission
          </span>
          <h2
            id="join-us-heading"
            className="text-4xl font-medium capitalize leading-12.5 text-neutral-50 lg:text-5xl"
          >
            Join <span className="text-accent-400">Us</span>
          </h2>
          <p className="text-lg font-light leading-7.5 text-neutral-100 lg:text-xl">
            We&apos;re always looking for researchers, developers, and industry
            experts who share our mission. Reach out and tell us how you&apos;d
            like to contribute.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row md:flex-col lg:flex-row">
          <a
            href="mailto:info@scholarnexus.ai?subject=Joining%20the%20Nexus%20Team"
            className={`${getButtonClasses({ variant: "solid", intent: "accent", size: "2xl" })} w-full`}
          >
            Join the Team
          </a>
          <Link
            href="/about?tab=contact#contact"
            className={`${getButtonClasses({ variant: "outlined", intent: "accent", size: "2xl" })} w-full`}
          >
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
}
