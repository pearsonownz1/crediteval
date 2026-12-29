import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PageHead from "@/components/PageHead";
import { buildCityPageCopy } from "@/lib/cityPageCopy";
import {
  CITY_MARKETS,
  cityPagePath,
  getMarketBySlug,
  type CityService,
} from "@/lib/markets";
import { usePageCopyOverride } from "@/hooks/usePageCopyOverride";

const SERVICE_LABEL: Record<CityService, string> = {
  translation: "Certified translations",
  evaluation: "Credential evaluations",
  expertOpinion: "Expert opinion letters",
};

const CityServicePage = ({ service }: { service: CityService }) => {
  const { citySlug } = useParams<{ citySlug: string }>();
  const market = getMarketBySlug(citySlug);
  const path = citySlug ? cityPagePath(service, citySlug) : "";
  const override = usePageCopyOverride(path);

  if (!market) {
    return (
      <div className="container py-24 text-center">
        <h1 className="text-3xl font-bold mb-4">This city page is not in the market list</h1>
        <p className="text-gray-600 mb-6">
          Check the slug or browse the full city index.
        </p>
        <Link to="/markets" className="text-primary underline">
          View all city markets
        </Link>
      </div>
    );
  }

  const copy = buildCityPageCopy(service, market, override);
  const siblings = (["translation", "evaluation", "expertOpinion"] as CityService[])
    .filter((kind) => kind !== service)
    .map((kind) => ({
      kind,
      to: cityPagePath(kind, market.slug),
      label: `${SERVICE_LABEL[kind]} in ${market.displayName}`,
    }));
  const nearby = CITY_MARKETS.filter(
    (item) => item.st === market.st && item.slug !== market.slug
  ).slice(0, 6);

  return (
    <div className="bg-white">
      <PageHead
        title={copy.title}
        canonical={copy.canonical}
        description={copy.description}
      />
      <section className="relative py-16 bg-gradient-to-b from-blue-50 to-white">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center">
            <p className="text-sm font-medium text-primary mb-3">
              {market.displayName}, {market.st}
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-4">
              {copy.h1}
            </h1>
            <p className="text-lg text-gray-600 mb-8">{copy.hero}</p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to={copy.primaryCta.to}>
                <Button className="bg-primary hover:bg-primary/90">
                  {copy.primaryCta.label}
                </Button>
              </Link>
              <Link to={copy.secondaryCta.to}>
                <Button
                  variant="outline"
                  className="border-primary text-primary hover:bg-primary/10"
                >
                  {copy.secondaryCta.label}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="container">
          <div className="max-w-3xl mx-auto">
            <h2 className="text-3xl font-bold mb-6">{copy.sectionHeading}</h2>
            {copy.paragraphs.map((paragraph, index) => (
              <p key={`${market.slug}-${index}`} className="text-gray-600 mb-4 last:mb-0">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="py-12 bg-slate-50 border-t">
        <div className="container max-w-3xl">
          <h2 className="text-xl font-semibold mb-4">
            Related {market.displayName} pages
          </h2>
          <ul className="space-y-2 text-sm">
            {siblings.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="text-primary underline underline-offset-2"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {nearby.length > 0 && (
            <>
              <h3 className="text-lg font-semibold mt-8 mb-3">
                Other {market.state} markets
              </h3>
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {nearby.map((item) => (
                  <li key={item.slug}>
                    <Link
                      to={cityPagePath(service, item.slug)}
                      className="text-primary underline underline-offset-2"
                    >
                      {item.displayName}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/markets" className="text-gray-600 underline">
                    All cities
                  </Link>
                </li>
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default CityServicePage;
