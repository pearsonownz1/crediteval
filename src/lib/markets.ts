import cityMarkets from "@/data/cityMarkets.json";

export type MarketTier = "A" | "B" | "C" | "D";

export type CityMarket = {
  rank: number;
  city: string;
  displayName: string;
  state: string;
  st: string;
  population: number;
  tier: MarketTier;
  slug: string;
  agentId: string;
  keywords: {
    expertOpinion: string;
    translation: string;
    evaluation: string;
  };
};

export const CITY_MARKETS = cityMarkets as CityMarket[];

const bySlug = new Map(CITY_MARKETS.map((market) => [market.slug, market]));

export const SITE_ORIGIN = "https://www.crediteval.com";

export type CityService = "translation" | "evaluation" | "expertOpinion";

export const CITY_SERVICE_PATH: Record<CityService, string> = {
  translation: "certified-translations",
  evaluation: "credential-evaluation-services",
  expertOpinion: "expert-opinion-letters",
};

export const CITY_PRODUCT_PATH: Record<CityService, string> = {
  translation: "/translation",
  evaluation: "/evaluation",
  expertOpinion: "/expert-opinion",
};

export function getMarketBySlug(slug?: string) {
  if (!slug) return undefined;
  return bySlug.get(slug);
}

export function cityPagePath(service: CityService, slug: string) {
  return `/${CITY_SERVICE_PATH[service]}/${slug}`;
}

export function cityPageUrl(service: CityService, slug: string) {
  return `${SITE_ORIGIN}${cityPagePath(service, slug)}`;
}

export function marketsByState() {
  const grouped = new Map<string, CityMarket[]>();
  for (const market of CITY_MARKETS) {
    const list = grouped.get(market.state) ?? [];
    list.push(market);
    grouped.set(market.state, list);
  }
  return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
}
