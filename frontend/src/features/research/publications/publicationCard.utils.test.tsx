import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import PublicationCard from "./PublicationCard";
import PublisherLogo from "./PublisherLogo";
import type { LicenseType, Publication, Publisher } from "./publication.type";
import {
  getAccessModelIcon,
  getVisiblePublicationCardMetrics,
  PUBLICATION_CARD_METRIC_PRIORITY,
  type PublicationCardMetricKey,
} from "./publicationCard.utils";
import {
  getPublisherLogo,
  normalizePublisherName,
  PUBLISHER_LOGOS,
} from "./publisherLogos";

function makePublication(overrides: Partial<Publication> = {}): Publication {
  return {
    id: 1,
    subCategoryId: 1,
    acronym: "TEST",
    publisher: "IEEE",
    publicationType: "Journal",
    title: "Test Academic Journal",
    issn: null,
    eissn: null,
    issnCdrom: null,
    URL: "https://example.org/journal",
    yearLunched: 2020,
    launchYear: 2020,
    openAccessType: "Hybrid",
    specificFocusScope: null,
    workflow: "standard",
    licenseType: null,
    journalScope: null,
    imprint: null,
    subBucket: null,
    subCategory: {
      id: 1,
      domainId: 1,
      name: "Information Theory",
      domain: { id: 1, name: "Communications & Networking" },
    },
    yearlyMetrics: [],
    pricings: [],
    editorialStats: [],
    ...overrides,
  };
}

const DISPLAY_ORDER: readonly PublicationCardMetricKey[] = [
  "impactFactor",
  "citescore",
  "articleFee",
  "license",
  "firstDecision",
  "acceptanceRate",
];

function buildPublicationForMask(mask: number): Publication {
  const has = (bit: number) => Boolean(mask & (1 << bit));
  return makePublication({
    licenseType: has(3) ? "CC_BY" : null,
    yearlyMetrics:
      has(0) || has(1)
        ? [
            {
              id: 10,
              publicationId: 1,
              metricYear: 2026,
              indexingService: "SCIE",
              impactFactor: has(0) ? "4.5" : null,
              impactFactor5yr: null,
              quartile: "Q1",
              jci: null,
              sjr: null,
              h5Index: null,
              eigenfactor: null,
              articleInfluenceScore: null,
              citescore: has(1) ? "7.2" : null,
              totalCitations: 0,
              articleDownloads: 0,
            },
          ]
        : [],
    pricings: has(2)
      ? [
          {
            id: 20,
            publicationId: 1,
            pricingYear: 2026,
            currency: "USD",
            cost: "2500",
            isSubscription: false,
          },
        ]
      : [],
    editorialStats:
      has(4) || has(5)
        ? [
            {
              id: 30,
              publicationId: 1,
              submissionToFirstDecision: has(4) ? "28" : null,
              submissionToReviewDecision: null,
              submissionToAcceptance: null,
              acceptanceToPublication: null,
              acceptanceRate: has(5) ? "18.5" : null,
            },
          ]
        : [],
  });
}

