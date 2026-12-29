import {
  CITY_PRODUCT_PATH,
  type CityMarket,
  type CityService,
  cityPageUrl,
} from "./markets";

export type CityPageCopy = {
  title: string;
  description: string;
  h1: string;
  hero: string;
  sectionHeading: string;
  paragraphs: string[];
  productPath: string;
  productAnchor: string;
  primaryCta: { to: string; label: string };
  secondaryCta: { to: string; label: string };
  canonical: string;
};

export type CityPageOverride = Partial<
  Pick<
    CityPageCopy,
    "title" | "description" | "h1" | "hero" | "sectionHeading" | "paragraphs"
  >
>;

type LocalFact = {
  work: string;
  fact: string;
};

const LOCAL_FACTS: Record<string, LocalFact> = {
  "new-york-ny": {
    work: "research, finance, biotech, or engineering work done in New York",
    fact: "Columbia, NYU, Cornell Tech, or a New York hospital system",
  },
  "los-angeles-ca": {
    work: "research, engineering, aerospace, or biotech work done in Los Angeles",
    fact: "UCLA, USC, Caltech, aerospace, or biotech",
  },
  "chicago-il": {
    work: "research, engineering, or clinical work done in Chicago",
    fact: "Northwestern, University of Chicago, Argonne, or a Chicago hospital",
  },
  "houston-tx": {
    work: "energy, biomedical, or engineering work done in Houston",
    fact: "the Texas Medical Center, Rice, or energy research",
  },
  "san-francisco-ca": {
    work: "research, software, or biotech work done in San Francisco",
    fact: "UCSF, Stanford-adjacent research, or Bay Area biotech",
  },
  "san-jose-ca": {
    work: "semiconductor, software, or engineering work done in San Jose",
    fact: "Santa Clara Valley engineering or semiconductor research",
  },
  "seattle-wa": {
    work: "software, aerospace, or research work done in Seattle",
    fact: "University of Washington, aerospace, or software research",
  },
  "boston-ma": {
    work: "biomedical, research, or engineering work done in Boston",
    fact: "Harvard, MIT, or a Boston teaching hospital",
  },
  "washington-dc": {
    work: "policy, research, or federal-adjacent professional work done in Washington",
    fact: "a federal research lab, university, or policy institute in D.C.",
  },
  "austin-tx": {
    work: "software, semiconductor, or research work done in Austin",
    fact: "UT Austin, semiconductor, or software research",
  },
  "dallas-tx": {
    work: "engineering, telecom, or clinical work done in Dallas",
    fact: "UT Southwestern, telecom, or Dallas engineering",
  },
  "atlanta-ga": {
    work: "public-health, logistics, or research work done in Atlanta",
    fact: "Emory, Georgia Tech, or CDC-adjacent research",
  },
  "miami-fl": {
    work: "biomedical, trade, or research work done in Miami",
    fact: "University of Miami, Jackson Health, or trade-related research",
  },
  "philadelphia-pa": {
    work: "biomedical or research work done in Philadelphia",
    fact: "Penn, Temple, or a Philadelphia hospital system",
  },
  "san-diego-ca": {
    work: "biotech, defense, or research work done in San Diego",
    fact: "UCSD, Scripps, or San Diego biotech",
  },
};

function localFact(market: CityMarket): LocalFact {
  return (
    LOCAL_FACTS[market.slug] ?? {
      work: `research, engineering, or professional work done in ${market.displayName}`,
      fact: `the work done in ${market.displayName}, ${market.state}`,
    }
  );
}

function joinCity(market: CityMarket) {
  return `${market.displayName}, ${market.st}`;
}

const HARD_OVERRIDES: Partial<
  Record<CityService, Record<string, CityPageOverride>>
