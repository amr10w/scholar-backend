const countryAliases = new Map<string, string[]>(Object.entries({
    Egypt: ["EG", "EGY"],
    France: ["FR", "FRA"],
    Germany: ["DE", "DEU"],
    "United States": ["US", "USA", "United States of America"],
    "United Kingdom": ["UK", "GB", "GBR"],
    "Saudi Arabia": ["SA", "KSA"],
    "United Arab Emirates": ["AE", "UAE"],
    Canada: ["CA", "CAN"],
    Italy: ["IT", "ITA"],
    Netherlands: ["NL", "NLD"],
    Turkey: ["TR", "TUR"],
    India: ["IN", "IND"],
    Japan: ["JP", "JPN"],
    Switzerland: ["CH", "CHE"],
    China: ["CN", "CHN"],
    Taiwan: ["TW", "TWN"],
    "South Korea": ["KR", "KOR"],
    Singapore: ["SG", "SGP"],
    Spain: ["ES", "ESP"],
    Sweden: ["SE", "SWE"],
    Poland: ["PL", "POL"],
    Ireland: ["IE", "IRL"],
    Australia: ["AU", "AUS"],
    Brazil: ["BR", "BRA"],
    Malaysia: ["MY", "MYS"],
    Jordan: ["JO"],
    Qatar: ["QA"],
    Kuwait: ["KW"],
    Lebanon: ["LB"],
    Morocco: ["MA"],
    Tunisia: ["TN"],
    Belgium: ["BE"],
    Austria: ["AT"],
    Denmark: ["DK"],
    Finland: ["FI"],
    Norway: ["NO"],
    Israel: ["IL"],
    Remote: [],
}));

const countryNames = new Map(
    [...countryAliases].flatMap(([name, aliases]) =>
        [name, ...aliases].map((alias) => [alias.toLowerCase(), name] as const),
    ),
);

// Keep ISO-2 region labels round-trippable through both the map and the list.
const regions = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
for (const first of letters) {
    for (const second of letters) {
        const code = first + second;
        if (countryNames.has(code.toLowerCase())) continue;
        const displayName = regions.of(code);
        if (!displayName) continue;
        const name = countryNames.get(displayName.toLowerCase()) ?? displayName;
        countryNames.set(code.toLowerCase(), name);
        countryNames.set(name.toLowerCase(), name);
        countryAliases.set(name, [...(countryAliases.get(name) ?? []), code]);
    }
}

export function expandCatalogCountries(countries: string[]): string[] {
    return [...new Set(countries.flatMap((country) => {
        const trimmed = country.trim();
        const name = countryNames.get(trimmed.toLowerCase()) ?? trimmed;
        return [country, name, ...(countryAliases.get(name) ?? [])];
    }))];
}

export function summarizeCatalogCountries(rows: { country: string | null; count: number }[]) {
    const counts = new Map<string, { country: string; count: number }>();
    for (const { country, count } of rows) {
        if (!country?.trim() || count === 0) continue;
        const name = countryNames.get(country.toLowerCase()) ?? country;
        const key = name.toLowerCase();
        const current = counts.get(key);
        if (current) current.count += count;
        else counts.set(key, { country: name, count });
    }
    const entries = [...counts.values()].sort((a, b) => a.country.localeCompare(b.country));
    return {
        countries: entries.map(({ country }) => country),
        countryCounts: Object.fromEntries(entries.map(({ country, count }) => [country, count])),
    };
}