describe("getVisiblePublicationCardMetrics — all 64 combinations & boundaries", () => {
  it("always returns an even count (0, 2, 4, or 6), drops lowest-priority on odd counts, and preserves display order across all 64 subsets", () => {
    for (let mask = 0; mask < 64; mask++) {
      const presentKeys = DISPLAY_ORDER.filter((_, idx) =>
        Boolean(mask & (1 << idx)),
      );
      const result = getVisiblePublicationCardMetrics(
        buildPublicationForMask(mask),
      );
      const resultKeys = result.map((m) => m.key);

      // Even count always (0, 2, 4, or 6)
      expect(result.length % 2).toBe(0);
      expect([0, 2, 4, 6]).toContain(result.length);

      if (presentKeys.length % 2 === 0) {
        expect(resultKeys).toEqual(presentKeys);
      } else {
        // Exactly one dropped: the lowest-priority key among presentKeys
        expect(result.length).toBe(presentKeys.length - 1);
        const lowestKey = [...presentKeys].sort(
          (a, b) =>
            PUBLICATION_CARD_METRIC_PRIORITY.indexOf(b) -
            PUBLICATION_CARD_METRIC_PRIORITY.indexOf(a),
        )[0];
        const expected = presentKeys.filter((k) => k !== lowestKey);
        expect(resultKeys).toEqual(expected);
      }

      // Display order preserved strictly
      const orderIndices = resultKeys.map((k) => DISPLAY_ORDER.indexOf(k));
      expect(orderIndices).toEqual([...orderIndices].sort((a, b) => a - b));
    }
  });

  it("treats numeric 0 and '0' as real values", () => {
    const pub = makePublication({
      yearlyMetrics: [
        {
          id: 1,
          publicationId: 1,
          metricYear: 2026,
          indexingService: null,
          impactFactor: "0",
          impactFactor5yr: null,
          quartile: null,
          jci: null,
          sjr: null,
          h5Index: null,
          eigenfactor: null,
          articleInfluenceScore: null,
          citescore: 0 as unknown as string,
          totalCitations: 0,
          articleDownloads: 0,
        },
      ],
      pricings: [
        {
          id: 2,
          publicationId: 1,
          pricingYear: 2026,
          currency: "USD",
          cost: "0",
          isSubscription: false,
        },
      ],
      editorialStats: [
        {
          id: 3,
          publicationId: 1,
          submissionToFirstDecision: "0",
          submissionToReviewDecision: null,
          submissionToAcceptance: null,
          acceptanceToPublication: null,
          acceptanceRate: "0",
        },
      ],
      licenseType: "CC_BY",
    });

    const visible = getVisiblePublicationCardMetrics(pub);
    expect(visible).toEqual([
      { key: "impactFactor", label: "Impact factor", value: "0" },
      { key: "citescore", label: "CiteScore", value: "0" },
      { key: "articleFee", label: "Article fee", value: "$0" },
      { key: "license", label: "License", value: "CC BY" },
      { key: "firstDecision", label: "First decision", value: "0 wks" },
      { key: "acceptanceRate", label: "Acceptance rate", value: "0%" },
    ]);
  });

  it("treats empty text, whitespace, null, undefined, NaN, and placeholder strings as missing", () => {
    const placeholders = [
      "",
      "   ",
      "NaN",
      "Infinity",
      "—",
      "-",
      "N/A",
      "na",
      "Unknown",
      "none",
      "null",
      "not-a-number",
    ];

    for (const bad of placeholders) {
      const pub = makePublication({
        licenseType: bad as LicenseType,
        yearlyMetrics: [
          {
            id: 1,
            publicationId: 1,
            metricYear: 2026,
            indexingService: null,
            impactFactor: bad,
            impactFactor5yr: null,
            quartile: null,
            jci: null,
            sjr: null,
            h5Index: null,
            eigenfactor: null,
            articleInfluenceScore: null,
            citescore: bad,
            totalCitations: 0,
            articleDownloads: 0,
          },
        ],
        pricings: [
          {
            id: 2,
            publicationId: 1,
            pricingYear: 2026,
            currency: "USD",
            cost: bad,
            isSubscription: false,
          },
        ],
        editorialStats: [
          {
            id: 3,
            publicationId: 1,
            submissionToFirstDecision: bad,
            submissionToReviewDecision: null,
            submissionToAcceptance: null,
            acceptanceToPublication: null,
            acceptanceRate: bad,
          },
        ],
      });

      expect(getVisiblePublicationCardMetrics(pub)).toEqual([]);
    }

    const nanPub = makePublication({
      yearlyMetrics: [
        {
          id: 1,
          publicationId: 1,
          metricYear: 2026,
          indexingService: null,
          impactFactor: Number.NaN as unknown as string,
          impactFactor5yr: null,
          quartile: null,
          jci: null,
          sjr: null,
          h5Index: null,
          eigenfactor: null,
          articleInfluenceScore: null,
          citescore: null,
          totalCitations: 0,
          articleDownloads: 0,
        },
      ],
    });
    expect(getVisiblePublicationCardMetrics(nanPub)).toEqual([]);
  });
});

