import { tokenize } from "../highlight";
import { TOKEN_STYLE } from "../practice.style";
import CopyButton from "./CopyButton";

/** Server-rendered, syntax-highlighted SystemVerilog with line numbers. */
const CodeBlock = ({ code, label = "SystemVerilog" }: { code: string; label?: string }) => {
  const source = code.replace(/\s+$/, "");
  const lineCount = source.split("\n").length;

  return (
    <figure className="overflow-hidden rounded-2xl border border-neutral-600 bg-neutral-900/80">
      <figcaption className="flex items-center justify-between border-b border-neutral-700 bg-neutral-800/60 px-4 py-2">
        <span className="flex items-center gap-2 font-mono text-xs text-neutral-200">
          <span aria-hidden className="flex gap-1">
            <span className="size-2 rounded-full bg-danger-300/70" />
            <span className="size-2 rounded-full bg-primary-300/70" />
            <span className="size-2 rounded-full bg-accent-300/70" />
          </span>
          {label}
        </span>
        <CopyButton text={source} />
      </figcaption>

      <div className="flex overflow-x-auto font-mono text-[0.8125rem] leading-6">
        <div
          aria-hidden
          className="sticky left-0 shrink-0 select-none border-r border-neutral-700 bg-neutral-900 py-4 pr-3 pl-4 text-right text-neutral-400 tabular-nums"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <pre className="m-0 flex-1 py-4 pr-6 pl-4">
          <code>
            {tokenize(source).map((t, i) =>
              t.kind === "plain" ? (
                t.text
              ) : (
                <span key={i} className={TOKEN_STYLE[t.kind]}>
                  {t.text}
                </span>
              ),
            )}
          </code>
        </pre>
      </div>
    </figure>
  );
};

export default CodeBlock;
