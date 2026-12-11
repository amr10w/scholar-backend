import type { Metadata } from "next";
import { AudioWaveform, ClipboardList, Cpu, type LucideIcon } from "lucide-react";
import Card from "@/src/components/ui/Card/Card";
import { HubPage } from "@/src/components/hub";
import { SectionHeading } from "@/src/features/tools";
import { bankPath, getBanks } from "@/src/features/practice";

export const metadata: Metadata = {
  title: "NEXUS | Practice",
  description:
    "Free interview-style practice banks for hardware engineers: predict the output, find the bug, write the code.",
};

const ICONS: Record<string, LucideIcon> = { systemverilog: Cpu, analog: AudioWaveform };

export default function PracticeHubPage() {
  const banks = getBanks();
  const total = banks.reduce((n, b) => n + b.count, 0);

  return (
    <HubPage
      hub="industry"
      as="div"
      info={{
        title: "Practice Interview Questions",
        icon: <ClipboardList className="size-8" />,
        headline: (
          <>
            Sharpen your skills with
            <br />
            <em>real interview questions</em>.
          </>
        ),
        body: "Free, open question banks written the way interviewers actually ask: predict the output, find the bug, explain the compiler error, design the checker. Hints unlock one at a time and your progress stays in your browser.",
        stats: [
          { value: String(total), label: "Questions" },
          { value: String(banks.length), label: "Banks" },
          { value: String(banks.reduce((n, b) => n + b.sections, 0)), label: "Sections" },
          { value: "$0", label: "Forever free" },
        ],
      }}
    >
      <section className="flex flex-col gap-8">
        <SectionHeading
          label="Question banks"
          title="Pick a bank"
          subtitle="Digital design and verification, analog design and software testing, each with its own sections and progress."
        />
        <div className="grid gap-5 lg:grid-cols-2">
          {banks.map((b) => {
            const Icon = ICONS[b.slug] ?? Cpu;
            return (
              <Card
                key={b.slug}
                href={bankPath(b.slug)}
                intent="accent"
                variant="outlined"
                icon={<Icon className="h-11 w-11" />}
                title={`${b.name} Interview Bench`}
                description={`${b.count} questions in ${b.sections} sections. ${b.description}`}
                callToAction="Start practising"
                className="h-full border!"
              />
            );
          })}
        </div>
      </section>
    </HubPage>
  );
}
