import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ToolsContainer, ToolsHero } from "@/src/features/tools";
import {
  PracticeExplorer,
  bankPath,
  getBankInfo,
  getBankSlugs,
  getBankStats,
  getFacets,
  getSummaries,
} from "@/src/features/practice";

type Params = Promise<{ bank: string }>;

// One prerendered page per bank; unknown banks 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getBankSlugs().map((bank) => ({ bank }));
}

export async function generateMetadata(props: { params: Params }): Promise<Metadata> {
  const info = getBankInfo((await props.params).bank);
  if (!info) return {};
  return {
    title: `NEXUS | ${info.name} Interview Practice`,
    description: `${info.count} ${info.name} interview questions. ${info.description}`,
  };
}

export default async function BankPage(props: { params: Params }) {
  const { bank } = await props.params;
  const info = getBankInfo(bank);
  if (!info) notFound();

  return (
    <>
      <ToolsHero
        intent="accent"
        eyebrow={`Practice · ${info.name}`}
        title={
          <>
            {info.name}
            <br />
            <em>interview bench</em>.
          </>
        }
        body={`Work through a question, try it yourself, then open hints or the solution only if you need them. Tick it off when you've nailed it.${
          info.source ? ` ${info.source}` : ""
        }`}
        stats={getBankStats(bank)}
      />

      <ToolsContainer className="mt-14">
        {/* useSearchParams needs a Suspense boundary on a statically rendered page. */}
        <Suspense>
          <PracticeExplorer questions={getSummaries(bank)} facets={getFacets(bank)} bank={bank} basePath={bankPath(bank)} />
        </Suspense>
      </ToolsContainer>
    </>
  );
}
