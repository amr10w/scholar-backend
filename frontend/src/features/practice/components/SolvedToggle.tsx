"use client";

import { CheckCircle2, Circle } from "lucide-react";
import useSolved, { toggleSolved } from "../useProgress";

const SolvedToggle = ({ bank, id }: { bank: string; id: number }) => {
  const isSolved = useSolved(bank).has(id);

  return (
    <button
      type="button"
      aria-pressed={isSolved}
      onClick={() => toggleSolved(bank, id)}
      className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 font-main text-base transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300 ${
        isSolved
          ? "border-accent-300 bg-accent-400/15 text-accent-100"
          : "border-neutral-400 text-neutral-50 hover:border-accent-300 hover:text-accent-200"
      }`}
    >
      {isSolved ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
      {isSolved ? "Solved" : "Mark as solved"}
    </button>
  );
};

export default SolvedToggle;
