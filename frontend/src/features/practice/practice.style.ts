import type { Difficulty } from "./practice.type";
import type { TokenKind } from "./highlight";

/** Difficulty uses the site's own palette: calm → hot. */
export const DIFFICULTY_STYLE: Record<Difficulty, { label: string; chip: string; dot: string }> = {
  Easy: {
    label: "Easy",
    chip: "border-accent-300/60 text-accent-200 bg-accent-400/10",
    dot: "bg-accent-300",
  },
  Medium: {
    label: "Medium",
    chip: "border-primary-300/60 text-primary-200 bg-primary-400/10",
    dot: "bg-primary-300",
  },
  Hard: {
    label: "Hard",
    chip: "border-danger-300/60 text-danger-200 bg-danger-400/10",
    dot: "bg-danger-300",
  },
  "Interview Challenge": {
    label: "Interview",
    chip: "border-neutral-50/50 text-neutral-50 bg-neutral-50/10",
    dot: "bg-neutral-50",
  },
};

export const TOKEN_STYLE: Record<TokenKind, string> = {
  comment: "text-neutral-300 italic",
  string: "text-danger-200",
  keyword: "text-primary-300 font-semibold",
  type: "text-accent-300",
  number: "text-primary-200",
  system: "text-accent-200 italic",
  directive: "text-danger-300",
  plain: "text-neutral-50",
};

export const PANEL =
  "rounded-2xl border border-neutral-600 bg-neutral-800/40 backdrop-blur-[2px]";