> = {
  translation: {
    "new-york-ny": {
      title:
        "Certified Translation for New York Court and USCIS Filings | CreditEval",
      description:
        "Certified English translations for New York court papers and USCIS packets. Preview the file, then unlock the certified translation. Nationwide fulfillment.",
      h1: "Certified translations for New York court and USCIS filings",
      hero: "Foreign-language birth, marriage, and court records filed in New York usually need an English translation the court or USCIS can accept. We translate the document, you preview it, then unlock the certified file.",
      sectionHeading: "What New York filings actually ask for",
      paragraphs: [
        "New York State court papers fall under CPLR 2101(b): a foreign-language affidavit or exhibit has to arrive with an English translation and a translator affidavit that states the translator’s qualifications and that the translation is accurate. USCIS filings follow 8 CFR 103.2(b)(3): a full English translation plus a signed certification that the translation is complete and accurate and that the translator is competent. Those are two different packets. A court exhibit is not an NIW expert opinion letter. If you are filing in New York Supreme Court, Family Court, or Civil Court, you want the translator affidavit. If you are sending a packet to USCIS, you want the certified translation. We do the translation either way and fulfill nationwide. Preview the file first on the certified translation order flow, then add notarization at checkout if your court wants the translator’s statement sworn. Service details live on /translation.",
      ],
    },
    "los-angeles-ca": {
      title:
        "Certified Translation for Los Angeles Superior Court and USCIS | CreditEval",
      description:
        "Certified translations for Los Angeles court exhibits and USCIS packets. California court oaths and USCIS certifications are not the same file.",
      h1: "Certified translations for Los Angeles court exhibits and USCIS packets",
      hero: "A foreign-language exhibit in Los Angeles Superior Court is not the same packet as a USCIS filing. California wants an English translation certified under oath by a qualified interpreter. USCIS wants a signed certification of completeness, accuracy, and competence.",
      sectionHeading: "CRC 3.1110(g) vs 8 CFR 103.2(b)(3)",
      paragraphs: [
        "California Rules of Court 3.1110(g) says a foreign-language exhibit must arrive with an English translation certified under oath by a qualified interpreter. Evidence Code §753 is the sworn-translator rule. That is not New York’s CPLR 2101(b) affidavit, and it is not a USCIS translator certification. We prepare the USCIS-style certified translation and you can preview it before you pay. If the clerk wants a court-certified interpreter’s oath, ask them — we will not pretend this file is that oath. Order flow is on /translation.",
      ],
    },
  },
  evaluation: {
    "new-york-ny": {
      title:
        "Credential Evaluation for New York Employers and School Applications | CreditEval",
      description:
        "U.S. equivalency reports for New York employers, universities, and immigration packets. Not a NYSED teacher-certification evaluation.",
      h1: "Credential evaluations for New York employers and school applications",
      hero: "If a New York employer, university, or immigration attorney asked for a U.S. equivalency of a foreign degree, we write that report. This is not a NYSED teacher-certification evaluation.",
      sectionHeading: "What this report is for — and what it is not",
      paragraphs: [
        "We prepare document-by-document and course-by-course equivalency reports for jobs, school applications, and immigration packets. We do not claim NACES membership, and we do not send reports to the Office of Teaching Initiatives. If you need New York State teacher certification, use an organization on NYSED’s published list. For every other use, the employer or school decides whether to accept the report. Ask them before you order. How the reports work is on /evaluation.",
      ],
    },
    "los-angeles-ca": {
      title:
        "Credential Evaluation for Los Angeles Jobs and University Applications | CreditEval",
      description:
        "U.S. equivalency reports for Los Angeles jobs and university applications. Not a CTC teaching-credential evaluation.",
      h1: "U.S. equivalency reports for Los Angeles jobs and university applications",
      hero: "A California teaching credential needs a CTC-approved evaluator. This page is not that. It is a U.S. equivalency report for a job or a university application in Los Angeles.",
      sectionHeading: "Not a CTC evaluation",
      paragraphs: [
        "The Commission on Teacher Credentialing publishes its own list of foreign-transcript evaluators. We are not putting ourselves on that list. If you need a California teaching credential, use an organization CTC names. If a Los Angeles employer or admissions office asked for a document-by-document or course-by-course U.S. equivalency, we write that report and the receiving office decides whether to take it. Ask them before you order. How the reports work is on /evaluation.",
      ],
    },
  },
  expertOpinion: {
    "los-angeles-ca": {
      title:
        "NIW Expert Opinion Letters for Los Angeles Research and Engineering Work | CreditEval",
      description:
        "NIW expert opinion letters for research, engineering, aerospace, or biotech work done in Los Angeles. Not an O-1 packet and not a walk-in office.",
      h1: "Expert opinion letters for NIW work done in Los Angeles",
      hero: "This letter is for a National Interest Waiver built around research, engineering, aerospace, or biotech work done in Los Angeles. It is not an O-1 extraordinary-ability packet and it is not a walk-in office.",
      sectionHeading: "What the letter has to show",
      paragraphs: [
        "An NIW letter for someone working in Los Angeles has to explain why that endeavor matters beyond one employer — UCLA, USC, Caltech, aerospace, or biotech is the local fact, not a brand claim. We match the letter to your field and fulfill nationwide. Entertainment and O-1 filings stay on /pricing. How NIW letters are scoped is on /expert-opinion.",
      ],
    },
  },
};

