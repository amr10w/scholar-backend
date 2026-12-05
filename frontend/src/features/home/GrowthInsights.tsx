import LightingGlow from "@/src/components/ui/LightingGlow/LightingGlow";
import StatCounter from "./StatCounter";

interface StatItem {
  value: string | null;
  label: string;
}

interface GrowthInsightsProps {
  stats: StatItem[];
}

const GrowthInsights = ({ stats }: GrowthInsightsProps) => {
  return (
    <section className="relative w-full px-5 sm:px-8 my-8 lg:my-12 flex justify-center">
      {/* Glow */}
      <div
        className="hidden lg:block absolute left-1/4 top-1/2 -translate-y-1/2 w-72 h-50 pointer-events-none"
        aria-hidden="true"
      >
        <LightingGlow variant="primary" className="blur-[150px]" />
      </div>

      {/* Card */}
      <div className="relative bg-brand-gradient z-10 backdrop-blur-[10px] rounded-3xl flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-12 px-6 py-8 sm:px-10 lg:py-7 w-full max-w-4xl">
        {/* Left block */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left shrink-0">
          <span className="font-secondary font-bold tracking-[0.10em] uppercase text-accent-400 text-sm sm:text-base lg:text-lg">
            Powered By Innovation
          </span>
          <h2 className="font-main font-semibold tracking-[0.05em] capitalize text-neutral-50 text-h2 lg:text-h1-sm">
            Growth Insights
          </h2>
        </div>

        {/* Stats */}
        <div className="flex flex-wrap items-center justify-around sm:justify-center gap-6 sm:gap-10 w-full lg:w-auto">
          {stats.map((stat, index) => (
            <StatCounter
              key={`${index}-${stat.label}`}
              value={stat.value}
              label={stat.label}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default GrowthInsights;
