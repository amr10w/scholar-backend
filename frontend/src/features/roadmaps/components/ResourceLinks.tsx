import { FolderOpen, Link2, PlayCircle } from "lucide-react";
import type { Resource, ResourceKind } from "../roadmaps.type";

const ICON: Record<ResourceKind, typeof Link2> = { drive: FolderOpen, youtube: PlayCircle, link: Link2 };

const STYLE: Record<ResourceKind, string> = {
  drive: "border-primary-400/60 text-primary-200 hover:border-primary-300 hover:bg-primary-400/10",
  youtube: "border-danger-400/50 text-danger-200 hover:border-danger-300 hover:bg-danger-400/10",
  link: "border-neutral-500 text-neutral-100 hover:border-neutral-300",
};

/** The diagrams label every Drive folder "Google Drive" and every playlist "<Name> Youtube Videos". */
const tidy = (r: Resource) => {
  if (/^google drive$/i.test(r.label)) return "Course folder";
  return r.label.replace(/\s*youtube\s*/i, " ").replace(/\s+/g, " ").trim() || (r.kind === "youtube" ? "Videos" : "Link");
};

const ResourceLinks = ({ resources }: { resources: Resource[] }) => {
  if (!resources.length) return <p className="font-secondary text-xs text-neutral-300">No links yet.</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {resources.map((r) => {
        const Icon = ICON[r.kind];
        return (
          <li key={r.url}>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-main text-xs tracking-normal transition-colors ${STYLE[r.kind]}`}
            >
              <Icon aria-hidden className="size-3.5" />
              {tidy(r)}
              <span className="sr-only"> ({r.kind === "youtube" ? "YouTube" : r.kind === "drive" ? "Google Drive" : "external"}, opens in a new tab)</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
};

export default ResourceLinks;
