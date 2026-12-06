import { Fragment } from "react";

/** Renders `inline code` spans from the question text; everything else stays plain text. */
const RichText = ({ text }: { text: string }) => (
  <>
    {text.split(/(`[^`\n]+`)/g).map((part, i) =>
      part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
        <code
          key={i}
          className="rounded-md border border-neutral-600 bg-neutral-900/70 px-1.5 py-px font-mono text-[0.85em] text-accent-200"
        >
          {part.slice(1, -1)}
        </code>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    )}
  </>
);

export default RichText;
