export type VoteTimelineEntry = {
  pollId: number;
  date: string;
  label: string;
  vote: string;
  present: boolean;
};

export type Member = {
  id: number;
  mandateId: number;
  slug: string;
  name: string;
  party: string;
  faction: string;
  state: string;
  attendanceRate: number;
  votesPresent: number;
  votesTotal: number;
  membershipYears: number;
  membershipYearsInViewedPeriod: number;
  effectiveMembershipYears: number;
  actualMonthlyPay: number;
  hypotheticalMonthlyPay: number;
  monthlySavings: number;
  actualPensionMonthly: number;
  hypotheticalPensionMonthly: number;
  profileUrl?: string;
  leistung: Leistung | null;
};

/** Hypothetisches Leistungsgehalt, siehe docs/METHODIK-LEISTUNGSGEHALT.md */
export type Leistung = {
  baseMonthly: number;
  entryYear: number;
  wealthFromYear: number;
  wealthToYear: number;
  wealthGrowth: number;
  wealthClamped: boolean;
  lawPoints: number;
  lawFactor: number;
  taxScore: number;
  taxExposure: number;
  contributionPoints: number;
  contributionShare: number;
  contributionN: number;
  contributionCounts: Record<string, number>;
  contributionAdopted: number;
  contributionOppositionAdopted: number;
  bonusLaws: number;
  bonusTaxes: number;
  bonusContribution: number;
  wealthBonus: number;
  comparison: Partial<Record<'DE' | 'USA' | 'CN', ComparisonResult>>;
  immediateMonthly: number;
  deferredMatured: number;
  deferredLocked: number;
  totalMonthly: number;
  pensionYears: number;
  pensionRate: number;
  pensionFlatMonthly: number;
  pensionRevaluedMonthly: number;
  mindestlohnMonthly?: number;
  realWageRule?: import('./lib/realWageRule').RealWageRule;
};

export type ComparisonResult = {
  wealthGrowth: number;
  wealthFromYear: number;
  wealthToYear: number;
  wealthBonus: number;
  immediateMonthly: number;
  deferredMatured: number;
  deferredLocked: number;
  totalMonthly: number;
  pensionRevaluedMonthly: number;
  baseMonthly?: number;
  realWageRule?: import('./lib/realWageRule').RealWageRule;
};

export type LeistungMeta = {
  label: string;
  asOf: string;
  minimumWage: {
    hourlyEur: number;
    validFrom: string;
    hoursPerMonth: number;
    monthlyEur: number;
    next: { validFrom: string; eur: number; monthlyEur: number } | null;
  };
  weights: {
    outcomeLaws: number;
    outcomeTaxes: number;
    contribution: number;
    note: string;
  };
  contribution: {
    typeWeights: Record<string, number>;
    adoptedMultiplier: number;
    oppositionAdoptedMultiplier: number;
    referencePoints: number;
    windowYears: number;
    scale: 'log' | 'linear';
    scaleNote: string;
    note: string;
  };
  outcome: { referenceYears: number; note: string };
  wealthParticipation: number;
  longTerm: { deferredShare: number; maturityYears: number; note: string };
  pension: {
    ratePerYear: number;
    maxRate: number;
    legalReference: string;
    note: string;
    sources: { title: string; url: string }[];
  };
  income: {
    title: string;
    baseYear: number;
    fetchDate: string;
    firstYear: number;
    lastYear: number;
    lastIndex: number;
  };
  leistungsindex?: {
    baseYear: number;
    minIndicators: number;
    steps: Record<string, number>;
    note: string;
    indicators: { key: string; label: string; weight: string; step: number }[];
    countries: Record<
      string,
      {
        label: string;
        regionNote?: string | null;
        lastYear: number;
        lastScore: number | null;
        lastIndex: number | null;
        years: Record<string, { score: number | null; status: string; n: number; value: number }>;
      }
    >;
    pisa: { title: string; note: string };
  };
  kaufkraft: Kaufkraft;
  officialHistory: { note: string; sources: { title: string; url: string }[] } | null;
  realWage?: {
    title: string;
    note: string;
    rule: string;
    years: Record<string, { realPct: number | null; nominalPct: number | null; cpiPct: number | null; source: string; provisional?: boolean; label?: string; quarters?: { quarter: number; realPct: number }[] }>;
    gaps: Record<string, string | number>;
    sources: { id: string; title: string; url: string }[];
    retrieved: string;
  } | null;
  realWageCountries?: Partial<Record<'USA' | 'CN', {
    title: string;
    why: string;
    years: Record<string, { realPct: number | null; provisional?: boolean; label?: string; kind?: string; nominalPct?: number | null; cpiPct?: number | null }>;
    gaps: Record<string, string | number>;
    sources: { title: string; url: string }[];
    retrieved: string;
  } | null>>;
  mindestlohnSources: { title: string; url: string }[];
  mindestlohnNote: string;
  officialPay: {
    monthlyEur: number;
    validFrom: string;
    sources: { title: string; url: string; note?: string }[];
  };
  polls: { lawsCounted: number; taxCounted: number };
  avgTotalMonthly: number;
  factionStats: {
    faction: string;
    count: number;
    avgTotalMonthly: number;
    avgLawFactor: number;
    avgContributionShare: number;
    avgComparisonDe: number;
    avgComparisonUsa: number;
    avgComparisonCn: number;
  }[];
};

