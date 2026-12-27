import type { Leistung, LeistungDetail, TimelineRow } from '../types';
import { formatEur } from './format';

export type RealWageStatus = 'rise' | 'no-rise' | 'gap-data' | 'gap-official' | 'gap-office';

export type RealWageRule = {
  year: number;
  score?: number | null;
  yearScore?: number | null;
  basisScoreYear?: number | null;
  scoreYearGap?: boolean;
  realPct: number | null;
  nominalPct: number | null;
  cpiPct: number | null;
  official: number | null;
  mindestlohn: number;
  provisional?: boolean;
  quarters?: { quarter: number; realPct: number; nominalPct: number; cpiPct: number }[];
  label?: string | null;
  status: RealWageStatus;
  full: boolean;
  base: number;
};

export type RealWageYearRow = {
  year: number;
  status: RealWageStatus;
  realPct: number | null;
  yearScore: number | null;
  basisScoreYear: number | null;
  provisional: boolean;
  quarters: number[] | null;
  official: number | null;
  base: number | null;
  total: number | null;
  bonuses: number | null;
  explanation: string;
};

const pct = (v: number) =>
  `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

export const PROVISIONAL_LABEL = 'vorläufig (Q1 bis Q3 2026, Destatis)';

/** Kurzbeschreibung der Reallohnentwicklung eines Jahres, mit Quelle Destatis. */
export function realWageChangeText(row: Pick<RealWageYearRow, 'year' | 'realPct' | 'provisional' | 'quarters'>): string {
  if (row.provisional && row.quarters?.length) {
    return `${PROVISIONAL_LABEL}: Reallohnindex ${row.quarters.map(pct).join(', ')} gegenüber dem Vorjahresquartal, alle über 0 %`;
  }
  if (row.realPct == null) return `für ${row.year} gibt es keinen Destatis-Wert zum Reallohnindex (Datenlücke, Reihe beginnt 2008)`;
  return `der Reallohnindex ${row.year} lag bei ${pct(row.realPct)} gegenüber dem Vorjahr (Destatis)`;
}

export const STATUS_LABEL: Record<RealWageStatus, string> = {
  rise: 'Jahresscore über 0: volle Entschädigung plus Boni',
  'no-rise': 'Score 0 oder darunter: Mindestlohn-Basis',
  'gap-data': 'Datenlücke: Mindestlohn-Basis',
  'gap-official': 'Entschädigung fehlt: bisheriges Modell',
  'gap-office': 'nicht im Amt',
};

type ExplainInput = Omit<RealWageYearRow, 'explanation'>;

const scoreFmt = (v: number) =>
  v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });

function jahresscoreChangeText(row: Pick<ExplainInput, 'year' | 'realPct' | 'basisScoreYear' | 'yearScore' | 'provisional' | 'quarters'>): string {
  if (row.provisional && row.quarters?.length) {
    return `${PROVISIONAL_LABEL}, Reallohnindex ${row.quarters.map(pct).join(', ')} gegenüber dem Vorjahresquartal`;
  }
  if (row.basisScoreYear != null && row.basisScoreYear !== row.year) {
    const s = row.yearScore ?? row.realPct;
    if (s != null) {
      return `Der Jahresscore ${row.basisScoreYear} lag bei ${scoreFmt(s)} Punkten`;
    }
    return `es wird der Jahresscore aus ${row.basisScoreYear} verwendet`;
  }
  if (row.yearScore == null && row.realPct == null) {
    return `für ${row.year} fehlen zu viele Indikatoren für einen Jahresscore`;
  }
  const s = row.yearScore ?? row.realPct;
  if (s == null) return `für ${row.year} liegt kein Jahresscore vor`;
  return `der Jahresscore ${row.year} lag bei ${scoreFmt(s)} Punkten`;
}

function scoreYearGap(row: ExplainInput): boolean {
  return row.basisScoreYear != null && row.basisScoreYear !== row.year;
}

/** Erklärung eines Jahres in ganzen Sätzen, so wie sie auf der Mitgliedsseite steht. */
export function explainYear(name: string, row: ExplainInput): string {
  const change = jahresscoreChangeText(row);
  if (row.status === 'gap-office') return `${row.year} war ${name} nicht im Bundestag.`;
  const total = row.total == null ? '' : ` Das Leistungsgehalt ${row.year} beträgt ${formatEur(row.total)} im Monat.`;
  const bonuses = row.bonuses == null ? 'die Boni' : `die Boni von zusammen ${formatEur(row.bonuses)}`;
  if (scoreYearGap(row)) {
    const y = row.basisScoreYear!;
    if (row.status === 'rise') {
      return `${row.year}: Für ${row.year} gibt es keinen eigenen Jahresscore, die Basis folgt dem Jahresscore aus ${y} (über 0). ${change}. Deshalb bekommt ${name} die volle Abgeordnetenentschädigung von ${formatEur(row.base ?? 0)} plus ${bonuses}.${total}`;
    }
    if (row.status === 'no-rise') {
      return `${row.year}: Für ${row.year} gibt es keinen eigenen Jahresscore, die Basis folgt dem Jahresscore aus ${y} (0 oder darunter). ${change}. Deshalb gilt der Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
    }
    if (row.status === 'gap-official') {
      return `${row.year}: Für ${row.year} gibt es keinen eigenen Jahresscore, ${change}, aber die Entschädigung fehlt. Deshalb gilt der Mindestlohn als Basis.${total}`;
    }
    return `${row.year}: Für ${row.year} gibt es keinen eigenen Jahresscore. ${change}. Deshalb gilt der Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
  }
  if (row.status === 'rise') {
    return `${row.year}: Der Jahresscore liegt über 0, ${change}. Deshalb bekommt ${name} die volle Abgeordnetenentschädigung von ${formatEur(row.base ?? 0)} plus ${bonuses}.${total}`;
  }
  if (row.status === 'no-rise') {
    return `${row.year}: Der Jahresscore liegt bei 0 oder darunter, ${change}. Deshalb gilt der Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
  }
  if (row.status === 'gap-official') {
    return `${row.year}: Der Jahresscore wäre positiv, ${change}, aber für dieses Jahr ist keine Abgeordnetenentschädigung hinterlegt. Deshalb gilt der Mindestlohn als Basis.${total}`;
  }
  return `${row.year}: Für den Jahresscore fehlen zu viele Indikatoren, ${change}. Deshalb gilt der Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
}

/** Jahreszeilen eines Mitglieds aus der Detail-Datei, mit Erklärung. */
export function realWageYearRows(name: string, detail: Pick<LeistungDetail, 'timeline'>): RealWageYearRow[] {
  return detail.timeline.map((t: TimelineRow) => {
    const inOffice = t[1] > 0 && t[3] !== null;
    const parts = [t[4], t[5], t[6], t[7], t[8]];
    const base = {
      year: t[0],
      status: (inOffice ? (t[15] ?? 'gap-data') : 'gap-office') as RealWageStatus,
      realPct: t[16] ?? null,
      yearScore: t[22] ?? null,
      basisScoreYear: t[21] ?? null,
      provisional: t[17] === 1,
      quarters: t[18] ?? null,
      official: t[2],
      base: t[3],
      total: inOffice ? t[11] : null,
      bonuses: inOffice ? parts.reduce<number>((s, v) => s + (v ?? 0), 0) : null,
    };
    return { ...base, explanation: explainYear(name, base) };
  });
}

/** Erklärung des aktuellen Leistungsgehalts (Stichtagsjahr). */
export function explainCurrent(name: string, l: Leistung): string | null {
  const r = l.realWageRule;
  if (!r) return null;
  const bonuses = l.totalMonthly - l.baseMonthly;
  return explainYear(name, {
    year: r.year,
    status: r.status,
    realPct: r.realPct,
    yearScore: r.yearScore ?? null,
    basisScoreYear: r.basisScoreYear ?? null,
    provisional: r.provisional === true,
    quarters: r.quarters ? r.quarters.map((q) => q.realPct) : null,
    official: r.official,
    base: l.baseMonthly,
    total: l.totalMonthly,
    bonuses,
  });
}

/**
 * Antwort auf eine Frage in Alltagssprache wie "Was verdient X im Jahr 2022 und warum?".
 * Ohne Jahreszahl antwortet sie für das Stichtagsjahr.
 */
export function answerSalaryQuestion(question: string, name: string, l: Leistung, detail: Pick<LeistungDetail, 'timeline'>): string {
  const m = question.match(/\b(19|20)\d{2}\b/);
  if (!m) return explainCurrent(name, l) ?? '';
  const year = Number(m[0]);
  const row = realWageYearRows(name, detail).find((r) => r.year === year);
  if (!row) return `Für ${name} gibt es für ${year} keinen Eintrag, das liegt außerhalb der Amtszeit.`;
  return row.explanation;
}

export type Country = 'DE' | 'USA' | 'CN';
export const COUNTRY_NAME: Record<Country, string> = { DE: 'Deutschland', USA: 'USA', CN: 'China' };
export const COUNTRY_SOURCE: Record<Country, string> = {
  DE: 'Destatis',
  USA: 'BLS, realer Stundenverdienst',
  CN: 'NBS, reale Lohnentwicklung städtischer nicht privater Einheiten',
};

/** Länderangabe einer Jahreszeile: Status, Veränderung in %, vorläufig (1), Basis */
export type CountryYearRule = [RealWageStatus, number | null, 0 | 1, number];

const pct2 = (v: number) =>
  `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} %`;

function countryChangeText(
  country: Country,
  year: number,
  realPct: number | null,
  provisional: boolean,
  basisScoreYear?: number | null,
): string {
  const src = COUNTRY_SOURCE[country];
  if (basisScoreYear != null && basisScoreYear !== year && realPct != null) {
    return `für ${year} fehlen Indikatoren, die Basis folgt dem Jahresscore ${scoreFmt(realPct)} aus ${basisScoreYear}`;
  }
  if (country === 'DE') {
    if (provisional) return `${PROVISIONAL_LABEL}: Reallohn nur vorläufig`;
    if (realPct == null) return `für ${year} gibt es keinen gültigen Jahresscore`;
    return `Jahresscore ${scoreFmt(realPct)} Punkte`;
  }
  if (provisional) {
    return `vorläufig (Januar bis November 2026 ohne Oktober, BLS): ${realPct == null ? '' : pct2(realPct)} gegenüber denselben Monaten des Vorjahres`;
  }
  if (realPct == null) {
    if (country === 'USA' && year === 2025) return `für 2025 fehlt der Oktoberwert in der BLS-Reihe (Datenlücke)`;
    return `für ${year} gibt es keinen amtlichen Wert für ${COUNTRY_NAME[country]} (Datenlücke)`;
  }
  return `reale Lohnveränderung ${pct2(realPct)} gegenüber dem Vorjahr (${src})`;
}

function ruleSentence(country: Country, year: number, status: RealWageStatus, base: number | null, bonuses: number | null, total: number | null, change: string): string {
  const land = COUNTRY_NAME[country];
  const prefix = country === 'DE' ? `${year}` : `${year} im Vergleich ${land}`;
  const b = bonuses == null ? 'die Boni' : `die Boni von zusammen ${formatEur(bonuses)}`;
  const t = total == null ? '' : ` Ergebnis: ${formatEur(total)} im Monat.`;
  if (status === 'rise') return `${prefix}: Der Jahresscore liegt über 0, ${change}. Deshalb gilt die volle Abgeordnetenentschädigung von ${formatEur(base ?? 0)} plus ${b}.${t}`;
  if (status === 'no-rise') return `${prefix}: Der Jahresscore liegt bei 0 oder darunter, ${change}. Deshalb gilt der Mindestlohn von ${formatEur(base ?? 0)} als Basis plus ${b}.${t}`;
  if (status === 'gap-official') return `${prefix}: Der Score wäre positiv, ${change}, aber die Entschädigung fehlt (Datenlücke). Deshalb gilt der Mindestlohn.${t}`;
  return `${prefix}: Für den Jahresscore fehlen zu viele Indikatoren, ${change}. Deshalb gilt der Mindestlohn von ${formatEur(base ?? 0)} als Basis plus ${b}.${t}`;
}

/** Erklärung der aktuellen Ländervergleiche (Stichtagsjahr). */
export function explainCountryCurrent(l: Leistung, country: 'USA' | 'CN'): string | null {
  const c = l.comparison[country];
  const r = c?.realWageRule;
  if (!c || !r) return null;
  const base = c.baseMonthly ?? r.base;
  const sc = r.score ?? r.realPct;
  return ruleSentence(
    country,
    r.year,
    r.status,
    base,
    c.totalMonthly - base,
    c.totalMonthly,
    countryChangeText(country, r.year, sc, r.provisional === true, r.basisScoreYear),
  );
}

/** Erklärung eines Ländervergleichs für ein Jahr aus der Zeitreihe. */
export function explainCountryYear(detail: Pick<LeistungDetail, 'timeline'>, country: 'USA' | 'CN', year: number): string | null {
  const t = detail.timeline.find((x) => x[0] === year);
  if (!t) return null;
  if (!(t[1] > 0) || t[3] === null) return `${year} war dieses Mitglied nicht im Bundestag.`;
  const c = (country === 'USA' ? t[19] : t[20]) as CountryYearRule | null | undefined;
  if (!c) return null;
  const total = country === 'USA' ? t[13] : t[14];
  return ruleSentence(country, year, c[0], c[3], total == null ? null : total - c[3], total, countryChangeText(country, year, c[1], c[2] === 1));
}

/**
 * Antwort auf Fragen in Alltagssprache wie
 * "Was würde Merz nach chinesischer Reallohn-Regel 2024 bekommen und warum?".
 * Erkennt das Land an Wörtern wie USA, Amerika, China, chinesisch.
 */
export function answerCountryQuestion(question: string, name: string, l: Leistung, detail: Pick<LeistungDetail, 'timeline'>): string {
  const q = question.toLowerCase();
  const country: Country = /china|chinesisch/.test(q) ? 'CN' : /usa|amerika|amerikanisch|\bus[- ]regel/.test(q) ? 'USA' : 'DE';
  if (country === 'DE') return answerSalaryQuestion(question, name, l, detail);
  const m = question.match(/\b(19|20)\d{2}\b/);
  const text = m ? explainCountryYear(detail, country, Number(m[0])) : explainCountryCurrent(l, country);
  return `${name}, ${text ?? 'keine Daten'}`;
}
