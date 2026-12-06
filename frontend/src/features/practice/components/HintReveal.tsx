"use client";

import { Lightbulb } from "lucide-react";
import { useState } from "react";
import RichText from "./RichText";

/** Hints unlock one at a time, so a learner takes only as much help as they need. */
const HintReveal = ({ hints }: { hints: string[] }) => {
  const [shown, setShown] = useState(0);

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2.5">
        {hints.slice(0, shown).map((hint, i) => (
          <li
            key={i}
            className="flex gap-3 rounded-xl border border-primary-400/40 bg-primary-500/10 p-4 font-secondary text-sm leading-relaxed text-neutral-50 motion-safe:animate-[fadeInUp_0.3s_ease-out]"
          >
            <span className="font-main text-primary-300 tabular-nums">{i + 1}.</span>
            <span>
              <RichText text={hint} />
            </span>
          </li>
        ))}
      </ol>

      {shown < hints.length ? (
        <button
          type="button"
          onClick={() => setShown(shown + 1)}
          className="flex w-max cursor-pointer items-center gap-2 rounded-full border border-primary-300/70 px-4 py-2 font-main text-sm text-primary-200 transition-colors hover:bg-primary-500/15 focus-visible:outline-2 focus-visible:outline-primary-300"
        >
          <Lightbulb className="size-4" />
          {shown === 0 ? "Show a hint" : "Show next hint"}
          <span className="text-primary-300/80 tabular-nums">
            ({shown}/{hints.length})
          </span>
        </button>
      ) : (
        <p className="font-secondary text-xs text-neutral-200">All hints shown.</p>
      )}
    </div>
  );
};

export default HintReveal;
