export interface RangeHistogramBar {
  key: string | number;
  count: number;
  selected: boolean;
  title: string;
  ariaLabel?: string;
}

interface RangeHistogramProps {
  bars: RangeHistogramBar[];
  ariaLabel?: string;
  decorative?: boolean;
  borderClassName?: string;
  selectedClassName?: string;
  unselectedClassName?: string;
}

export default function RangeHistogram({
  bars,
  ariaLabel,
  decorative = false,
  borderClassName = "border-neutral-500/70",
  selectedClassName = "bg-accent-400",
  unselectedClassName = "bg-accent-700",
}: RangeHistogramProps) {
  if (!bars.length) return null;
  const peak = bars.reduce((max, { count }) => Math.max(max, count), 1);

  return (
    <ul
      aria-label={decorative ? undefined : ariaLabel}
      aria-hidden={decorative ? true : undefined}
      className={`box-content flex h-13 items-end border-b ${borderClassName} px-1`}
      style={{ columnGap: `min(2px, ${40 / bars.length}%)` }}
    >
      {bars.map(({ key, count, selected, title, ariaLabel: itemAriaLabel }) => (
        <li
          key={key}
          title={title}
          aria-label={decorative ? undefined : (itemAriaLabel ?? title)}
          className={`min-w-0 flex-1 rounded-t-sm ${selected ? selectedClassName : unselectedClassName}`}
          style={{ height: `max(1px, ${(count / peak) * 100}%)` }}
        />
      ))}
    </ul>
  );
}
