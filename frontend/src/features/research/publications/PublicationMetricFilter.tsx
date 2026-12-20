"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FacetOptionsSkeleton from "@/src/components/ui/FacetOptionsSkeleton/FacetOptionsSkeleton";
import FilterAccordion from "@/src/components/ui/FilterAccordion/FilterAccordion";
import RangeField, {
  type RangeValue,
} from "@/src/components/ui/RangeField/RangeField";
import RangeHistogram from "../RangeHistogram";
import {
  buildMetricSliderModel,
  formatMetricAriaValue,
  formatMetricRangeLabel,
  isMetricBinSelected,
  paramToTick,
  snapMetricTick,
  ticksToMetricRange,
} from "./metricRange.utils";
import type { MetricFacetSummary, MetricRange } from "./publication.type";

const KEYBOARD_COMMIT_DEBOUNCE_MS = 250;

interface PublicationMetricFilterProps {
  label: string;
  helperText: string;
  summary: MetricFacetSummary;
  value: MetricRange;
  loading?: boolean;
  onChange: (range: MetricRange) => void;
}

export default function PublicationMetricFilter({
  label,
  helperText,
  summary,
  value,
  loading = false,
  onChange,
}: PublicationMetricFilterProps) {
  const model = useMemo(() => buildMetricSliderModel(summary), [summary]);

  const committedLow = paramToTick(model, value.min, "min");
  const committedHigh = paramToTick(model, value.max, "max");
  const committedKey = `${committedLow}:${committedHigh}`;

  const [draftState, setDraftState] = useState<{
    baseKey: string;
    min: number;
    max: number;
  } | null>(null);

  const draggingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearPendingTimer, []);

  const activeDraft =
    draftState && draftState.baseKey === committedKey ? draftState : null;
  const lowTick = activeDraft ? activeDraft.min : committedLow;
  const highTick = activeDraft ? activeDraft.max : committedHigh;

  const commitTicks = (nextLow: number, nextHigh: number) => {
    clearPendingTimer();
    const nextRange = ticksToMetricRange(model, nextLow, nextHigh);
    if (nextRange.min !== value.min || nextRange.max !== value.max) {
      onChange(nextRange);
    }
  };

  const handleChange = (next: RangeValue) => {
    const nextLow = next.min ?? 0;
    const nextHigh = next.max ?? model.openTick;
    setDraftState({ baseKey: committedKey, min: nextLow, max: nextHigh });

    if (!draggingRef.current) {
      clearPendingTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        commitTicks(nextLow, nextHigh);
      }, KEYBOARD_COMMIT_DEBOUNCE_MS);
    }
  };

  const handleCommit = (next: RangeValue) => {
    const nextLow = next.min ?? lowTick;
    const nextHigh = next.max ?? highTick;
    commitTicks(nextLow, nextHigh);
  };

  const handleDragStateChange = (dragging: boolean) => {
    draggingRef.current = dragging;
    if (dragging) {
      clearPendingTimer();
    }
  };

  const handleClear = () => {
    clearPendingTimer();
    setDraftState(null);
    if (value.min !== undefined || value.max !== undefined) {
      onChange({});
    }
  };

  const isCommittedActive = value.min !== undefined || value.max !== undefined;
  const isNarrowed = lowTick > 0 || highTick < model.openTick;

  const bars = useMemo(
    () =>
      summary.bins.map((bin, index) => {
        const rangeTitle =
          bin.to === null ? `${bin.from}+` : `${bin.from}–${bin.to}`;
        return {
          key: rangeTitle,
          count: bin.count,
          selected: isMetricBinSelected(model, index, lowTick, highTick),
          title: `${rangeTitle}: ${bin.count.toLocaleString("en")} publication${bin.count === 1 ? "" : "s"}`,
        };
      }),
    [summary.bins, model, lowTick, highTick],
  );

  if (loading) {
    return (
      <FilterAccordion
        label={label}
        activeCount={isCommittedActive ? 1 : 0}
        onClear={handleClear}
      >
        <FacetOptionsSkeleton rows={3} />
      </FilterAccordion>
    );
  }

  return (
    <FilterAccordion
      label={label}
      activeCount={isCommittedActive ? 1 : 0}
      onClear={handleClear}
    >
      <RangeHistogram decorative bars={bars} />
      <RangeField
        label={label}
        showLabel={false}
        bound={{ min: 0, max: model.openTick }}
        lowMax={model.capTick}
        value={{ min: lowTick, max: highTick }}
        step={1}
        pageStep={model.stepsPerBin}
        snapValue={(raw, prev, handle) =>
          snapMetricTick(model, raw, prev, handle)
        }
        formatRangeLabel={(low, high) =>
          formatMetricRangeLabel(model, low, high)
        }
        formatAriaValue={(tick, handle) =>
          formatMetricAriaValue(model, tick, handle)
        }
        onChange={handleChange}
        onCommit={handleCommit}
        onDragStateChange={handleDragStateChange}
      />
      {isNarrowed && <p className="text-xs text-neutral-300">{helperText}</p>}
    </FilterAccordion>
  );
}
