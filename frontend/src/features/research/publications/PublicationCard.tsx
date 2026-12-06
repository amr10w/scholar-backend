import { Lock, LockOpen } from "lucide-react";
import CatalogCard, {
  CATALOG_GRID,
} from "@/src/components/catalog/CatalogCard";
import CatalogSourceLink from "@/src/components/catalog/CatalogSourceLink";
import Badge from "@/src/components/ui/Badge/Badge";
import Card from "@/src/components/ui/Card/Card";
import { ACCESS_TYPE_LABELS, PUBLISHER_LABELS } from "./publication.constants";
import type { Publication } from "./publication.type";
import { hasText, latestMetric, safePublicationUrl } from "./publication.utils";
import {
  getAccessModelIcon,
  getVisiblePublicationCardMetrics,
} from "./publicationCard.utils";
import PublisherLogo from "./PublisherLogo";

export default function PublicationCard({
  publication,
  onViewDetails,
}: {
  publication: Publication;
  onViewDetails?: (id: number) => void;
}) {
  const metric = latestMetric(publication);
  const visibleMetrics = getVisiblePublicationCardMetrics(publication);
  const accessIcon = getAccessModelIcon(publication.openAccessType);
  const publisherLabel = hasText(publication.publisher)
    ? (PUBLISHER_LABELS[publication.publisher] ?? publication.publisher)
    : null;
  const website = safePublicationUrl(publication.URL);

  const topRightSlot =
    accessIcon || metric?.quartile ? (
      <div className="flex shrink-0 items-center gap-2">
        {accessIcon && (
          <span
            role="img"
            aria-label={accessIcon.label}
            title={accessIcon.label}
            className={
              accessIcon.kind === "unlock"
                ? "inline-flex size-7 items-center justify-center rounded-full border border-accent-400/60 bg-accent-700 text-accent-100"
                : "inline-flex size-7 items-center justify-center rounded-full border border-neutral-400/60 bg-neutral-700 text-neutral-50"
            }
          >
            {accessIcon.kind === "unlock" ? (
              <LockOpen aria-hidden="true" className="size-4" />
            ) : (
              <Lock aria-hidden="true" className="size-4" />
            )}
          </span>
        )}
        {metric?.quartile && (
          <Badge size="md" variant="solid" intent="accent">
            {metric.quartile}
          </Badge>
        )}
      </div>
    ) : undefined;

  return (
    <CatalogCard
      title={publication.title}
      eyebrow={[
        publication.acronym,
        publisherLabel,
        publication.yearLunched ?? publication.launchYear,
      ]
        .filter(Boolean)
        .join(" · ")}
      href={`/research?tab=publications&publication=${publication.id}`}
      onActionClick={
        onViewDetails ? () => onViewDetails(publication.id) : undefined
      }
      icon={
        <PublisherLogo
          publisher={publication.publisher}
          decorative={Boolean(publisherLabel)}
        />
      }
      badge={topRightSlot}
    >
      <p className="line-clamp-2 text-neutral-200">
        {[publication.subCategory?.domain?.name, publication.subCategory?.name]
          .filter(Boolean)
          .join(" · ") || "Category not specified"}
      </p>
      <div className="flex flex-wrap gap-2">
        {hasText(publication.publicationType) && (
          <Badge size="md" variant="outlined" intent="accent">
            {publication.publicationType}
          </Badge>
        )}
        {hasText(publication.openAccessType) && (
          <Badge size="md" variant="outlined" intent="accent">
            {ACCESS_TYPE_LABELS[publication.openAccessType] ??
              publication.openAccessType}
          </Badge>
        )}
      </div>
      {visibleMetrics.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-3 pt-1">
          {visibleMetrics.map(({ key, label, value }) => (
            <div key={key}>
              <dt className="text-neutral-200">{label}</dt>
              <dd className="font-medium text-neutral-50">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {website && (
        <div className="mt-auto pt-1">
          <CatalogSourceLink
            url={website}
            label="Publisher website"
            title={publication.title}
          />
        </div>
      )}
    </CatalogCard>
  );
}

export function PublicationCardsSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={CATALOG_GRID} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Card
          key={index}
          title=""
          size="compact"
          variant="outlined"
          intent="primary"
          className="min-h-80 border-primary-300/40 motion-safe:animate-pulse"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <div className="h-8 w-24 rounded-lg bg-neutral-700" />
            <div className="flex items-center gap-2">
              <div className="size-7 rounded-full bg-neutral-700" />
              <div className="h-7 w-12 rounded-3xl bg-neutral-700" />
            </div>
          </div>
          <div className="h-4 w-2/5 rounded bg-neutral-800" />
          <div className="h-5 w-5/6 rounded bg-neutral-700" />
          <div className="h-5 w-2/3 rounded bg-neutral-700" />
          <div className="mt-2 flex gap-2">
            <div className="h-7 w-20 rounded-3xl bg-neutral-800" />
            <div className="h-7 w-24 rounded-3xl bg-neutral-800" />
          </div>
          <div className="mt-2 grid w-full grid-cols-2 gap-x-3 gap-y-3">
            <div className="h-9 rounded bg-neutral-800" />
            <div className="h-9 rounded bg-neutral-800" />
          </div>
          <div className="mt-auto h-11 w-full rounded-xl bg-neutral-700" />
        </Card>
      ))}
    </div>
  );
}
