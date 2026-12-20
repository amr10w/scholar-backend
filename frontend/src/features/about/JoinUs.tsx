"use client";
import Link from "next/link";
import AccountMultiplePlusIcon from "@iconify-react/mdi/account-multiple-plus-outline";
import getButtonClasses from "@/src/components/ui/Button/button.style";

export default function JoinUs() {
  return (
    <section id="join-us" aria-labelledby="join-us-heading">
      <div className="flex flex-col items-center gap-4 rounded-3xl bg-neutral-50/5 px-6 py-10.5 shadow-[0px_2px_5px_0px_#70B5DF] sm:px-8 md:flex-row md:gap-5 md:px-10 lg:gap-6 lg:px-17.5">
        <div className="flex-1 space-y-3">
          <div className="flex items-center justify-center gap-3 md:justify-start">
            <AccountMultiplePlusIcon className="h-10 w-10 shrink-0 text-accent-400" />
            <div className="text-start">
              <span className="block text-base font-normal capitalize leading-5 text-accent-300">
                Be part of the mission
              </span>
              <h2
                id="join-us-heading"
                className="text-2xl font-semibold leading-tight text-neutral-50 sm:text-3xl"
              >
                Join <span className="text-accent-400">Us</span>
              </h2>
            </div>
          </div>
          <p className="text-start text-base font-normal leading-relaxed text-neutral-100">
            We&apos;re always looking for researchers, developers, and industry
            experts who share our mission. Reach out and tell us how you&apos;d
            like to contribute.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto md:w-48">
          <a
            href="mailto:info@scholarnexus.ai?subject=Joining%20the%20Nexus%20Team"
            className={`${getButtonClasses({ variant: "solid", intent: "accent", size: "xl" })} w-full`}
          >
            Join the Team
          </a>
          <Link
            href="/about?tab=contact#contact"
            className={`${getButtonClasses({ variant: "outlined", intent: "accent", size: "xl" })} w-full`}
          >
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
}
