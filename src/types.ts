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

/** Satire: hypothetisches Leistungsgehalt, siehe docs/METHODIK-LEISTUNGSGEHALT.md */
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
  comparisonSeries: {
    indicator: string;
    title: string;
    source: string;
    sourceUrl: string;
    licence: string;
    fetchDate: string;
    worldBankLastUpdated: string;
    countries: Record<string, { name: string; firstYear: number; lastYear: number }>;
  } | null;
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
    indicator: Record<string, string>;
    source: string;
    doi: string;
    licence: string;
    eurostatUpdated: string;
    fetchDate: string;
    firstYear: number;
    lastYear: number;
    lastIndex: number;
    lastProvisional: boolean;
  };
  officialHistory: { note: string; sources: { title: string; url: string }[] } | null;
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
];
/** Indizes: 0 Jahr, 1 Amtsanteil, 2 echte Entschädigung (Jahresdurchschnitt), 3 Basis, 4 Gesetze, 5 Steuern,
 * 6 Beitrag, 7 Wohlstand, 8 gereifte Langzeitprämie, 9 Leistungsrente (Anspruch), 10 echte Altersentschädigung,
 * 11 bis 14 Leistungsgehalt gesamt rückblickend zum Jahresende: Deutschland (Eurostat), Deutschland (Weltbank), USA, China.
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