// Minimal SystemVerilog tokenizer for read-only code samples. Runs on the server
// (questions are statically rendered), so it costs no client JavaScript.

export type TokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "type"
  | "number"
  | "system"
  | "directive"
  | "plain";

export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set(
  `module endmodule interface endinterface package endpackage program endprogram class endclass
  function endfunction task endtask begin end fork join join_any join_none if else case casez casex
  endcase default for foreach while do repeat forever return break continue initial final always
  always_comb always_ff always_latch assign posedge negedge or and not iff generate endgenerate
  genvar parameter localparam typedef enum struct union packed import export extends implements
  virtual pure extern static automatic local protected const new this super null rand randc
  constraint solve before inside dist with unique unique0 priority modport clocking endclocking
  property endproperty sequence endsequence assert assume cover expect restrict covergroup
  endgroup coverpoint cross bins illegal_bins ignore_bins wait disable input output inout ref
  type void timeunit timeprecision let bind config endconfig chandle event mailbox semaphore
  process uvm_component uvm_object throughout within intersect first_match matches tagged`
    .split(/\s+/)
    .filter(Boolean),
);

const TYPES = new Set(
  `bit logic reg wire tri int integer shortint longint byte real shortreal realtime time string
  signed unsigned supply0 supply1 wand wor uwire var`
    .split(/\s+/)
    .filter(Boolean),
);

// Order matters: earlier alternatives win.
const TOKEN_RE = new RegExp(
  [
    String.raw`(?<comment>\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))`,
    String.raw`(?<string>"(?:[^"\\\n]|\\.)*"?)`,
    String.raw`(?<directive>\x60[A-Za-z_]\w*)`,
    String.raw`(?<system>\$[A-Za-z_]\w*)`,
    String.raw`(?<number>(?:\d[\d_]*)?'[sS]?[bodhBODH][0-9a-fA-FxXzZ_?]+|'[01xXzZ]|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?(?:fs|ps|ns|us|ms|s)?\b)`,
    String.raw`(?<word>[A-Za-z_]\w*)`,
  ].join("|"),
  "g",
);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;

  const push = (kind: TokenKind, text: string) => {
    if (!text) return;
    const prev = tokens.at(-1);
    if (prev && prev.kind === kind) prev.text += text;
    else tokens.push({ kind, text });
  };

  for (const m of source.matchAll(TOKEN_RE)) {
    push("plain", source.slice(last, m.index));
    const g = m.groups ?? {};
    const text = m[0];

    if (g.comment) push("comment", text);
    else if (g.string) push("string", text);
    else if (g.directive) push("directive", text);
    else if (g.system) push("system", text);
    else if (g.number) push("number", text);
    else if (KEYWORDS.has(text)) push("keyword", text);
    else if (TYPES.has(text)) push("type", text);
    else push("plain", text);

    last = m.index + text.length;
  }
  push("plain", source.slice(last));
  return tokens;
}
