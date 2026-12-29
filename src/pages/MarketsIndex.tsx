import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHead from "@/components/PageHead";
import { Input } from "@/components/ui/input";
import {
  CITY_MARKETS,
  SITE_ORIGIN,
  cityPagePath,
  marketsByState,
} from "@/lib/markets";

const MarketsIndex = () => {
  const [query, setQuery] = useState("");
  const grouped = useMemo(() => marketsByState(), []);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return grouped;
    return grouped
      .map(([state, cities]) => [
        state,
        cities.filter(
          (city) =>
            city.displayName.toLowerCase().includes(needle) ||
            city.st.toLowerCase().includes(needle) ||
            city.slug.includes(needle)
        ),
      ])
      .filter(([, cities]) => cities.length > 0) as typeof grouped;
  }, [grouped, query]);

  return (
    <div className="bg-white">
      <PageHead
        title="City Markets for Translations, Evaluations, and NIW Letters | CreditEval"
        canonical={`${SITE_ORIGIN}/markets`}
        description="City landing pages for certified translations, credential evaluations, and NIW expert opinion letters across the United States."
      />
      <section className="py-16 bg-gradient-to-b from-blue-50 to-white">
        <div className="container max-w-3xl">
          <h1 className="text-4xl font-bold mb-4">City markets</h1>
          <p className="text-gray-600 mb-6">
            {CITY_MARKETS.length.toLocaleString()} U.S. cities with pages for
            certified translations, credential evaluations, and NIW expert
            opinion letters. Product details stay on /translation, /evaluation,
            and /expert-opinion.
          </p>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search a city or state"
          />
        </div>
      </section>
      <section className="pb-16">
        <div className="container max-w-4xl space-y-10">
          {filtered.map(([state, cities]) => (
            <div key={state}>
              <h2 className="text-2xl font-semibold mb-4">{state}</h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {cities.map((city) => (
                  <li key={city.slug} className="text-sm">
                    <p className="font-medium text-gray-900">
                      {city.displayName}, {city.st}
                    </p>
                    <div className="flex flex-wrap gap-x-3 text-primary">
                      <Link
                        to={cityPagePath("translation", city.slug)}
                        className="underline"
                      >
                        Translations
                      </Link>
                      <Link
                        to={cityPagePath("evaluation", city.slug)}
                        className="underline"
                      >
                        Evaluations
                      </Link>
                      <Link
                        to={cityPagePath("expertOpinion", city.slug)}
                        className="underline"
                      >
                        Expert opinion
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default MarketsIndex;
