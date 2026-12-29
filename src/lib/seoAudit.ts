import { buildCityPageCopy } from "@/lib/cityPageCopy";
import {
  CITY_MARKETS,
  cityPagePath,
  type CityMarket,
  type CityService,
} from "@/lib/markets";
import type { AgentProposal, GscRow } from "@/lib/agentsApi";

const SERVICES: CityService[] = [
  "translation",
  "evaluation",
  "expertOpinion",
];

const BANNED = [/best in /i, /walk-in office/i, /our office in/i];

function pageFor(service: CityService, market: CityMarket) {
  return cityPagePath(service, market.slug);
}

export function auditAndPropose(gscRows: GscRow[]): AgentProposal[] {
  const byPage = new Map<string, GscRow[]>();
  for (const row of gscRows) {
    const path = safePath(row.page);
    if (!path) continue;
    const list = byPage.get(path) ?? [];
    list.push(row);
    byPage.set(path, list);
  }

  const proposals: AgentProposal[] = [];

  for (const market of CITY_MARKETS.slice(0, 200)) {
    for (const service of SERVICES) {
      const path = pageFor(service, market);
      const copy = buildCityPageCopy(service, market);
      const bannedHit = BANNED.find(
        (pattern) =>
          pattern.test(copy.title) ||
          pattern.test(copy.h1) ||
          pattern.test(copy.hero) ||
          copy.paragraphs.some((paragraph) => pattern.test(paragraph))
      );
      if (bannedHit) {
        proposals.push({
          path,
          reason: `Copy still uses a banned phrase (${bannedHit.source}).`,
          override: {},
          applied: false,
        });
      }

      const metrics = byPage.get(path) ?? [];
      const weak = metrics.find(
        (row) => row.impressions >= 40 && row.position > 12 && row.clicks < 3
      );
      if (weak) {
        const query = weak.query.replace(/\s+/g, " ").trim();
        if (service === "translation" && !copy.h1.toLowerCase().includes("uscis")) {
          proposals.push({
            path,
            reason: `GSC query “${query}” ranks at ${weak.position.toFixed(1)} with ${weak.impressions} impressions.`,
            override: {
              title: copy.title,
              h1: copy.h1,
              hero: copy.hero,
            },
            applied: false,
          });
        } else if (
          service === "evaluation" &&
          /naces|wes|teacher/i.test(query) &&
          !/naces|teacher|ctc|nysed/i.test(copy.hero)
        ) {
          proposals.push({
            path,
            reason: `Searchers use “${query}”. Spell out what this report is not.`,
            override: {
              hero: `${copy.hero} We do not claim NACES membership.`,
            },
            applied: false,
          });
        } else if (service === "expertOpinion" && /o-?1|h-?1b/i.test(query)) {
          proposals.push({
            path,
            reason: `“${query}” is hitting this NIW page. Keep O-1 and H-1B on /pricing.`,
            override: {
              hero: copy.hero.includes("O-1")
                ? copy.hero
                : `${copy.hero} O-1 and H-1B stay on /pricing.`,
            },
            applied: false,
          });
        } else if (metrics.length && proposals.length < 40) {
          proposals.push({
            path,
            reason: `“${query}” has ${weak.impressions} impressions at position ${weak.position.toFixed(1)}. Keep the current legal distinction; do not add “best in ${market.displayName}.”`,
            override: {},
            applied: false,
          });
        }
      }
    }
  }

  return proposals.slice(0, 40);
}

function safePath(page: string) {
  try {
    const url = new URL(page, "https://www.crediteval.com");
    return url.pathname.replace(/\/$/, "") || "/";
  } catch {
    return "";
  }
}

export function localAuditRun() {
  const proposals = auditAndPropose([]);
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    status: "completed" as const,
    source: "audit" as const,
    summary:
      proposals.length === 0
        ? `Audited ${CITY_MARKETS.length} markets. No banned-phrase fixes needed on the generated templates.`
        : `Audited generated city pages and found ${proposals.length} items to review.`,
    proposals,
  };
}
