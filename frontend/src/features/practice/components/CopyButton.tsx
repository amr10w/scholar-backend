"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked (insecure origin / permissions) — nothing useful to show.
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : "Copy code"}
      className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 font-main text-xs text-neutral-200 transition-colors hover:bg-neutral-700/60 hover:text-neutral-50 focus-visible:outline-2 focus-visible:outline-accent-300"
    >
      {copied ? <Check className="size-3.5 text-accent-300" /> : <Copy className="size-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
};

export default CopyButton;
