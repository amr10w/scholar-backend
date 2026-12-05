import LightingGlow from "@/src/components/ui/LightingGlow/LightingGlow";

const HeroSection = () => {
  return (
    <section className="relative overflow-hidden bg-neutral-900 w-full pt-28 pb-16 sm:pt-32 sm:pb-20 lg:pt-40 lg:pb-24">
      {/* Desktop SVG waves - decorative background anchored to right */}
      <div
        className="pointer-events-none hidden lg:block absolute inset-0 w-full h-full overflow-hidden"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 1619 634"
          fill="none"
          preserveAspectRatio="xMaxYMax slice"
          className="w-full h-full opacity-90"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M1617.46 128.878C1516.36 158.093 1452.13 197.711 1444.2 301.263C1436.64 406.239 1305.61 468.16 1195.26 456.095C1084.38 444.442 1097.04 541.996 1030.71 588.714C984.866 621.004 961.401 617.652 853.473 627.539"
            stroke="#37B5AA"
            strokeWidth="8"
          />
          <path
            d="M1496.01 4.53741C1386.05 -6.10173 1274.37 113.912 1266.43 217.463C1258.88 322.44 1199.92 368.896 1089.57 356.831C978.701 345.178 911.395 395.416 904.362 499.98C886.302 564.586 831.938 615.73 724.011 625.616"
            stroke="#1D5C87"
            strokeWidth="8"
          />
          <path
            d="M1176.02 626.001C1259.93 617.928 1334.84 601.784 1392.14 526.825C1449.45 451.867 1503.28 423.325 1615.43 423.325"
            stroke="#B9F1EC"
            strokeWidth="8"
          />
          <path
            d="M1179.73 625.938L0.0134132 629.915"
            stroke="url(#paint0_linear_35_10)"
            strokeWidth="8"
          />
          <defs>
            <linearGradient
              id="paint0_linear_35_10"
              x1="0.013376"
              y1="627.926"
              x2="1179.73"
              y2="627.926"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#1F645E" />
              <stop offset="1" stopColor="#B9F1EC" />
            </linearGradient>
          </defs>
        </svg>

        <div className="absolute inset-0">
          <div className="absolute bottom-[15%] right-[14%] w-72 h-52">
            <LightingGlow variant="primary" className="blur-[150px]" />
          </div>
          <div className="absolute bottom-[30%] right-[6%] w-72 h-52">
            <LightingGlow variant="accent" className="blur-[150px]" />
          </div>
        </div>
      </div>

      {/* Mobile & Tablet glows */}
      <div
        className="pointer-events-none absolute inset-0 lg:hidden"
        aria-hidden="true"
      >
        <div className="absolute top-[25%] left-[-5%] w-40 h-20">
          <LightingGlow variant="primary" className="blur-[85px]" />
        </div>
        <div className="absolute top-[45%] right-[-5%] w-40 h-20">
          <LightingGlow variant="accent" className="blur-[85px]" />
        </div>
      </div>

      {/* Text content */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:gap-5 max-w-2xl">
          <p className="font-secondary font-medium uppercase text-accent-400 text-sm sm:text-base lg:text-lg tracking-[0.14em]">
            Scholar Nexus
          </p>

          <h1 className="font-main font-bold text-neutral-50 text-4xl sm:text-5xl lg:text-[56px] leading-[1.15] tracking-display">
            Join to Connect and Advance Research
          </h1>

          <p className="font-secondary font-normal text-neutral-200 text-base sm:text-lg lg:text-xl leading-relaxed max-w-xl">
            Bringing academia and industry together. Connect, explore projects,
            and unlock opportunities.
          </p>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
