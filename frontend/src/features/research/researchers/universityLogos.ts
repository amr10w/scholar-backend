import type { StaticImageData } from "next/image";
import ainShamsLogo from "@/public/images/universities/ain-shams.webp";
import alexandriaLogo from "@/public/images/universities/alexandria.webp";
import arabAcademyLogo from "@/public/images/universities/arab-academy.webp";
import assiutLogo from "@/public/images/universities/assiut.webp";
import aswanLogo from "@/public/images/universities/aswan.webp";
import aucLogo from "@/public/images/universities/auc.webp";
import benhaLogo from "@/public/images/universities/benha.webp";
import beniSuefLogo from "@/public/images/universities/beni-suef.webp";
import bueLogo from "@/public/images/universities/bue.webp";
import cairoLogo from "@/public/images/universities/cairo.webp";
import damanhourLogo from "@/public/images/universities/damanhour.webp";
import damiettaLogo from "@/public/images/universities/damietta.webp";
import eJustLogo from "@/public/images/universities/e-just.webp";
import euiLogo from "@/public/images/universities/eui.webp";
import fayoumLogo from "@/public/images/universities/fayoum.webp";
import futureLogo from "@/public/images/universities/future.webp";
import galalaLogo from "@/public/images/universities/galala.webp";
import gucLogo from "@/public/images/universities/guc.webp";
import kafrElSheikhLogo from "@/public/images/universities/kafr-el-sheikh.webp";
import mansouraLogo from "@/public/images/universities/mansoura.webp";
import menoufiaLogo from "@/public/images/universities/menoufia.webp";
import miniaLogo from "@/public/images/universities/minia.webp";
import msaLogo from "@/public/images/universities/msa.webp";
import nileLogo from "@/public/images/universities/nile.webp";
import northSinaiLogo from "@/public/images/universities/north-sinai.webp";
import portSaidLogo from "@/public/images/universities/port-said.webp";
import sohagLogo from "@/public/images/universities/sohag.webp";
import sphinxLogo from "@/public/images/universities/sphinx.webp";
import suezLogo from "@/public/images/universities/suez.webp";
import tantaLogo from "@/public/images/universities/tanta.webp";
import zagazigLogo from "@/public/images/universities/zagazig.webp";
import zewailLogo from "@/public/images/universities/zewail.webp";

export type UniversityLogoId =
  | "ain-shams"
  | "alexandria"
  | "arab-academy"
  | "assiut"
  | "aswan"
  | "auc"
  | "benha"
  | "beni-suef"
  | "bue"
  | "cairo"
  | "damanhour"
  | "damietta"
  | "e-just"
  | "eui"
  | "fayoum"
  | "future"
  | "guc"
  | "galala"
  | "kafr-el-sheikh"
  | "msa"
  | "mansoura"
  | "menoufia"
  | "minia"
  | "nile"
  | "north-sinai"
  | "port-said"
  | "sohag"
  | "sphinx"
  | "suez"
  | "tanta"
  | "zagazig"
  | "zewail";

export interface UniversityLogoAsset {
  id: UniversityLogoId;
  displayName: string;
  image: StaticImageData;
  width: number;
  height: number;
}