function translationTemplate(market: CityMarket): CityPageCopy {
  const city = market.displayName;
  const inCalifornia = market.st === "CA";
  const inNewYork = market.st === "NY";

  if (inCalifornia) {
    return {
      title: `Certified Translation for ${city} Superior Court and USCIS | CreditEval`,
      description: `Certified translations for ${city} court exhibits and USCIS packets. California court oaths and USCIS certifications are different files.`,
      h1: `Certified translations for ${city} court exhibits and USCIS packets`,
      hero: `A foreign-language exhibit filed in California Superior Court from ${city} is not the same packet as a USCIS filing. California wants an English translation certified under oath by a qualified interpreter. USCIS wants a signed certification of completeness, accuracy, and competence.`,
      sectionHeading: "CRC 3.1110(g) vs 8 CFR 103.2(b)(3)",
      paragraphs: [
        `California Rules of Court 3.1110(g) says a foreign-language exhibit must arrive with an English translation certified under oath by a qualified interpreter. Evidence Code §753 is the sworn-translator rule. That is not New York’s CPLR 2101(b) affidavit, and it is not a USCIS translator certification. We prepare the USCIS-style certified translation for ${city} filers and you can preview it before you pay. If the clerk wants a court-certified interpreter’s oath, ask them — we will not pretend this file is that oath. Order flow is on /translation.`,
      ],
      productPath: CITY_PRODUCT_PATH.translation,
      productAnchor: "/translation",
      primaryCta: { to: "/translation", label: "See the translation flow" },
      secondaryCta: {
        to: "/order-wizard?service=translation",
        label: "Start a free order",
      },
      canonical: cityPageUrl("translation", market.slug),
    };
  }

  if (inNewYork) {
    return {
      title: `Certified Translation for ${city} Court and USCIS Filings | CreditEval`,
      description: `Certified English translations for ${city} court papers and USCIS packets. Preview first, then unlock the certified file.`,
      h1: `Certified translations for ${city} court and USCIS filings`,
      hero: `Foreign-language birth, marriage, and court records filed in ${city} usually need an English translation the court or USCIS can accept. We translate the document, you preview it, then unlock the certified file.`,
      sectionHeading: `What ${city} filings actually ask for`,
      paragraphs: [
        `New York State court papers fall under CPLR 2101(b): a foreign-language affidavit or exhibit has to arrive with an English translation and a translator affidavit that states the translator’s qualifications and that the translation is accurate. USCIS filings follow 8 CFR 103.2(b)(3): a full English translation plus a signed certification that the translation is complete and accurate and that the translator is competent. Those are two different packets. If you are filing in a New York court from ${city}, you want the translator affidavit. If you are sending a packet to USCIS, you want the certified translation. We do the translation either way and fulfill nationwide. Preview the file first, then add notarization at checkout if your court wants the translator’s statement sworn. Service details live on /translation.`,
      ],
      productPath: CITY_PRODUCT_PATH.translation,
      productAnchor: "/translation",
      primaryCta: { to: "/translation", label: "See the translation flow" },
      secondaryCta: {
        to: "/order-wizard?service=translation",
        label: "Start a free order",
      },
      canonical: cityPageUrl("translation", market.slug),
    };
  }

  return {
    title: `Certified Translation for ${city} Court and USCIS Filings | CreditEval`,
    description: `Certified English translations for ${city} court papers and USCIS packets. Preview the file, then unlock the certified translation.`,
    h1: `Certified translations for ${city} court and USCIS filings`,
    hero: `Foreign-language birth, marriage, and court records filed in ${city} usually need an English translation the court or USCIS can accept. We translate the document, you preview it, then unlock the certified file.`,
    sectionHeading: `What ${city} filings actually ask for`,
    paragraphs: [
      `USCIS filings from ${joinCity(market)} follow 8 CFR 103.2(b)(3): a full English translation plus a signed certification that the translation is complete and accurate and that the translator is competent. ${market.state} courts usually want an English translation with a translator statement as well. Those are two different packets. A court exhibit is not an NIW expert opinion letter. We prepare the USCIS-style certified translation and fulfill nationwide. Preview the file first on the certified translation order flow, then add notarization at checkout if your court wants the translator’s statement sworn. If a clerk asks for a court-certified interpreter’s oath, ask them — we will not pretend this file is that oath. Service details live on /translation.`,
    ],
    productPath: CITY_PRODUCT_PATH.translation,
    productAnchor: "/translation",
    primaryCta: { to: "/translation", label: "See the translation flow" },
    secondaryCta: {
      to: "/order-wizard?service=translation",
      label: "Start a free order",
    },
    canonical: cityPageUrl("translation", market.slug),
  };
}

