import { DIFFICULTY_STYLE } from "../practice.style";
import type { Difficulty } from "../practice.type";

const DifficultyChip = ({ difficulty }: { difficulty: Difficulty | null }) => {
  if (!difficulty) return null;
  const style = DIFFICULTY_STYLE[difficulty];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-main text-xs tracking-normal ${style.chip}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
};

export default DifficultyChip;
