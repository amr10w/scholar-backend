import type {
  MetricFacetBin,
  MetricFacetSummary,
  MetricRange,
} from "./publication.type";

const DECIMAL_SCALE = 10_000;

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function toScaled(value: number): number {
  return Math.round(value * DECIMAL_SCALE);
}

function fromScaled(scaled: number): number {
  return Number((scaled / DECIMAL_SCALE).toFixed(4));
}

export function stepDecimals(step: number): number {
  const frac = String(step).split(".")[1];
  return frac ? Math.min(frac.length, 4) : 0;
}

/**
 * Defensively parses a metric summary block from `GET /api/publications/filters`.
 * Returns `null` when the block is missing, malformed, empty, or has zero values,
 * allowing the UI to hide the slider section gracefully.
 */
export function parseMetricFacetSummary(
  raw: unknown,
): MetricFacetSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (
    !isFinitePositive(obj.count) ||
    !Number.isInteger(obj.count) ||
    !isFiniteNonNegative(obj.missingCount) ||
    !Number.isInteger(obj.missingCount) ||
    !isFinitePositive(obj.step) ||
    !isFinitePositive(obj.cap) ||
    !Array.isArray(obj.bins) ||
    obj.bins.length < 2
  ) {
    return null;
  }

  const bins: MetricFacetBin[] = [];
  for (let i = 0; i < obj.bins.length; i++) {
    const entry = obj.bins[i];
    if (!entry || typeof entry !== "object") return null;
    const binObj = entry as Record<string, unknown>;
    const isLast = i === obj.bins.length - 1;

    if (
      !isFiniteNonNegative(binObj.from) ||
      !isFiniteNonNegative(binObj.count) ||
      !Number.isInteger(binObj.count)
    ) {
      return null;
    }

    if (isLast) {
      if (binObj.to !== null) return null;
      if (toScaled(binObj.from) !== toScaled(obj.cap)) return null;
      bins.push({ from: binObj.from, to: null, count: binObj.count });
    } else {
      if (
        !isFinitePositive(binObj.to) ||
        toScaled(binObj.to) <= toScaled(binObj.from)
      ) {
        return null;
      }
      if (i === 0 && toScaled(binObj.from) !== 0) return null;
      if (
        i > 0 &&
        toScaled(binObj.from) !== toScaled(bins[i - 1]!.to as number)
      ) {
        return null;
      }
      bins.push({ from: binObj.from, to: binObj.to, count: binObj.count });
    }
  }

  // Last regular bin's `to` must match `cap`
  const lastRegular = bins[bins.length - 2];
  if (!lastRegular || lastRegular.to === null) return null;
  if (toScaled(lastRegular.to) !== toScaled(obj.cap)) return null;

  return {
    count: obj.count,
    missingCount: obj.missingCount,
    min: isFiniteNonNegative(obj.min) ? obj.min : null,
    max: isFiniteNonNegative(obj.max) ? obj.max : null,
    p98: isFiniteNonNegative(obj.p98) ? obj.p98 : null,
    step: obj.step,
    cap: obj.cap,
    bins,
  };
}

export interface MetricSliderModel {
  summary: MetricFacetSummary;
  step: number;
  stepScaled: number;
  decimals: number;
  cap: number;
  capScaled: number;
  regularBinCount: number;
  stepsPerBin: number;
  /** Tick index corresponding to `cap` (inclusive upper bound, or `cap+` for min handle). */
  capTick: number;
  /** Extra stop at the far right end of the track meaning "no upper limit" (max handle only). */
  openTick: number;
  /** Regular bin upper boundaries in ticks (length === regularBinCount). */
  binEndTicks: number[];
}

/**
 * Builds an exact integer-tick slider model aligned 1:1 with the histogram bars:
 * - Each regular bin `[from, to)` spans `stepsPerBin` ticks linearly in steps of `step`.
 * - The final open-ended bin `[cap, null)` occupies one equal visual segment `[capTick, openTick]`.
 * - Minimum handle moves in `[0, capTick]`; maximum handle moves in `[0, capTick] ∪ { openTick }`.
 */
export function buildMetricSliderModel(
  summary: MetricFacetSummary,
): MetricSliderModel {
  const step = summary.step;
  const stepScaled = Math.max(1, toScaled(step));
  const decimals = Math.max(1, stepDecimals(step));
  const regularBins = summary.bins.slice(0, -1);
  const firstBinWidthScaled = toScaled(
    (regularBins[0]!.to as number) - regularBins[0]!.from,
  );
  const stepsPerBin = Math.max(1, Math.round(firstBinWidthScaled / stepScaled));

  const binEndTicks: number[] = [];
  let runningTick = 0;
  for (const bin of regularBins) {
    const widthScaled = toScaled((bin.to as number) - bin.from);
    const binSteps = Math.max(1, Math.round(widthScaled / stepScaled));
    runningTick += binSteps;
    binEndTicks.push(runningTick);
  }

  const capTick = runningTick;
  const openTick = capTick + stepsPerBin;
  const cap = summary.cap as number;

  return {
    summary,
    step,
    stepScaled,
    decimals,
    cap,
    capScaled: toScaled(cap),
    regularBinCount: regularBins.length,
    stepsPerBin,
    capTick,
    openTick,
    binEndTicks,
  };
}

/** Maps a tick in `[0, capTick]` to its exact decimal value, or `null` at `openTick`. */
export function tickToValue(
  model: MetricSliderModel,
  tick: number,
): number | null {
  if (tick >= model.openTick) return null;
  const clamped = Math.max(0, Math.min(model.capTick, Math.round(tick)));
  return fromScaled(clamped * model.stepScaled);
}