function evaluationTemplate(market: CityMarket): CityPageCopy {
  const city = market.displayName;
  const inCalifornia = market.st === "CA";
  const inNewYork = market.st === "NY";

  if (inCalifornia) {
    return {
      title: `Credential Evaluation for ${city} Jobs and University Applications | CreditEval`,
      description: `U.S. equivalency reports for ${city} jobs and university applications. Not a CTC teaching-credential evaluation.`,
      h1: `U.S. equivalency reports for ${city} jobs and university applications`,
      hero: `A California teaching credential needs a CTC-approved evaluator. This page is not that. It is a U.S. equivalency report for a job or a university application in ${city}.`,
      sectionHeading: "Not a CTC evaluation",
      paragraphs: [
        `The Commission on Teacher Credentialing publishes its own list of foreign-transcript evaluators. We are not putting ourselves on that list. If you need a California teaching credential, use an organization CTC names. If a ${city} employer or admissions office asked for a document-by-document or course-by-course U.S. equivalency, we write that report and the receiving office decides whether to take it. Ask them before you order. How the reports work is on /evaluation.`,
      ],
      productPath: CITY_PRODUCT_PATH.evaluation,
      productAnchor: "/evaluation",
      primaryCta: { to: "/evaluation", label: "See how the reports work" },
      secondaryCta: { to: "/order-wizard", label: "Start an order" },
      canonical: cityPageUrl("evaluation", market.slug),
    };
  }

  if (inNewYork) {
    return {
      title: `Credential Evaluation for ${city} Employers and School Applications | CreditEval`,
      description: `U.S. equivalency reports for ${city} employers, universities, and immigration packets. Not a NYSED teacher-certification evaluation.`,
      h1: `Credential evaluations for ${city} employers and school applications`,
      hero: `If a ${city} employer, university, or immigration attorney asked for a U.S. equivalency of a foreign degree, we write that report. This is not a NYSED teacher-certification evaluation.`,
      sectionHeading: "What this report is for — and what it is not",
      paragraphs: [
        `We prepare document-by-document and course-by-course equivalency reports for jobs, school applications, and immigration packets. We do not claim NACES membership, and we do not send reports to the Office of Teaching Initiatives. If you need New York State teacher certification, use an organization on NYSED’s published list. For every other use, the employer or school decides whether to accept the report. Ask them before you order. How the reports work is on /evaluation.`,
      ],
      productPath: CITY_PRODUCT_PATH.evaluation,
      productAnchor: "/evaluation",
      primaryCta: { to: "/evaluation", label: "See how the reports work" },
      secondaryCta: { to: "/order-wizard", label: "Start an order" },
      canonical: cityPageUrl("evaluation", market.slug),
    };
  }

  return {
    title: `Credential Evaluation for ${city} Employers and School Applications | CreditEval`,
    description: `U.S. equivalency reports for ${city} jobs, school applications, and immigration packets. The receiving office decides whether to accept the report.`,
    h1: `Credential evaluations for ${city} employers and school applications`,
    hero: `If a ${city} employer, university, or immigration attorney asked for a U.S. equivalency of a foreign degree, we write that report. This is not a state teacher-certification evaluation.`,
    sectionHeading: "What this report is for — and what it is not",
    paragraphs: [
      `We prepare document-by-document and course-by-course equivalency reports for jobs, school applications, and immigration packets from ${joinCity(market)}. We do not claim NACES membership. If you need a state teaching license, use an evaluator that agency names. For every other use, the employer or school decides whether to accept the report. Ask them before you order. How the reports work is on /evaluation.`,
    ],
    productPath: CITY_PRODUCT_PATH.evaluation,
    productAnchor: "/evaluation",
    primaryCta: { to: "/evaluation", label: "See how the reports work" },
    secondaryCta: { to: "/order-wizard", label: "Start an order" },
    canonical: cityPageUrl("evaluation", market.slug),
  };
}