export const UNIVERSITY_LOGOS: Record<UniversityLogoId, UniversityLogoAsset> = {
  "ain-shams": {
    id: "ain-shams",
    displayName: "Ain Shams University",
    image: ainShamsLogo,
    width: 256,
    height: 213,
  },
  alexandria: {
    id: "alexandria",
    displayName: "Alexandria University",
    image: alexandriaLogo,
    width: 256,
    height: 54,
  },
  "arab-academy": {
    id: "arab-academy",
    displayName: "Arab Academy for Science, Technology and Maritime Transport",
    image: arabAcademyLogo,
    width: 256,
    height: 247,
  },
  assiut: {
    id: "assiut",
    displayName: "Assiut University",
    image: assiutLogo,
    width: 182,
    height: 256,
  },
  aswan: {
    id: "aswan",
    displayName: "Aswan University",
    image: aswanLogo,
    width: 256,
    height: 161,
  },
  auc: {
    id: "auc",
    displayName: "The American University in Cairo",
    image: aucLogo,
    width: 256,
    height: 47,
  },
  benha: {
    id: "benha",
    displayName: "Benha University",
    image: benhaLogo,
    width: 256,
    height: 199,
  },
  "beni-suef": {
    id: "beni-suef",
    displayName: "Beni-Suef University",
    image: beniSuefLogo,
    width: 256,
    height: 72,
  },
  bue: {
    id: "bue",
    displayName: "The British University in Egypt",
    image: bueLogo,
    width: 256,
    height: 106,
  },
  cairo: {
    id: "cairo",
    displayName: "Cairo University",
    image: cairoLogo,
    width: 256,
    height: 65,
  },
  damanhour: {
    id: "damanhour",
    displayName: "Damanhour University",
    image: damanhourLogo,
    width: 256,
    height: 49,
  },
  damietta: {
    id: "damietta",
    displayName: "Damietta University",
    image: damiettaLogo,
    width: 256,
    height: 203,
  },
  "e-just": {
    id: "e-just",
    displayName: "Egypt-Japan University of Science and Technology",
    image: eJustLogo,
    width: 256,
    height: 128,
  },
  eui: {
    id: "eui",
    displayName: "Egypt University of Informatics",
    image: euiLogo,
    width: 256,
    height: 95,
  },
  fayoum: {
    id: "fayoum",
    displayName: "Fayoum University",
    image: fayoumLogo,
    width: 256,
    height: 97,
  },
  future: {
    id: "future",
    displayName: "Future University in Egypt",
    image: futureLogo,
    width: 256,
    height: 101,
  },
  guc: {
    id: "guc",
    displayName: "German University in Cairo",
    image: gucLogo,
    width: 256,
    height: 125,
  },
  galala: {
    id: "galala",
    displayName: "Galala University",
    image: galalaLogo,
    width: 256,
    height: 126,
  },
  "kafr-el-sheikh": {
    id: "kafr-el-sheikh",
    displayName: "Kafr El Sheikh University",
    image: kafrElSheikhLogo,
    width: 226,
    height: 256,
  },
  msa: {
    id: "msa",
    displayName: "October University for Modern Sciences and Arts",
    image: msaLogo,
    width: 256,
    height: 64,
  },
  mansoura: {
    id: "mansoura",
    displayName: "Mansoura University",
    image: mansouraLogo,
    width: 256,
    height: 85,
  },
  menoufia: {
    id: "menoufia",
    displayName: "Menoufia University",
    image: menoufiaLogo,
    width: 256,
    height: 102,
  },
  minia: {
    id: "minia",
    displayName: "Minia University",
    image: miniaLogo,
    width: 256,
    height: 256,
  },
  nile: {
    id: "nile",
    displayName: "Nile University",
    image: nileLogo,
    width: 256,
    height: 246,
  },
  "north-sinai": {
    id: "north-sinai",
    displayName: "Sinai University",
    image: northSinaiLogo,
    width: 256,
    height: 178,
  },
  "port-said": {
    id: "port-said",
    displayName: "Port Said University",
    image: portSaidLogo,
    width: 256,
    height: 47,
  },
  sohag: {
    id: "sohag",
    displayName: "Sohag University",
    image: sohagLogo,
    width: 204,
    height: 256,
  },
  sphinx: {
    id: "sphinx",
    displayName: "Sphinx University",
    image: sphinxLogo,
    width: 256,
    height: 80,
  },
  suez: {
    id: "suez",
    displayName: "Suez University",
    image: suezLogo,
    width: 256,
    height: 232,
  },
  tanta: {
    id: "tanta",
    displayName: "Tanta University",
    image: tantaLogo,
    width: 256,
    height: 85,
  },
  zagazig: {
    id: "zagazig",
    displayName: "Zagazig University",
    image: zagazigLogo,
    width: 235,
    height: 256,
  },
  zewail: {
    id: "zewail",
    displayName: "Zewail City of Science and Technology",
    image: zewailLogo,
    width: 256,
    height: 195,
  },
};

/** Normalizes a university name for exact matching against known aliases. */
export function normalizeUniversityName(raw: string | null | undefined): string {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the\s+/, "")
    .replace(/\s+/g, " ");
}

