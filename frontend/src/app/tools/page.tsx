import type { Metadata } from "next";
import Card from "@/src/components/ui/Card/Card";
import { Wrench } from "lucide-react";
import { HubPage } from "@/src/components/hub";
import { SectionHeading, hub } from "@/src/features/tools";

export const metadata: Metadata = {
  title: `NEXUS | ${hub.meta.title}`,
  description: hub.meta.description,
};

export default function ToolsHubPage() {
  return (
    <HubPage
      hub="industry"
      as="div"
      info={{
        title: hub.meta.title,
        icon: <Wrench className="size-8" />,
        headline: hub.hero.title,
        body: hub.hero.body ?? hub.meta.description,
        stats: hub.hero.stats,
      }}
    >
      <section className="flex flex-col gap-8">
        <SectionHeading {...hub.section} />

        <div className="grid gap-5 lg:grid-cols-2">
          {hub.cards.map((card) => (
            <Card
              key={card.href}
              href={card.href}
              intent={card.intent}
              variant="outlined"
              icon={card.icon}
              title={card.title}
              description={card.desc}
              callToAction={card.cta}
              className="h-full border!"
            />
          ))}
        </div>
      </section>
    </HubPage>
  );
}
