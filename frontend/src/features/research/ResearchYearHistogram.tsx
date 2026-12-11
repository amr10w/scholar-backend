import RangeHistogram from "./RangeHistogram";
import type { YearCatalog, YearCount, YearRange } from "./researchYears.api";

export default function ResearchYearHistogram({
  counts,
  range,
  catalog,
}: {
  counts: YearCount[];
  range: YearRange;
  catalog: YearCatalog;
}) {
  if (!counts.length) return null;
  const record = catalog === "papers" ? "paper" : "project";

  return (
    <RangeHistogram
      ariaLabel={catalog === "papers" ? "Papers by year" : "Projects by year"}
      borderClassName="border-gray-400/70"
      selectedClassName="bg-emerald-400"
      unselectedClassName="bg-emerald-700"
      bars={counts.map(({ year, count }) => {
        const selected =
          !range || (year >= range.fromYear && year <= range.toYear);
        const title = `${year}: ${count.toLocaleString("en")} ${record}${count === 1 ? "" : "s"}`;
        return {
          key: year,
          count,
          selected,
          title,
          ariaLabel: range
            ? `${title}, ${selected ? "in range" : "outside range"}`
            : title,
        };
      })}
    />
  );
}
