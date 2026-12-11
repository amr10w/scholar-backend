import type { Metadata } from "next";
import { Factory } from "lucide-react";
import { HubPage } from "@/src/components/hub";
import SemiconductorChainContainer from "@/src/features/semiconductorChain/SemiconductorChainContainer";
import {
  DEFAULT_LAYER,
  SEMICONDUCTOR_LAYERS,
  countCompanies,
  isLayerId,
} from "@/src/features/semiconductorChain/semiconductorChain.data";

export const metadata: Metadata = {
  title: "The Semiconductor Supply Chain | NEXUS",
  description:
    "A layer-by-layer guide to the semiconductor value chain — from chip design and IP, through fab equipment and foundries, down to materials, packaging and the devices people actually buy.",
};

export default async function SemiconductorChainPage(
  props: Readonly<{
    searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
  }>,
) {
  const searchParams = await props.searchParams;
  const layer = searchParams?.layer;
  const activeLayer = isLayerId(layer) ? layer : DEFAULT_LAYER;

  const companies = SEMICONDUCTOR_LAYERS.reduce(
    (n, l) => n + countCompanies(l),
    0,
  );

  return (
    <HubPage
      hub="industry"
      info={{
        title: "The Semiconductor Supply Chain",
        icon: <Factory className="size-8" />,
        headline: (
          <>
            How a chip
            <br />
            <em>gets made</em>.
          </>
        ),
        body: "Every chip travels the same path: an idea at the top, a finished device at the bottom. Select a layer of the pyramid to see who works there, who they sell to, and how they depend on the layer above.",
        stats: [
          { label: "Layers", value: String(SEMICONDUCTOR_LAYERS.length) },
          { label: "Companies", value: String(companies) },
        ],
      }}
    >
      <SemiconductorChainContainer activeLayer={activeLayer} />
    </HubPage>
  );
}
