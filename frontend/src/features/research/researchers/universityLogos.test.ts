import { describe, expect, it } from "vitest";
import {
  getUniversityLogo,
  normalizeUniversityName,
  UNIVERSITY_LOGOS,
} from "./universityLogos";

describe("getUniversityLogo", () => {
  it("matches short DB names and full university names", () => {
    expect(getUniversityLogo("AUC")?.id).toBe("auc");
    expect(getUniversityLogo("American University in Cairo")?.id).toBe("auc");
    expect(getUniversityLogo("The American University in Cairo")?.id).toBe("auc");
    expect(getUniversityLogo("Ain Shams")?.id).toBe("ain-shams");
    expect(getUniversityLogo("Ain Shams University")?.id).toBe("ain-shams");
    expect(getUniversityLogo("E-JUST")?.id).toBe("e-just");
    expect(getUniversityLogo("Beni-Suef")?.id).toBe("beni-suef");
    expect(getUniversityLogo("Kafr El Sheikh")?.id).toBe("kafr-el-sheikh");
    expect(getUniversityLogo("North Sinai")?.id).toBe("north-sinai");
  });

  it("returns null for unknown or missing institutions", () => {
    expect(getUniversityLogo("Sample University")).toBeNull();
    expect(getUniversityLogo("Unknown")).toBeNull();
    expect(getUniversityLogo(null)).toBeNull();
    expect(getUniversityLogo("")).toBeNull();
  });

  it("normalizes punctuation, case and leading articles", () => {
    expect(normalizeUniversityName("  The American University in Cairo ")).toBe(
      "american university in cairo",
    );
    expect(normalizeUniversityName("Egypt-Japan University of Science & Technology")).toBe(
      "egypt japan university of science and technology",
    );
  });

  it("has a logo asset for every ID", () => {
    for (const logo of Object.values(UNIVERSITY_LOGOS)) {
      expect(logo.image).toBeTruthy();
      expect(logo.displayName.length).toBeGreaterThan(0);
    }
  });
});
