import { describe, expect, it } from "vitest";
import {
  buildMetricSliderModel,
  formatDecimalParam,
  formatMetricAriaValue,
  formatMetricRangeLabel,
  isMetricBinSelected,
  paramToTick,
  parseMetricFacetSummary,
  snapMetricTick,
  ticksToMetricRange,
  tickToValue,
} from "./metricRange.utils";
import type { MetricFacetSummary } from "./publication.type";

const IF_SUMMARY: MetricFacetSummary = {
  count: 208,
  missingCount: 54,
  min: 0.2,
  max: 46.7,
  p98: 17.088,
  step: 0.1,
  cap: 15,
  bins: [
    ...Array.from({ length: 15 }, (_, i) => ({
      from: i,
      to: i + 1,
      count: i + 1,
    })),
    { from: 15, to: null, count: 6 },
  ],
};

const CS_SUMMARY: MetricFacetSummary = {
  count: 213,
  missingCount: 49,
  min: 0,
  max: 86.2,
  p98: 32.304,
  step: 0.1,
  cap: 30,
  bins: [
    ...Array.from({ length: 15 }, (_, i) => ({
      from: i * 2,
      to: (i + 1) * 2,
      count: i + 2,
    })),
    { from: 30, to: null, count: 5 },
  ],
};

describe("parseMetricFacetSummary", () => {
  it("accepts valid facets and ignores unknown extra keys", () => {
    const parsed = parseMetricFacetSummary({
      ...IF_SUMMARY,
      extraServerField: "ignored",
    });
    expect(parsed).toEqual(IF_SUMMARY);
  });

  it("returns null for missing, empty, zero-count, or malformed blocks", () => {
    expect(parseMetricFacetSummary(undefined)).toBeNull();
    expect(parseMetricFacetSummary(null)).toBeNull();
    expect(parseMetricFacetSummary("bad")).toBeNull();
    expect(
      parseMetricFacetSummary({ ...IF_SUMMARY, count: 0, bins: [] }),
    ).toBeNull();
    expect(
      parseMetricFacetSummary({
        ...IF_SUMMARY,
        bins: [{ from: 0, to: 1, count: 1 }],
      }),
    ).toBeNull();
    // Last bin must have to: null
    expect(
      parseMetricFacetSummary({
        ...IF_SUMMARY,
        bins: [
          { from: 0, to: 15, count: 202 },
          { from: 15, to: 20, count: 6 },
        ],
      }),
    ).toBeNull();
    // Non-contiguous bins
    expect(
      parseMetricFacetSummary({
        ...IF_SUMMARY,
        bins: [
          { from: 0, to: 5, count: 10 },
          { from: 6, to: 15, count: 10 },
          { from: 15, to: null, count: 1 },
        ],
      }),
    ).toBeNull();
    // First bin not starting at 0
    expect(
      parseMetricFacetSummary({
        ...IF_SUMMARY,
        bins: [
          { from: 1, to: 15, count: 10 },
          { from: 15, to: null, count: 1 },
        ],
      }),
    ).toBeNull();
  });
});

