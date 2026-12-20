export default function FacetOptionsSkeleton({
  rows = 4,
}: {
  rows?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex flex-col gap-2"
    >
      <span className="sr-only">Loading options…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="h-7 rounded-lg bg-overlay/10 motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}
