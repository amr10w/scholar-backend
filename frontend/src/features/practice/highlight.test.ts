import { describe, expect, it } from "vitest";
import raw from "./data/systemverilog.json";
import { tokenize } from "./highlight";
import type { Question } from "./practice.type";

const kinds = (src: string) =>
  tokenize(src)
    .filter((t) => t.kind !== "plain")
    .map((t) => [t.kind, t.text.trim()]);

describe("tokenize", () => {
  it("never loses or reorders characters for any question in the bank", () => {
    for (const q of raw as Question[]) {
      if (!q.code) continue;
      expect(tokenize(q.code).map((t) => t.text).join("")).toBe(q.code);
    }
  });

  it("classifies the main SystemVerilog token kinds", () => {
    expect(kinds("logic [7:0] a = 8'hFF; // note")).toEqual([
      ["type", "logic"],
      ["number", "7"],
      ["number", "0"],
      ["number", "8'hFF"],
      ["comment", "// note"],
    ]);
    expect(kinds('`define W 4\ninitial $display("x=%0d", x);')).toEqual([
      ["directive", "`define"],
      ["number", "4"],
      ["keyword", "initial"],
      ["system", "$display"],
      ["string", '"x=%0d"'],
    ]);
  });

  it("keeps identifiers that contain keywords as plain text", () => {
    expect(kinds("begin_flag endmodule_x")).toEqual([]);
  });
});
