import type { LeistungDetail, TimelineRow } from '../types';

export const DIST_COUNTRIES = ['main', 'USA', 'CN'] as const;
export type DistCountry = (typeof DIST_COUNTRIES)[number];

export const DIST_LABELS: Record<DistCountry, string> = {
  main: 'Deutschland',
  USA: 'USA',
  CN: 'China',
};

export const DIST_COLORS: Record<DistCountry, string> = {
  main: '#6b7280',
  USA: '#2563eb',
  CN: '#c41e3a',
};

/** Spalte des Leistungsgehalts gesamt in der Jahreszeile: 11 Deutschland (Eurostat), 13 USA, 14 China. */
const TOTAL_COL: Record<DistCountry, number> = { main: 11, USA: 13, CN: 14 };

export type DistMember = {
  slug: string;
  faction: string;
  leistung: {
    totalMonthly: number;
    comparison: Partial<Record<'DE' | 'USA' | 'CN', { totalMonthly: number }>>;
  } | null;
};

/** Aktueller Stand (Ist-Zustand) des Leistungsgehalts je Mitglied für ein Land. */
export function currentValues(members: DistMember[], country: DistCountry): number[] {
  const out: number[] = [];
  for (const m of members) {
    if (!m.leistung) continue;
    const v = country === 'main' ? m.leistung.totalMonthly : m.leistung.comparison[country]?.totalMonthly;
    if (typeof v === 'number' && Number.isFinite(v)) out.push(v);
  }
  return out;
}

/** Quantil mit linearer Interpolation zwischen den Nachbarwerten (wie numpy, Standard). q von 0 bis 1. */
export function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export type DistStats = {
  n: number;
  min: number;
  p10: number;
  median: number;
  p90: number;
  max: number;
  above: number;
  below: number;
  equal: number;
  shareAbove: number;
  shareBelow: number;
};

/** Kennzahlen einer Verteilung und Anteil über und unter der echten Entschädigung. */
export function distributionStats(values: number[], official: number): DistStats | null {
  if (!values.length) return null;
  const above = values.filter((v) => v > official + 0.005).length;
  const below = values.filter((v) => v < official - 0.005).length;
  return {
    n: values.length,
    min: Math.min(...values),
    p10: quantile(values, 0.1),
    median: quantile(values, 0.5),
    p90: quantile(values, 0.9),
    max: Math.max(...values),
    above,
    below,
    equal: values.length - above - below,
    shareAbove: above / values.length,
    shareBelow: below / values.length,
  };
}

export type HistBin = { from: number; to: number; label: string } & Record<DistCountry, number>;

const fmt = (v: number) => Math.round(v).toLocaleString('de-DE');

/**
 * Gemeinsame Klassen (Bins) für alle Länder, damit die Verteilungen vergleichbar sind. Die Klassen beginnen bei
 * einem Vielfachen der Breite und enden oberhalb des größten Werts. Die echte Entschädigung wird nicht in die
 * Klassen gezwungen, sie wird über includeValues in den Bereich aufgenommen und erscheint als Linie.
 */
export function histogram(
  valuesByCountry: Partial<Record<DistCountry, number[]>>,
  binWidth = 500,
  includeValues: number[] = [],
): HistBin[] {
  const all = [...DIST_COUNTRIES.flatMap((c) => valuesByCountry[c] ?? []), ...includeValues];
  if (!all.length) return [];
  const lo = Math.floor(Math.min(...all) / binWidth) * binWidth;
  // Obergrenze so, dass auch ein Wert genau auf einer Klassengrenze noch in eine eigene Klasse fällt
  const hi = (Math.floor(Math.max(...all) / binWidth) + 1) * binWidth;
  const bins: HistBin[] = [];
  for (let from = lo; from < Math.max(hi, lo + binWidth); from += binWidth) {
    const to = from + binWidth;
    bins.push({ from, to, label: `${fmt(from)} bis ${fmt(to)}`, main: 0, USA: 0, CN: 0 });
  }
  for (const c of DIST_COUNTRIES) {
    for (const v of valuesByCountry[c] ?? []) {
      const i = Math.min(bins.length - 1, Math.max(0, Math.floor((v - lo) / binWidth)));
      bins[i][c] += 1;
    }
  }
  return bins;
}

export type YearPoint = {
  year: number;
  official: number | null;
  n: Record<DistCountry, number>;
} & {
  [K in `${DistCountry}_${'p10' | 'median' | 'p90' | 'min' | 'max'}`]: number | null;
} & {
  [K in `${DistCountry}_band`]: [number, number] | null;
};

/**
 * Zeitreihe der Verteilung: je Kalenderjahr und Land die Werte aller Mitglieder, die in diesem Jahr im Amt waren
 * (rückblickendes Leistungsgehalt zum Jahresende, im Stichtagsjahr zum Datenstand), mit Median, P10, P90, Min und Max.
 */
export function yearlyDistribution(
  details: Record<string, Pick<LeistungDetail, 'timeline'>>,
  slugs: string[],
): YearPoint[] {
  const byYear = new Map<number, { official: number | null; vals: Record<DistCountry, number[]> }>();
  for (const slug of slugs) {
    const rows: TimelineRow[] = details[slug]?.timeline ?? [];
    for (const r of rows) {
      const inOffice = r[1] > 0;
      if (!inOffice) continue;
      const y = byYear.get(r[0]) ?? { official: r[2], vals: { main: [], USA: [], CN: [] } };
      if (y.official == null && r[2] != null) y.official = r[2];
      for (const c of DIST_COUNTRIES) {
        const v = r[TOTAL_COL[c]];
        if (typeof v === 'number') y.vals[c].push(v);
      }
      byYear.set(r[0], y);
    }
  }
  return [...byYear.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, d]) => {
      const p: Record<string, unknown> = { year, official: d.official, n: { main: 0, USA: 0, CN: 0 } };
      for (const c of DIST_COUNTRIES) {
        const v = d.vals[c];
        (p.n as Record<string, number>)[c] = v.length;
        if (v.length) {
          p[`${c}_p10`] = quantile(v, 0.1);
          p[`${c}_median`] = quantile(v, 0.5);
          p[`${c}_p90`] = quantile(v, 0.9);
          p[`${c}_min`] = Math.min(...v);
          p[`${c}_max`] = Math.max(...v);
          p[`${c}_band`] = [quantile(v, 0.1), quantile(v, 0.9)];
        } else {
          for (const k of ['p10', 'median', 'p90', 'min', 'max']) p[`${c}_${k}`] = null;
          p[`${c}_band`] = null;
        }
      }
      return p as YearPoint;
    });
}
