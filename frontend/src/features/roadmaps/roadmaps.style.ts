export const PANEL = "rounded-2xl border border-neutral-600 bg-neutral-800/40 backdrop-blur-[2px]";

export const EYEBROW = "font-secondary text-xs uppercase tracking-eyebrow";

export const pill = (active: boolean) =>
  `cursor-pointer rounded-full border px-2.5 py-1 text-left font-main text-xs tracking-normal transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300 ${
    active
      ? "border-accent-300 bg-accent-400/15 text-accent-100"
      : "border-neutral-600 text-neutral-100 hover:border-neutral-400 hover:text-neutral-50"
  }`;

/** Static topic tag inside a course card; `on` marks topics matching the active filter. */
export const topicTag = (on: boolean) =>
  `rounded-md px-2 py-0.5 font-secondary text-xs ${
    on ? "bg-accent-400/25 text-accent-100 ring-1 ring-accent-300/60" : "bg-neutral-700/60 text-neutral-100"
  }`;