/** Normalized university name/alias → logo ID. */
export const UNIVERSITY_LOGO_ALIASES: ReadonlyMap<string, UniversityLogoId> =
  new Map<string, UniversityLogoId>([
    ["ain shams", "ain-shams"],
    ["ain shams university", "ain-shams"],

    ["alexandria", "alexandria"],
    ["alexandria university", "alexandria"],

    ["arab academy", "arab-academy"],
    [
      "arab academy for science technology and maritime transport",
      "arab-academy",
    ],
    [
      "arab academy for science and technology and maritime transport",
      "arab-academy",
    ],
    ["aastmt", "arab-academy"],

    ["assiut", "assiut"],
    ["assiut university", "assiut"],
    ["assuit", "assiut"],
    ["assuit university", "assiut"],
    ["asyut university", "assiut"],

    ["aswan", "aswan"],
    ["aswan university", "aswan"],

    ["auc", "auc"],
    ["american university in cairo", "auc"],

    ["benha", "benha"],
    ["benha university", "benha"],

    ["beni suef", "beni-suef"],
    ["beni suef university", "beni-suef"],

    ["bue", "bue"],
    ["british university in egypt", "bue"],

    ["cairo", "cairo"],
    ["cairo university", "cairo"],

    ["damanhour", "damanhour"],
    ["damanhour university", "damanhour"],
    ["damanhur university", "damanhour"],

    ["damietta", "damietta"],
    ["damietta university", "damietta"],

    ["e just", "e-just"],
    ["ejust", "e-just"],
    ["egypt japan university of science and technology", "e-just"],

    ["eui", "eui"],
    ["egypt university of informatics", "eui"],

    ["fayoum", "fayoum"],
    ["fayoum university", "fayoum"],
    ["fayum university", "fayoum"],

    ["future", "future"],
    ["future university", "future"],
    ["future university in egypt", "future"],
    ["fue", "future"],

    ["guc", "guc"],
    ["german university in cairo", "guc"],

    ["galala", "galala"],
    ["galala university", "galala"],

    ["kafr el sheikh", "kafr-el-sheikh"],
    ["kafr el sheikh university", "kafr-el-sheikh"],
    ["kafr elsheikh", "kafr-el-sheikh"],
    ["kafr elsheikh university", "kafr-el-sheikh"],

    ["msa", "msa"],
    ["msa university", "msa"],
    ["modern sciences and arts", "msa"],
    ["modern sciences and arts university", "msa"],
    ["october university for modern sciences and arts", "msa"],

    ["mansoura", "mansoura"],
    ["mansoura university", "mansoura"],

    ["menoufia", "menoufia"],
    ["menoufia university", "menoufia"],
    ["menofia", "menoufia"],
    ["menofia university", "menoufia"],
    ["minufiya university", "menoufia"],

    ["minia", "minia"],
    ["minia university", "minia"],
    ["minya", "minia"],
    ["minya university", "minia"],

    ["nile", "nile"],
    ["nile university", "nile"],

    ["north sinai", "north-sinai"],
    ["north sinai university", "north-sinai"],
    ["sinai university", "north-sinai"],

    ["port said", "port-said"],
    ["port said university", "port-said"],
    ["psu", "port-said"],

    ["sohag", "sohag"],
    ["sohag university", "sohag"],
    ["suhag", "sohag"],

    ["sphinx", "sphinx"],
    ["sphinx university", "sphinx"],

    ["suez", "suez"],
    ["suez university", "suez"],

    ["tanta", "tanta"],
    ["tanta university", "tanta"],

    ["zagazig", "zagazig"],
    ["zagazig university", "zagazig"],

    ["zewail", "zewail"],
    ["zewail city", "zewail"],
    ["zewail city of science and technology", "zewail"],
    ["zewail city of science technology and innovation", "zewail"],
  ]);

/** Resolves a university name to its logo asset, or null when unmapped. */
export function getUniversityLogo(
  university: string | null | undefined,
): UniversityLogoAsset | null {
  const normalized = normalizeUniversityName(university);
  if (!normalized) return null;
  const logoId = UNIVERSITY_LOGO_ALIASES.get(normalized);
  return logoId ? UNIVERSITY_LOGOS[logoId] : null;
}
