import type { FC, ReactNode } from "react";

export interface StatItem {
  label: string;
  value: string | number;
}

export interface HubInfoCardProps {
  title: string;
  description: string;
  icon?: ReactNode;
  stats?: StatItem[];
}

const HubInfoCard: FC<HubInfoCardProps> = ({
  title,
  description,
  icon,
  stats,
}) => (
  <div className="relative z-0 flex w-full flex-col gap-5 rounded-3xl bg-overlay/10 px-4.5 py-3.5 md:flex-row">
    <div className="w-2 shrink-0 rounded-full bg-primary-200" />
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2.5 text-3xl font-bold text-primary-200 md:text-2xl">
          {icon}
          {title}
        </h2>
        <p className="text-lg font-normal text-neutral-50">{description}</p>
      </div>

      {stats && (
        <div className="flex flex-col items-start gap-6 rounded-xl bg-overlay/10 px-2.5 md:flex-row md:items-center">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-center gap-1 p-1.5">
              <span className="text-2xl font-bold text-primary-300">
                {stat.value}
              </span>
              <span className="text-subtext font-medium text-foreground">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);

export default HubInfoCard;