describe("getAccessModelIcon — exact values and edge cases", () => {
  it("maps Diamond, Full, and Golden Open Access to unlock ('Open access')", () => {
    for (const value of [
      "Diamond_Open_Access",
      "Diamond Open Access",
      "diamond open access",
      "Full_Open_Access",
      "Full Open Access",
      "  FULL_OPEN_ACCESS  ",
      "Golden_Open_Access",
      "Golden Open Access",
      "golden-open-access",
    ]) {
      expect(getAccessModelIcon(value)).toEqual({
        kind: "unlock",
        label: "Open access",
      });
    }
  });

  it("maps Subscriber Based Access to lock ('Subscription required')", () => {
    for (const value of [
      "Subscriber_Based_Access",
      "Subscriber Based Access",
      "subscriber based access",
      "SUBSCRIBER-BASED-ACCESS",
    ]) {
      expect(getAccessModelIcon(value)).toEqual({
        kind: "lock",
        label: "Subscription required",
      });
    }
  });

  it("returns null for Hybrid, missing, unsupported enum values, and unknown strings", () => {
    for (const value of [
      "Hybrid",
      "hybrid",
      "Hybrid Open Access",
      "Green_Open_Access",
      "Bronze_Open_Access",
      "Open Access",
      "Subscription",
      "",
      "   ",
      null,
      undefined,
    ]) {
      expect(getAccessModelIcon(value)).toBeNull();
    }
  });
});

describe("getPublisherLogo — all 12 publishers, aliases, and negative cases", () => {
  it("normalizes accents, case, '&' vs 'and', punctuation, and corporate suffixes without stripping 'aps'", () => {
    expect(normalizePublisherName("Elsevier B.V.")).toBe("elsevier");
    expect(normalizePublisherName("Elsévier Ltd.")).toBe("elsevier");
    expect(normalizePublisherName("Taylor & Francis Group, LLC")).toBe(
      "taylor and francis group",
    );
    expect(normalizePublisherName("APS")).toBe("aps");
    expect(
      normalizePublisherName(
        "Institute of Electrical and Electronics Engineers, Inc.",
      ),
    ).toBe("institute of electrical and electronics engineers");
  });

  it("maps all 12 canonical names, Prisma enum forms, and real aliases to the right logo", () => {
    const cases: [string, keyof typeof PUBLISHER_LOGOS][] = [
      ["IEEE", "ieee"],
      ["Institute of Electrical and Electronics Engineers", "ieee"],
      ["Institute of Electrical and Electronics Engineers, Inc.", "ieee"],
      ["APS", "aps"],
      ["American Physical Society", "aps"],
      ["RoyalSociety", "royal-society"],
      ["Royal Society", "royal-society"],
      ["The Royal Society", "royal-society"],
      ["Frontiers", "frontiers"],
      ["Frontiers Media S.A.", "frontiers"],
      ["ACS", "acs"],
      ["American Chemical Society", "acs"],
      ["ACS Publications", "acs"],
      ["ACM", "acm"],
      ["Association for Computing Machinery", "acm"],
      ["TaylorAFrancis", "taylor-and-francis"],
      ["Taylor & Francis", "taylor-and-francis"],
      ["Taylor and Francis Group", "taylor-and-francis"],
      ["Oxford", "oxford"],
      ["Oxford University Press", "oxford"],
      ["OUP", "oxford"],
      ["ElSevier", "elsevier"],
      ["Elsevier", "elsevier"],
      ["Elsevier B.V.", "elsevier"],
      ["Springer", "springer"],
      ["Springer Nature", "springer"],
      ["Springer-Verlag GmbH", "springer"],
      ["Sage", "sage"],
      ["SAGE Publications", "sage"],
      ["SAGE Publishing Ltd.", "sage"],
      ["MDPI", "mdpi"],
      ["MDPI AG", "mdpi"],
      ["Multidisciplinary Digital Publishing Institute", "mdpi"],
    ];

    for (const [input, expectedId] of cases) {
      const logo = getPublisherLogo(input);
      expect(logo?.id, `Failed for input: "${input}"`).toBe(expectedId);
    }

    // Ensure all 12 logos are covered
    expect(Object.keys(PUBLISHER_LOGOS)).toHaveLength(12);
  });

  it("returns null for negative / similar-sounding / compound / unmapped publishers (no substring false positives)", () => {
    const negatives = [
      "Royal Society of Chemistry",
      "RSC",
      "Royal Society of Medicine",
      "American Mathematical Society",
      "AMS",
      "Cambridge University Press",
      "CUP",
      "Wiley",
      "Wiley-Blackwell",
      "John Wiley & Sons",
      "Oxford Brookes University",
      "Nature",
      "Nature Portfolio",
      "MIT Press",
      "Cell Press",
      "IOP Publishing",
      "ASCO",
      "SfN",
      "JMLR",
      "ACM/IEEE",
      "IEEE Transactions",
      "Not Springer",
      "Frontrier",
      "",
      "   ",
      null,
      undefined,
    ];

    for (const input of negatives) {
      expect(getPublisherLogo(input), `Should not match: "${input}"`).toBeNull();
    }
  });
});