/** Formats a decimal value as a locale-independent plain dot-decimal string for API query params. */
export function formatDecimalParam(value: number, decimals: number): string {
  const fixed = value.toFixed(decimals);
  // Keep clean plain dot decimal (e.g. "2.5", "0.3", "15.0")
  return fixed;
}

/** Maps a canonical decimal string (or undefined) back to an exact integer tick. */
export function paramToTick(
  model: MetricSliderModel,
  param: string | undefined,
  handle: "min" | "max",
): number {
  if (param === undefined || param === "") {
    return handle === "min" ? 0 : model.openTick;
  }
  const parsed = Number(param);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  const scaled = toScaled(parsed);
  if (scaled >= model.capScaled) {
    return model.capTick;
  }
  return Math.max(
    0,
    Math.min(model.capTick, Math.round(scaled / model.stepScaled)),
  );
}

/**
 * Snaps raw slider movement so:
 * - The minimum handle stays in `[0, capTick]`.
 * - The maximum handle moves cleanly across the open-ended gap `(capTick, openTick)`:
 *   stepping right from `capTick` jumps straight to `openTick`;
 *   stepping left from `openTick` jumps straight to `capTick`;
 *   dragging inside `(capTick, openTick)` snaps to the nearer endpoint.
 */
export function snapMetricTick(
  model: MetricSliderModel,
  raw: number,
  prev: number,
  handle: "min" | "max",
): number {
  const rounded = Math.round(raw);
  if (handle === "min") {
    return Math.max(0, Math.min(model.capTick, rounded));
  }
  if (rounded <= model.capTick) {
    return Math.max(0, rounded);
  }
  if (rounded >= model.openTick) {
    return model.openTick;
  }
  // Inside the open-ended segment (capTick, openTick)
  if (prev === model.capTick && rounded === model.capTick + 1) {
    return model.openTick;
  }
  if (prev === model.openTick && rounded === model.openTick - 1) {
    return model.capTick;
  }
  const midpoint = model.capTick + model.stepsPerBin / 2;
  return rounded >= midpoint ? model.openTick : model.capTick;
}

/** Formats a cap number cleanly for the `+` suffix (e.g., `15+`, `30+`, `0.8+`). */
function formatCapNumber(cap: number, decimals: number): string {
  return Number.isInteger(cap) ? String(cap) : cap.toFixed(decimals);
}

/** Formats the range label shown above the slider (e.g., `0–15+`, `2.5–8.0`, `3.0–15+`, `15.0+`). */
export function formatMetricRangeLabel(
  model: MetricSliderModel,
  lowTick: number,
  highTick: number,
): string {
  const lowVal = tickToValue(model, lowTick) ?? 0;
  const highVal = tickToValue(model, highTick);
  const capText = formatCapNumber(model.cap, model.decimals);

  if (lowTick === 0 && highVal === null) {
    return `0–${capText}+`;
  }
  if (highVal === null) {
    if (lowTick >= model.capTick) {
      return `${capText}+`;
    }
    return `${lowVal.toFixed(model.decimals)}–${capText}+`;
  }
  if (lowTick === highTick) {
    return lowVal.toFixed(model.decimals);
  }
  return `${lowVal.toFixed(model.decimals)}–${highVal.toFixed(model.decimals)}`;
}

/** Formats the accessible `aria-valuetext` for each slider handle. */
export function formatMetricAriaValue(
  model: MetricSliderModel,
  tick: number,
  handle: "min" | "max",
): string {
  if (handle === "max" && tick >= model.openTick) {
    return "no upper limit";
  }
  const val = tickToValue(model, tick) ?? 0;
  return val.toFixed(model.decimals);
}

/**
 * Converts current slider ticks into API query bounds:
 * - Full range (`0` to `openTick`): returns `{}` (send nothing).
 * - Otherwise sends only the bounds that moved (`min` if > 0; `max` if < `openTick`).
 *   Note: `max` at `capTick` sends `cap` (an inclusive upper bound), distinct from `openTick`.
 */
export function ticksToMetricRange(
  model: MetricSliderModel,
  lowTick: number,
  highTick: number,
): MetricRange {
  const isFullRange = lowTick <= 0 && highTick >= model.openTick;
  if (isFullRange) return {};

  const result: MetricRange = {};
  if (lowTick > 0) {
    const lowVal = tickToValue(model, lowTick);
    if (lowVal !== null) {
      result.min = formatDecimalParam(lowVal, model.decimals);
    }
  }
  if (highTick < model.openTick) {
    const highVal = tickToValue(model, highTick);
    if (highVal !== null) {
      result.max = formatDecimalParam(highVal, model.decimals);
    }
  }
  return result;
}

/** Returns whether histogram bin `index` overlaps the currently selected tick range. */
export function isMetricBinSelected(
  model: MetricSliderModel,
  binIndex: number,
  lowTick: number,
  highTick: number,
): boolean {
  const isFullRange = lowTick <= 0 && highTick >= model.openTick;
  if (isFullRange) return true;

  const isOpenBin = binIndex === model.regularBinCount;
  if (isOpenBin) {
    return highTick >= model.openTick;
  }

  const binStartTick = binIndex === 0 ? 0 : model.binEndTicks[binIndex - 1]!;
  const binEndTick = model.binEndTicks[binIndex]!;

  // A half-open bin [binStartTick, binEndTick) overlaps inclusive [lowTick, highTick]
  // when lowTick < binEndTick and highTick >= binStartTick.
  return lowTick < binEndTick && highTick >= binStartTick;
}