function expertOpinionTemplate(market: CityMarket): CityPageCopy {
  const city = market.displayName;
  const { work, fact } = localFact(market);

  return {
    title: `NIW Expert Opinion Letters for ${city} Research and Engineering Work | CreditEval`,
    description: `NIW expert opinion letters for ${work}. Not an O-1 packet and not a walk-in office.`,
    h1: `Expert opinion letters for NIW work done in ${city}`,
    hero: `This letter is for a National Interest Waiver built around ${work}. It is not an O-1 extraordinary-ability packet and it is not a walk-in office.`,
    sectionHeading: "What the letter has to show",
    paragraphs: [
      `An NIW letter for someone working in ${city} has to explain why that endeavor matters beyond one employer — ${fact} is the local fact, not a brand claim. We match the letter to your field and fulfill nationwide. O-1 and H-1B filings stay on /pricing. How NIW letters are scoped is on /expert-opinion.`,
    ],
    productPath: CITY_PRODUCT_PATH.expertOpinion,
    productAnchor: "/expert-opinion",
    primaryCta: { to: "/expert-opinion", label: "See how NIW letters are scoped" },
    secondaryCta: { to: "/order-wizard", label: "Request your letter" },
    canonical: cityPageUrl("expertOpinion", market.slug),
  };
}

const TEMPLATES: Record<CityService, (market: CityMarket) => CityPageCopy> = {
  translation: translationTemplate,
  evaluation: evaluationTemplate,
  expertOpinion: expertOpinionTemplate,
};

export function buildCityPageCopy(
  service: CityService,
  market: CityMarket,
  override?: CityPageOverride | null
): CityPageCopy {
  const base = TEMPLATES[service](market);
  const hard = HARD_OVERRIDES[service]?.[market.slug];
  return {
    ...base,
    ...hard,
    ...override,
    canonical: base.canonical,
    productPath: base.productPath,
    productAnchor: base.productAnchor,
    primaryCta: base.primaryCta,
    secondaryCta: base.secondaryCta,
  };
}
