"use client";

import { Check, RotateCcw, X } from "lucide-react";
import { useId, useState } from "react";
import type { QuizItem } from "../practice.type";
import RichText from "./RichText";

const LETTERS = "ABCDEFGH";

/** One multiple-choice item: pick once, then see whether it was right and why. */
const QuizQuestion = ({ item, index }: { item: QuizItem; index: number }) => {
  const [picked, setPicked] = useState<number | null>(null);
  const labelId = useId();
  const answered = picked !== null;
  const correct = picked === item.answer;

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-neutral-600 bg-neutral-800/35 p-4 sm:p-5">
      <p id={labelId} className="flex gap-3 font-secondary text-sm leading-relaxed text-neutral-50">
        <span className="font-main text-accent-300 tabular-nums">{index + 1}.</span>
        <span>
          <RichText text={item.question} />
        </span>
      </p>

      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-col gap-2">
        {item.choices.map((choice, i) => {
          const isAnswer = i === item.answer;
          const isPicked = i === picked;
          const state = !answered
            ? "border-neutral-600 hover:border-accent-300 hover:bg-overlay/5 cursor-pointer"
            : isAnswer
              ? "border-accent-300 bg-accent-400/15"
              : isPicked
                ? "border-danger-400/70 bg-danger-800/20"
                : "border-neutral-700 opacity-60";
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={isPicked}
              disabled={answered}
              onClick={() => setPicked(i)}
              className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 text-left font-secondary text-sm text-neutral-50 transition-colors focus-visible:outline-2 focus-visible:outline-accent-300 disabled:cursor-default ${state}`}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-neutral-700/70 font-main text-[0.7rem] text-neutral-100">
                {answered && isAnswer ? (
                  <Check aria-hidden className="size-3.5 text-accent-200" />
                ) : answered && isPicked ? (
                  <X aria-hidden className="size-3.5 text-danger-300" />
                ) : (
                  LETTERS[i]
                )}
              </span>
              <span className="min-w-0">
                <RichText text={choice} />
              </span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div aria-live="polite" className="flex flex-col gap-2 motion-safe:animate-[fadeInUp_0.3s_ease-out]">
          <p className={`font-main text-sm ${correct ? "text-accent-200" : "text-danger-300"}`}>
            {correct ? "Correct." : `Not quite. The answer is ${LETTERS[item.answer]}.`}
          </p>
          {item.why && (
            <p className="font-secondary text-sm leading-relaxed text-neutral-100">
              <RichText text={item.why} />
            </p>
          )}
          <button
            type="button"
            onClick={() => setPicked(null)}
            className="flex w-max cursor-pointer items-center gap-1.5 font-main text-xs text-neutral-200 hover:text-neutral-50"
          >
            <RotateCcw aria-hidden className="size-3" /> Try again
          </button>
        </div>
      )}
    </li>
  );
};

const QuizCheck = ({ items }: { items: QuizItem[] }) => (
  <ol className="flex flex-col gap-3">
    {items.map((item, i) => (
      <QuizQuestion key={i} item={item} index={i} />
    ))}
  </ol>
);

export default QuizCheck;
