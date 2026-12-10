"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

interface NumericRange {
  min: number;
  max: number;
}

export interface RangeValue {
  min?: number;
  max?: number;
}

interface RangeFieldProps {
  label: string;
  bound: NumericRange;
  value: RangeValue;
  onChange: (value: RangeValue) => void;
  onCommit?: (value: RangeValue) => void;
  onDragStateChange?: (dragging: boolean) => void;
  step?: number;
  pageStep?: number;
  lowMax?: number;
  snapValue?: (raw: number, prev: number, handle: "min" | "max") => number;
  unit?: string;
  showLabel?: boolean;
  formatValue?: (value: number) => string;
  formatRangeLabel?: (low: number, high: number) => string;
  formatAriaValue?: (value: number, handle: "min" | "max") => string;
}

const SLIDER =
  "pointer-events-none touch-none absolute inset-x-0 top-0 m-0 h-11 w-full appearance-none bg-transparent focus:outline-none focus-visible:z-30 " +
  "[&::-webkit-slider-runnable-track]:h-6 [&::-webkit-slider-runnable-track]:bg-transparent " +
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:touch-none [&::-webkit-slider-thumb]:size-6 " +
  "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full " +
  "[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-accent-200 " +
  "[&::-webkit-slider-thumb]:bg-neutral-800 [&::-webkit-slider-thumb]:cursor-grab " +
  "[&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-accent-300 " +
  "[&::-moz-range-track]:h-6 [&::-moz-range-track]:bg-transparent " +
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:touch-none [&::-moz-range-thumb]:size-6 " +
  "[&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full " +
  "[&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-accent-200 " +
  "[&::-moz-range-thumb]:bg-neutral-800 [&::-moz-range-thumb]:cursor-grab " +
  "[&:focus-visible::-moz-range-thumb]:ring-2 [&:focus-visible::-moz-range-thumb]:ring-accent-300";

function decimalsOf(step: number): number {
  return String(step).split(".")[1]?.length ?? 0;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

export default function RangeField({
  label,
  bound,
  value,
  onChange,
  onCommit,
  onDragStateChange,
  step = 0.1,
  pageStep,
  lowMax,
  snapValue,
  unit,
  showLabel = true,
  formatValue = String,
  formatRangeLabel,
  formatAriaValue,
}: RangeFieldProps) {
  const span = bound.max - bound.min;
  const effectiveLowMax = lowMax ?? bound.max;
  const low = clamp(value.min ?? bound.min, bound.min, effectiveLowMax);
  const high = clamp(value.max ?? bound.max, bound.min, bound.max);

  const latestRef = useRef<RangeValue>({ min: low, max: high });
  useEffect(() => {
    latestRef.current = { min: low, max: high };
  }, [low, high]);
  const dirtyRef = useRef(false);
  const draggingRef = useRef(false);

  const round = (raw: number) => Number(raw.toFixed(decimalsOf(step)));
  const percent = (raw: number) =>
    span <= 0 ? 0 : ((raw - bound.min) / span) * 100;

  const applyLow = (raw: number) => {
    const snapped = snapValue ? snapValue(raw, low, "min") : raw;
    const nextLow = round(
      clamp(Math.min(snapped, high), bound.min, effectiveLowMax),
    );
    const next = { min: nextLow, max: high };
    latestRef.current = next;
    dirtyRef.current = true;
    onChange(next);
  };

  const applyHigh = (raw: number) => {
    const snapped = snapValue ? snapValue(raw, high, "max") : raw;
    const nextHigh = round(clamp(Math.max(snapped, low), bound.min, bound.max));
    const next = { min: low, max: nextHigh };
    latestRef.current = next;
    dirtyRef.current = true;
    onChange(next);
  };

  const handleDragStart = () => {
    draggingRef.current = true;
    onDragStateChange?.(true);
  };

  const handleDragEnd = () => {
    if (draggingRef.current) {
      draggingRef.current = false;
      onDragStateChange?.(false);
    }
    if (dirtyRef.current) {
      dirtyRef.current = false;
      onCommit?.(latestRef.current);
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    handle: "min" | "max",
  ) => {
    if (pageStep === undefined) return;
    const current = handle === "min" ? low : high;
    let nextRaw: number | null = null;
    if (event.key === "PageUp") {
      nextRaw = current + pageStep;
    } else if (event.key === "PageDown") {
      nextRaw = current - pageStep;
    } else if (event.key === "Home") {
      nextRaw = handle === "min" ? bound.min : low;
    } else if (event.key === "End") {
      nextRaw = handle === "min" ? Math.min(effectiveLowMax, high) : bound.max;
    }
    if (nextRaw !== null) {
      event.preventDefault();
      if (handle === "min") applyLow(nextRaw);
      else applyHigh(nextRaw);
    }
  };

  const lowOnTop = low > bound.min + span / 2;
  const narrowed = low > bound.min || high < bound.max;
  const rangeText = formatRangeLabel
    ? formatRangeLabel(low, high)
    : `${formatValue(low)}${low !== high ? `–${formatValue(high)}` : ""}${unit ? ` ${unit}` : ""}`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        {showLabel && <span className="text-sm text-neutral-100">{label}</span>}
        <span
          className={`text-xs tabular-nums ${narrowed ? "text-accent-200" : "text-neutral-300"}`}
        >
          {rangeText}
        </span>
      </div>

      <div className="relative h-11 touch-none">
        <div className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-neutral-500">
          <div
            className="absolute h-full rounded-full bg-accent-400"
            style={{
              left: `${percent(low)}%`,
              right: `${100 - percent(high)}%`,
            }}
          />
        </div>
        <input
          type="range"
          min={bound.min}
          max={bound.max}
          step={step}
          value={low}
          onChange={(event) => applyLow(Number(event.target.value))}
          onPointerDown={handleDragStart}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onTouchStart={handleDragStart}
          onTouchEnd={handleDragEnd}
          onKeyDown={(event) => handleKeyDown(event, "min")}
          aria-label={`${label} minimum`}
          aria-valuetext={
            formatAriaValue ? formatAriaValue(low, "min") : formatValue(low)
          }
          className={`${SLIDER} ${lowOnTop ? "z-20" : "z-10"}`}
        />
        <input
          type="range"
          min={bound.min}
          max={bound.max}
          step={step}
          value={high}
          onChange={(event) => applyHigh(Number(event.target.value))}
          onPointerDown={handleDragStart}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onTouchStart={handleDragStart}
          onTouchEnd={handleDragEnd}
          onKeyDown={(event) => handleKeyDown(event, "max")}
          aria-label={`${label} maximum`}
          aria-valuetext={
            formatAriaValue ? formatAriaValue(high, "max") : formatValue(high)
          }
          className={`${SLIDER} ${lowOnTop ? "z-10" : "z-20"}`}
        />
      </div>
    </div>
  );
}
