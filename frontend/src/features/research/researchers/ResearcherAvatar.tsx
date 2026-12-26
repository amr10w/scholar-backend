"use client";

import { useState } from "react";
import Image from "next/image";
import { getUniversityLogo, type UniversityLogoId } from "./universityLogos";
import { avatarTone } from "./researcher.utils";

interface ResearcherAvatarProps {
  id: number;
  initials: string;
  university?: string | null;
  size?: "sm" | "lg";
}

const SIZES = {
  sm: "size-10 text-sm",
  lg: "size-18 md:size-22 text-2xl md:text-3xl",
} as const;

const LOGO_SIZES = {
  sm: "h-8 max-w-32 px-2 py-1",
  lg: "h-18 md:h-22 max-w-44 md:max-w-56 px-3 py-2",
} as const;

const LOGO_IMAGE_SIZES = {
  sm: "h-6",
  lg: "h-11 md:h-14",
} as const;

const ResearcherAvatar = ({
  id,
  initials,
  university,
  size = "sm",
}: ResearcherAvatarProps) => {
  const logo = getUniversityLogo(university);
  const [failedLogoId, setFailedLogoId] = useState<UniversityLogoId | null>(
    null,
  );

  if (logo && failedLogoId !== logo.id) {
    return (
      <span
        aria-hidden="true"
        className={`${LOGO_SIZES[size]} inline-flex shrink-0 items-center justify-center rounded-lg border border-neutral-500/50 bg-white-surface`}
      >
        <Image
          src={logo.image}
          alt=""
          width={logo.width}
          height={logo.height}
          unoptimized
          className={`${LOGO_IMAGE_SIZES[size]} w-auto max-w-full object-contain`}
          onError={() => setFailedLogoId(logo.id)}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${SIZES[size]} ${avatarTone(id)} shrink-0 rounded-full flex items-center justify-center font-bold text-neutral-50 tracking-normal`}
    >
      {initials}
    </span>
  );
};

export default ResearcherAvatar;