describe("buildMetricSliderModel & exact tick <-> value mapping", () => {
  it("maps IF (cap 15, width 1) and CS (cap 30, width 2) accurately without float drift", () => {
    const ifModel = buildMetricSliderModel(IF_SUMMARY);
    expect(ifModel.capTick).toBe(150);
    expect(ifModel.openTick).toBe(160);
    expect(ifModel.stepsPerBin).toBe(10);

    for (const val of ["0.0", "0.1", "0.2", "0.3", "2.9", "8.9", "15.0"]) {
      const tick = paramToTick(ifModel, val, "min");
      const out = tickToValue(ifModel, tick);
      expect(formatDecimalParam(out!, ifModel.decimals)).toBe(val);
      expect(String(out)).not.toMatch(/000000|999999/);
    }
    expect(tickToValue(ifModel, ifModel.openTick)).toBeNull();
    expect(paramToTick(ifModel, undefined, "max")).toBe(ifModel.openTick);
    expect(paramToTick(ifModel, "15.0", "max")).toBe(ifModel.capTick);

    const csModel = buildMetricSliderModel(CS_SUMMARY);
    expect(csModel.capTick).toBe(300);
    expect(csModel.openTick).toBe(320);
    expect(csModel.stepsPerBin).toBe(20);
    expect(tickToValue(csModel, paramToTick(csModel, "24.7", "max"))).toBe(
      24.7,
    );
  });

  it("handles varied facet shapes (narrow < 1, large cap, single regular bin)", () => {
    const narrow = buildMetricSliderModel({
      count: 5,
      missingCount: 0,
      min: 0.1,
      max: 0.8,
      p98: 0.78,
      step: 0.1,
      cap: 0.8,
      bins: [
        ...Array.from({ length: 8 }, (_, i) => ({
          from: Number((i * 0.1).toFixed(1)),
          to: Number(((i + 1) * 0.1).toFixed(1)),
          count: 1,
        })),
        { from: 0.8, to: null, count: 1 },
      ],
    });
    expect(narrow.capTick).toBe(8);
    expect(narrow.openTick).toBe(9);
    expect(tickToValue(narrow, 3)).toBe(0.3);
    expect(formatMetricRangeLabel(narrow, 0, narrow.openTick)).toBe("0–0.8+");

    const singleBin = buildMetricSliderModel({
      count: 10,
      missingCount: 0,
      min: 0,
      max: 5,
      p98: 4.9,
      step: 0.1,
      cap: 5,
      bins: [
        { from: 0, to: 5, count: 9 },
        { from: 5, to: null, count: 1 },
      ],
    });
    expect(singleBin.capTick).toBe(50);
    expect(singleBin.openTick).toBe(100);
    expect(formatMetricRangeLabel(singleBin, 0, singleBin.openTick)).toBe(
      "0–5+",
    );
  });
});

describe("snapMetricTick, ticksToMetricRange, labels & bin selection", () => {
  const model = buildMetricSliderModel(IF_SUMMARY);

  it("clamps min handle to [0, capTick] and snaps max handle across (capTick, openTick)", () => {
    expect(snapMetricTick(model, 160, 150, "min")).toBe(150);
    expect(snapMetricTick(model, 151, 150, "max")).toBe(160);
    expect(snapMetricTick(model, 159, 160, "max")).toBe(150);
    expect(snapMetricTick(model, 156, 100, "max")).toBe(160);
    expect(snapMetricTick(model, 154, 100, "max")).toBe(150);
  });

  it("builds API params cleanly: empty at full range, only moved bounds otherwise, cap distinct from open-ended", () => {
    expect(ticksToMetricRange(model, 0, model.openTick)).toEqual({});
    expect(ticksToMetricRange(model, 30, model.openTick)).toEqual({
      min: "3.0",
    });
    expect(ticksToMetricRange(model, 0, model.capTick)).toEqual({
      max: "15.0",
    });
    expect(ticksToMetricRange(model, 29, 29)).toEqual({
      min: "2.9",
      max: "2.9",
    });
    expect(ticksToMetricRange(model, 150, model.openTick)).toEqual({
      min: "15.0",
    });
  });

  it("formats range labels and aria-valuetext for every state", () => {
    expect(formatMetricRangeLabel(model, 0, model.openTick)).toBe("0–15+");
    expect(formatMetricRangeLabel(model, 30, model.openTick)).toBe("3.0–15+");
    expect(formatMetricRangeLabel(model, 150, model.openTick)).toBe("15+");
    expect(formatMetricRangeLabel(model, 25, 80)).toBe("2.5–8.0");
    expect(formatMetricRangeLabel(model, 0, 150)).toBe("0.0–15.0");
    expect(formatMetricRangeLabel(model, 29, 29)).toBe("2.9");

    expect(formatMetricAriaValue(model, model.openTick, "max")).toBe(
      "no upper limit",
    );
    expect(formatMetricAriaValue(model, 150, "max")).toBe("15.0");
    expect(formatMetricAriaValue(model, 25, "min")).toBe("2.5");
  });

  it("marks overlapping bins as selected and dims non-overlapping bins", () => {
    expect(isMetricBinSelected(model, 0, 0, model.openTick)).toBe(true);
    expect(isMetricBinSelected(model, 15, 0, model.openTick)).toBe(true);
    // [0, 15.0] capped -> open 15+ bin dimmed
    expect(isMetricBinSelected(model, 15, 0, 150)).toBe(false);
    expect(isMetricBinSelected(model, 14, 0, 150)).toBe(true);
    // [5.0, 10.0] -> bin 0 dimmed, bin 5 selected
    expect(isMetricBinSelected(model, 0, 50, 100)).toBe(false);
    expect(isMetricBinSelected(model, 5, 50, 100)).toBe(true);
  });
});
