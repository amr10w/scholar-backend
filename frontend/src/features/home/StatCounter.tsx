"use client";

import useCountUp from "@/src/hooks/useCountUp";

interface StatCounterProps {
  value: string | null;
  label: string;
}

export default function StatCounter({
  value,
  label,
}: Readonly<StatCounterProps>) {
  const display = useCountUp(value);

  return (
    <div className="flex flex-col items-center gap-1.5 min-w-24 sm:min-w-32">
      <span className="font-[kanit] font-bold tracking-[0.05em] capitalize text-white text-[28px] sm:text-[32px] lg:text-[40px] leading-tight">
        {display}
      </span>
      <span className="font-[kanit] font-medium tracking-[0.05em] capitalize text-neutral-100 text-base sm:text-[20px] lg:text-[22px] leading-snug text-center">
        {label}
      </span>
    </div>
  );
}
