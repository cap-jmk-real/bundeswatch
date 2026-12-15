import type { Leistung, LeistungDetail, TimelineRow } from '../types';
import { formatEur } from './format';

export type RealWageStatus = 'rise' | 'no-rise' | 'gap-data' | 'gap-official' | 'gap-office';

export type RealWageRule = {
  year: number;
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
  rise: 'Reallöhne gestiegen: volle Entschädigung plus Boni',
  'no-rise': 'keine Reallohnsteigerung: bisheriges Modell',
  'gap-data': 'Datenlücke: bisheriges Modell',
  'gap-official': 'Entschädigung fehlt: bisheriges Modell',
  'gap-office': 'nicht im Amt',
};

type ExplainInput = Omit<RealWageYearRow, 'explanation'>;

/** Erklärung eines Jahres in ganzen Sätzen, so wie sie auf der Mitgliedsseite steht. */
export function explainYear(name: string, row: ExplainInput): string {
  const change = realWageChangeText(row);
  if (row.status === 'gap-office') return `${row.year} war ${name} nicht im Bundestag.`;
  const total = row.total == null ? '' : ` Das Leistungsgehalt ${row.year} beträgt ${formatEur(row.total)} im Monat.`;
  const bonuses = row.bonuses == null ? 'die Boni' : `die Boni von zusammen ${formatEur(row.bonuses)}`;
  if (row.status === 'rise') {
    return `${row.year} sind die Reallöhne der Bürger gestiegen, ${change}. Deshalb bekommt ${name} die volle Abgeordnetenentschädigung von ${formatEur(row.base ?? 0)} plus ${bonuses}.${total}`;
  }
  if (row.status === 'no-rise') {
    return `${row.year} sind die Reallöhne der Bürger nicht gestiegen, ${change}. Deshalb gilt das bisherige Modell mit dem Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
  }
  if (row.status === 'gap-official') {
    return `${row.year} sind die Reallöhne gestiegen, ${change}, aber für dieses Jahr ist keine Abgeordnetenentschädigung hinterlegt (Datenlücke). Deshalb gilt das bisherige Modell mit dem Mindestlohn als Basis.${total}`;
  }
  return `${row.year} lässt sich die Reallohn-Regel nicht prüfen, ${change}. Deshalb bleibt es beim bisherigen Modell mit dem Mindestlohn von ${formatEur(row.base ?? 0)} als Basis plus ${bonuses}.${total}`;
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
