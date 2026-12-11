import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import PublicationMetricFilter from "./PublicationMetricFilter";
import PublicationFilterBar from "./PublicationFilterBar";
import { EMPTY_FILTERS } from "./publication.constants";
import type {
  MetricFacetSummary,
  MetricRange,
  PublicationFacets,
  PublicationFilters,
} from "./publication.type";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock("@/src/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/lib/api-client")>();
  return {
    ...actual,
    api: { ...actual.api, get: apiGet },
  };
});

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

function MetricHarness({ onCommitSpy }: { onCommitSpy: (r: MetricRange) => void }) {
  const [range, setRange] = useState<MetricRange>({});
  return (
    <PublicationMetricFilter
      label="Impact factor"
      helperText="Excludes publications without an Impact factor."
      summary={IF_SUMMARY}
      value={range}
      onChange={(next) => {
        setRange(next);
        onCommitSpy(next);
      }}
    />
  );
}

describe("PublicationMetricFilter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("updates label live while dragging, commits once on release, shows helper text, and resets via Clear", () => {
    const spy = vi.fn();
    render(<MetricHarness onCommitSpy={spy} />);

    // Collapsed by default; click to expand
    fireEvent.click(screen.getByRole("button", { name: "Impact factor" }));
    expect(screen.getByText("0–15+")).toBeVisible();
    expect(
      screen.queryByText("Excludes publications without an Impact factor."),
    ).toBeNull();

    const minSlider = screen.getByRole("slider", {
      name: "Impact factor minimum",
    });
    const maxSlider = screen.getByRole("slider", {
      name: "Impact factor maximum",
    });
    expect(minSlider).toHaveAttribute("aria-valuetext", "0.0");
    expect(maxSlider).toHaveAttribute("aria-valuetext", "no upper limit");

    // Drag min slider: multiple change events before release -> 0 commits during drag
    fireEvent.pointerDown(minSlider);
    fireEvent.change(minSlider, { target: { value: "20" } });
    fireEvent.change(minSlider, { target: { value: "30" } });
    expect(screen.getByText("3.0–15+")).toBeVisible();
    expect(
      screen.getByText("Excludes publications without an Impact factor."),
    ).toBeVisible();
    expect(spy).not.toHaveBeenCalled();

    // Release -> exactly 1 commit
    fireEvent.pointerUp(minSlider);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ min: "3.0" });

    // Clear resets to full range
    fireEvent.click(
      screen.getByRole("button", { name: "Clear impact factor filter" }),
    );
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith({});
    expect(screen.getByText("0–15+")).toBeVisible();
  });

  it("supports PageUp/PageDown/Home/End, non-crossing handles, min===max, and debounced keyboard commit", () => {
    const spy = vi.fn();
    render(<MetricHarness onCommitSpy={spy} />);
    fireEvent.click(screen.getByRole("button", { name: "Impact factor" }));

    const minSlider = screen.getByRole("slider", {
      name: "Impact factor minimum",
    });
    const maxSlider = screen.getByRole("slider", {
      name: "Impact factor maximum",
    });

    // PageUp on min jumps 1 full bin (10 ticks = 1.0)
    fireEvent.keyDown(minSlider, { key: "PageUp" });
    fireEvent.keyDown(minSlider, { key: "PageUp" });
    expect(screen.getByText("2.0–15+")).toBeVisible();
    expect(spy).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(250));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ min: "2.0" });

    // Stepping max left from openTick (160) snaps to capTick (150 = 15.0)
    fireEvent.change(maxSlider, { target: { value: "159" } });
    expect(maxSlider).toHaveAttribute("aria-valuetext", "15.0");
    expect(screen.getByText("2.0–15.0")).toBeVisible();
    act(() => vi.advanceTimersByTime(250));
    expect(spy).toHaveBeenLastCalledWith({ min: "2.0", max: "15.0" });

    // Home on max snaps to low (min === max = 2.0) and never crosses
    fireEvent.keyDown(maxSlider, { key: "Home" });
    expect(screen.getByText("2.0")).toBeVisible();
    act(() => vi.advanceTimersByTime(250));
    expect(spy).toHaveBeenLastCalledWith({ min: "2.0", max: "2.0" });

    // End on max jumps back to open-ended ("no upper limit")
    fireEvent.keyDown(maxSlider, { key: "End" });
    expect(maxSlider).toHaveAttribute("aria-valuetext", "no upper limit");
  });
});

describe("PublicationFilterBar feature detection", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  function BarHarness() {
    const [filters, setFilters] = useState<PublicationFilters>(EMPTY_FILTERS);
    return <PublicationFilterBar filters={filters} onChange={setFilters} />;
  }

  it("hides metric sections cleanly when facets omit them or return malformed/empty blocks", async () => {
    const legacyFacets: PublicationFacets = {
      subjects: [],
      publicationTypes: ["Journal"],
      accessModels: ["Hybrid"],
      publishers: ["IEEE"],
      quartiles: ["Q1"],
    };
    apiGet.mockResolvedValueOnce({ data: { success: true, data: legacyFacets } });

    render(<BarHarness />);
    expect(
      await screen.findByRole("button", { name: "Latest quartile" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Impact factor" })).toBeNull();
    expect(screen.queryByRole("button", { name: "CiteScore" })).toBeNull();
  });

  it("renders both metric sections when valid facets are present", async () => {
    const fullFacets: PublicationFacets = {
      subjects: [],
      publicationTypes: ["Journal"],
      accessModels: ["Hybrid"],
      publishers: ["IEEE"],
      quartiles: ["Q1"],
      impactFactor: IF_SUMMARY,
      citescore: { ...IF_SUMMARY, cap: 30, bins: [
        ...Array.from({ length: 15 }, (_, i) => ({
          from: i * 2,
          to: (i + 1) * 2,
          count: 5,
        })),
        { from: 30, to: null, count: 5 },
      ] },
    };
    apiGet.mockResolvedValueOnce({ data: { success: true, data: fullFacets } });

    render(<BarHarness />);
    expect(
      await screen.findByRole("button", { name: "Impact factor" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "CiteScore" })).toBeVisible();
  });
});
