"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import { getPublisherLogo, type PublisherLogoId } from "./publisherLogos";

interface PublisherLogoProps {
  publisher: string | null | undefined;
  /**
   * Set true when the publisher name is already visible as adjacent text (e.g. card eyebrow)
   * so screen readers do not announce the publisher twice.
   */
  decorative?: boolean;
}

export default function PublisherLogo({
  publisher,
  decorative = true,
}: PublisherLogoProps) {
  const logo = getPublisherLogo(publisher);
  const [failedLogoId, setFailedLogoId] = useState<PublisherLogoId | null>(
    null,
  );

  if (!logo || failedLogoId === logo.id) {
    return <BookOpen aria-hidden="true" className="size-8 text-accent-300" />;
  }

  return (
    <span className="inline-flex h-8 max-w-32 shrink-0 items-center justify-center rounded-lg border border-neutral-500/50 bg-white-surface px-2 py-1">
      <Image
        src={logo.image}
        alt={decorative ? "" : logo.displayName}
        width={logo.width}
        height={logo.height}
        unoptimized
        className="h-6 w-auto max-w-full object-contain"
        onError={() => setFailedLogoId(logo.id)}
      />
    </span>
  );
}