export type LeistungPoll = {
  id: number;
  date: string;
  label: string;
  accepted: boolean;
  adopted: boolean;
  counted: boolean;
  reason: string;
  vorgangTitel: string | null;
  beratungsstand: string | null;
  inkrafttreten: string[];
  dipUrl: string | null;
  url: string;
  tax: {
    direction: 'relief' | 'increase';
    steuerart: string;
    fullYearEffectMioEur: number | null;
    drucksache: string;
    source: string;
    note: string;
  } | null;
};

/** Zeile der Rentenerwerbstabelle: Jahr, Amtsanteil, Gesetze n, Gesetzesanteil, Steuern n, Steuerwert,
 * Kern, Erwerb, Faktor, fortgeschrieben, Beitragspunkte */
export type PensionRow = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** Jahreszeile der Zeitreihe: Jahr, Amtsanteil, echte Entschädigung (Jahresdurchschnitt), Basis, Gesetze, Steuern,
 * Beitrag, Wohlstand, Langzeitprämie angelegt, Leistungsrente (Anspruch zum Jahresende), echte Altersentschädigung (Schätzung).
 * Werte sind Monatsbeträge, null heißt kein Wert (nicht im Amt oder keine Quelle). */
export type TimelineRow = [
  number,
  number,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  RealWageStatus?,
  (number | null)?,
  (0 | 1)?,
  (number[] | null)?,
  ([RealWageStatus, number | null, 0 | 1, number] | null)?,
  ([RealWageStatus, number | null, 0 | 1, number] | null)?,
  (number | null)?,
  (number | null)?,
];
export type RealWageStatus = 'rise' | 'no-rise' | 'gap-data' | 'gap-official' | 'gap-office';
/** Indizes: 0 Jahr, 1 Amtsanteil, 2 echte Entschädigung (Jahresdurchschnitt), 3 Basis, 4 Gesetze, 5 Steuern,
 * 6 Beitrag, 7 Wohlstand, 8 gereifte Langzeitprämie, 9 Leistungsrente (Anspruch), 10 echte Altersentschädigung,
 * 11 bis 14 Leistungsgehalt gesamt rückblickend zum Jahresende: Deutschland, Deutschland (gleiche Reihe), USA, China.
 * 15 Basis nach Jahresscore (Status), 16 Jahresscore S oder Vorjahreswert, 17 vorläufig (1), 18 Quartalswerte Reallohn,
 * 19 USA-Regel (Status, Jahresscore für Basis, vorläufig, Basis), 20 CN-Regel, 21 Jahr des Jahresscores für die Basis (wenn abweichend), 22 eigener Jahresscore des Jahres.
 * Alles Monatsbeträge, null heißt kein Wert (nicht im Amt oder keine Quelle). */

export type LeistungDetail = {
  rows: PensionRow[];
  timeline: TimelineRow[];
  contributions: [string, string, string, number, number][];
};

export type PeriodInfo = {
  id: number;
  wahlperiode: number;
  label: string;
  shortLabel: string;
};

export type SiteData = {
  meta: {
    fetchDate: string;
    generatedAt: string;
    parliamentPeriodId: number;
    wahlperiode: number;
    wahlperiodeLabel: string;
    pollCount: number;
    memberCount: number;
    voteCount: number;
    dataSources: { name: string; url: string; licence?: string }[];
  };
  compensation: {
    validFrom: string;
    abgeordnetenentschaedigungMonthlyEur: number;
    kostenpauschaleMonthlyEur: number;
    kostenpauschaleNote: string;
    pension: {
      ratePerYear: number;
      maxRate: number;
      legalReference: string;
      pensionPayNote?: string;
    };
    sources: { title: string; url: string; note?: string }[];
  };
  overview: {
    avgAttendance: number;
    totalHypotheticalMonthlySavings: number;
    totalPolls: number;
  };
  partyStats: { faction: string; avgAttendance: number; count: number }[];
  leistung: LeistungMeta | null;
  members: Member[];
};

export type DataCatalog = {
  defaultPeriodId: number;
  fetchDate: string;
  periods: PeriodInfo[];
  coverage: {
    periodId: number;
    wahlperiode: number;
    polls: number;
    members: number;
    votes: number;
    avgAttendance: number;
  }[];
};
/** Interpolationsvermerk eines gefüllten Werts. */
export type KaufkraftInterpolation = {
  method: string;
  fromYear: number;
  toYear: number;
  fromValue: number;
  toValue: number;
  annualRate: number;
  year: number;
  value: number;
};

export type KaufkraftRow = {
  year: number;
  wage: number;
  wageIndex: number;
  priceOfficial: number;
  priceFelt: number;
  realOfficial: number;
  realFelt: number;
  wagePpp: number | null;
  interpolated: string[];
};

export type KaufkraftCountry = {
  name: string;
  currency: string;
  firstYear: number;
  lastYear: number;
  weightsYear: number;
  weights: { food: number; housing: number; transport: number };
  wageNote: string;
  interpolated: Record<string, KaufkraftInterpolation[]>;
  rows: KaufkraftRow[];
};

export type KaufkraftSource = { title?: string; source: string; sourceUrl: string; licence?: string };

export type Kaufkraft = {
  baseYear: number;
  endYear: number;
  groups: { food: string; housing: string; transport: string };
  note: string;
  interpolationNote: string;
  fetchDate: string;
  sources: {
    wages: KaufkraftSource;
    cpi: KaufkraftSource;
    weights: KaufkraftSource;
    ppp: KaufkraftSource;
    china: {
      source: string;
      sourceUrl: string;
      retrieved: string;
      note: string;
      wageTitle: string;
      wageNote: string;
      weightsNote: string;
      tables: string[];
      gaps: string[];
    };
  };
  countries: Record<'DE' | 'USA' | 'CN', KaufkraftCountry>;
};