describe("PublicationCard & PublisherLogo rendering", () => {
  it("hides the metrics <dl> block entirely when 0 or 1 metrics exist and never renders '—'", () => {
    const pubZero = makePublication();
    const { container, rerender } = render(
      <PublicationCard publication={pubZero} />,
    );
    expect(container.querySelector("dl")).toBeNull();
    expect(screen.queryByText("—")).toBeNull();

    // 1 metric (CiteScore only) -> hidden by even-count rule
    const pubOne = buildPublicationForMask(0b000010);
    rerender(<PublicationCard publication={pubOne} />);
    expect(container.querySelector("dl")).toBeNull();
    expect(screen.queryByText("—")).toBeNull();

    // 2 metrics (IF + CiteScore) -> renders exactly 2 tiles, zero "—"
    const pubTwo = buildPublicationForMask(0b000011);
    rerender(<PublicationCard publication={pubTwo} />);
    expect(container.querySelectorAll("dl > div")).toHaveLength(2);
    expect(screen.getByText("Impact factor")).toBeInTheDocument();
    expect(screen.getByText("CiteScore")).toBeInTheDocument();
    expect(screen.queryByText("—")).toBeNull();
  });

  it("renders accessible lock/unlock icons without adding tab stops, and omits icon for Hybrid", () => {
    const { rerender } = render(
      <PublicationCard
        publication={makePublication({ openAccessType: "Full_Open_Access" })}
      />,
    );
    const unlockIcon = screen.getByRole("img", { name: "Open access" });
    expect(unlockIcon).toHaveAttribute("title", "Open access");
    expect(unlockIcon).not.toHaveAttribute("tabindex");

    rerender(
      <PublicationCard
        publication={makePublication({
          openAccessType: "Subscriber_Based_Access",
        })}
      />,
    );
    const lockIcon = screen.getByRole("img", { name: "Subscription required" });
    expect(lockIcon).toHaveAttribute("title", "Subscription required");
    expect(lockIcon).not.toHaveAttribute("tabindex");

    rerender(
      <PublicationCard
        publication={makePublication({ openAccessType: "Hybrid" })}
      />,
    );
    expect(screen.queryByRole("img", { name: "Open access" })).toBeNull();
    expect(
      screen.queryByRole("img", { name: "Subscription required" }),
    ).toBeNull();
  });

  it("renders decorative publisher logo on PublicationCard (no duplicate announcement), falls back on unmapped publisher and on image error", () => {
    const { container, rerender } = render(
      <PublicationCard publication={makePublication({ publisher: "IEEE" })} />,
    );
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("alt", "");

    // Trigger image load failure -> falls back to BookOpen SVG with no <img>
    fireEvent.error(img!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();

    // Unmapped publisher -> renders BookOpen fallback directly (no <img>)
    rerender(
      <PublicationCard
        publication={makePublication({
          publisher: "Royal Society of Chemistry" as Publisher,
        })}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();

    // Standalone non-decorative logo sets alt to publisher display name
    const { container: standalone } = render(
      <PublisherLogo publisher="Oxford University Press" decorative={false} />,
    );
    expect(standalone.querySelector("img")).toHaveAttribute(
      "alt",
      "Oxford University Press",
    );
  });
});
