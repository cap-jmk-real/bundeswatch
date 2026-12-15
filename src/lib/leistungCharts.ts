import type { Leistung, LeistungMeta, Member, TimelineRow } from '../types';

/** Bausteine des Leistungsgehalts in Monatsbeträgen (sofort angerechnet plus gereifte Langzeitprämie). */
export const COMPONENT_KEYS = ['base', 'laws', 'taxes', 'contribution', 'wealth', 'deferred'] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];

export const COMPONENT_LABELS: Record<ComponentKey, string> = {
  base: 'Basis (Mindestlohn oder volle Entschädigung)',
  laws: 'Gesetze im Zeitraum',
  taxes: 'Steuerbilanz im Zeitraum',
  contribution: 'Eigener Beitrag',
  wealth: 'Wohlstand der Bürger',
  deferred: 'Langzeitprämie (gereift)',
};

export const COMPONENT_COLORS: Record<ComponentKey | 'official', string> = {
  base: '#6b7280',
  laws: '#c41e3a',
  taxes: '#b8860b',
  contribution: '#2563eb',
  wealth: '#059669',
  deferred: '#7c3aed',
  official: '#1a1d21',
};

export type Components = Record<ComponentKey, number> & { total: number };
export type Country = 'DE' | 'USA' | 'CN';
export type Variant = 'main' | Country;

const COUNTRY_LABEL: Record<Variant, string> = {
  main: 'Deutschland',
  DE: 'Deutschland',
  USA: 'USA',
  CN: 'China',
};

/**
 * Zerlegt das Gesamt-Leistungsgehalt eines Mitglieds in seine Bausteine. 'main' ist die Hauptrechnung für Deutschland,
 * DE (dieselbe Reihe), USA und CN sind die Vergleichsspalten (gefühlter Reallohn je Land). Gesetze, Steuern und Beitrag sind
 * der sofort angerechnete Teil, die Langzeitprämie ist der gereifte Teil. Die Summe der Bausteine ergibt immer das Gesamt.
 */
export function salaryComponents(l: Leistung, meta: LeistungMeta, variant: Variant = 'main'): Components | null {
  const keep = 1 - meta.longTerm.deferredShare;
  const cmp = variant === 'main' ? null : l.comparison[variant];
  if (variant !== 'main' && !cmp) return null;
  const wealth = cmp ? cmp.wealthBonus : l.wealthBonus;
  const deferred = cmp ? cmp.deferredMatured : l.deferredMatured;
  const c = {
    // Basis nach der Reallohn-Regel des jeweiligen Landes
    base: cmp ? (cmp.baseMonthly ?? l.baseMonthly) : l.baseMonthly,
    laws: keep * l.bonusLaws,
    taxes: keep * l.bonusTaxes,
    contribution: keep * l.bonusContribution,
    wealth,
    deferred,
  };
  const total = COMPONENT_KEYS.reduce((s, k) => s + c[k], 0);
  return { ...c, total };
}

export type SalaryBarRow = {
  label: string;
  official: number;
} & Record<ComponentKey, number>;

/** Zeilen für das gestapelte Balkendiagramm: Leistungsgehalt je Land neben der echten Entschädigung. */
export function salaryBarRows(l: Leistung, meta: LeistungMeta, actualMonthlyPay: number): SalaryBarRow[] {
  const zero = { base: 0, laws: 0, taxes: 0, contribution: 0, wealth: 0, deferred: 0 };
  const rows: SalaryBarRow[] = [];
  for (const v of ['main', 'USA', 'CN'] as Variant[]) {
    const c = salaryComponents(l, meta, v);
    if (!c) continue;
    rows.push({ label: COUNTRY_LABEL[v], official: 0, ...c });
  }
  rows.push({ label: 'Echte Entschädigung', official: actualMonthlyPay, ...zero });
  return rows;
}

export type PensionBarRow = { label: string; value: number; kind: 'leistung' | 'real' | 'attendance' };

/** Balken zur Rente: Leistungsrente je Land neben echter Altersentschädigung und Anwesenheits-Variante. */
export function pensionBarRows(l: Leistung, m: Pick<Member, 'actualPensionMonthly' | 'hypotheticalPensionMonthly'>): PensionBarRow[] {
  const rows: PensionBarRow[] = [{ label: 'Leistungsrente Deutschland', value: l.pensionRevaluedMonthly, kind: 'leistung' }];
  for (const v of ['USA', 'CN'] as Country[]) {
    const c = l.comparison[v];
    if (c) {
      rows.push({
        label: `Leistungsrente ${COUNTRY_LABEL[v]}`,
        value: c.pensionRevaluedMonthly,
        kind: 'leistung',
      });
    }
  }
  rows.push({ label: 'Echte Altersentschädigung (Schätzung)', value: m.actualPensionMonthly, kind: 'real' });
  rows.push({ label: 'Anwesenheits-Variante', value: m.hypotheticalPensionMonthly, kind: 'attendance' });
  return rows;
}

export type PieSlice = { key: ComponentKey; name: string; value: number; share: number };

/**
 * Tortenstücke aus den Bausteinen. Ein Kuchen kann nur positive Anteile zeigen, deshalb stehen negative
 * Bausteine in `negative` und werden im Text genannt. Die Anteile beziehen sich auf die Summe der positiven Bausteine.
 */
export function pieSlices(c: Components): { slices: PieSlice[]; negative: { key: ComponentKey; name: string; value: number }[]; positiveTotal: number } {
  const positive = COMPONENT_KEYS.filter((k) => c[k] > 0);
  const positiveTotal = positive.reduce((s, k) => s + c[k], 0);
  return {
    slices: positive.map((k) => ({ key: k, name: COMPONENT_LABELS[k], value: c[k], share: positiveTotal > 0 ? c[k] / positiveTotal : 0 })),
    negative: COMPONENT_KEYS.filter((k) => c[k] < 0).map((k) => ({ key: k, name: COMPONENT_LABELS[k], value: c[k] })),
    positiveTotal,
  };
}

export type TimelinePoint = {
  year: number;
  inOffice: boolean;
  official: number | null;
  base: number | null;
  laws: number | null;
  taxes: number | null;
  contribution: number | null;
  wealth: number | null;
  deferred: number | null;
  /** Summe der Bausteine des Jahres inklusive gereifter Langzeitprämie */
  total: number | null;
  pensionClaim: number;
  pensionReal: number | null;
};

/**
 * Jahreszeilen aus der Pipeline in Diagrammpunkte. In Jahren ohne Amt bleiben Gehaltswerte und echte
 * Entschädigung leer (null), damit keine Zahl für Zeiten ohne Mandat entsteht. Die Rentenwerte laufen weiter.
 */
export function timelinePoints(rows: TimelineRow[]): TimelinePoint[] {
  return rows.map((r) => {
    const inOffice = r[1] > 0 && r[3] !== null;
    const parts = [r[3], r[4], r[5], r[6], r[7], r[8]];
    const total = inOffice ? parts.reduce<number>((s, v) => s + (v ?? 0), 0) : null;
    return {
      year: r[0],
      inOffice,
      official: inOffice ? r[2] : null,
      base: r[3],
      laws: r[4],
      taxes: r[5],
      contribution: r[6],
      wealth: r[7],
      deferred: r[8],
      total,
      pensionClaim: r[9],
      pensionReal: r[10],
    };
  });
}

export type FactionComponentRow = { faction: string; count: number } & Record<ComponentKey, number> & { total: number };

/** Mittel der Bausteine je Fraktion (Hauptrechnung), aus den berechneten Werten der Mitglieder. */
export function factionComponentAverages(members: Member[], meta: LeistungMeta): FactionComponentRow[] {
  const acc = new Map<string, { n: number; sum: Components }>();
  for (const m of members) {
    if (!m.leistung) continue;
    const c = salaryComponents(m.leistung, meta, 'main');
    if (!c) continue;
    const key = m.faction || m.party;
    const a = acc.get(key) ?? { n: 0, sum: { base: 0, laws: 0, taxes: 0, contribution: 0, wealth: 0, deferred: 0, total: 0 } };
    a.n += 1;
    for (const k of [...COMPONENT_KEYS, 'total'] as const) a.sum[k] += c[k];
    acc.set(key, a);
  }
  return [...acc.entries()]
    .map(([faction, a]) => ({
      faction,
      count: a.n,
      base: a.sum.base / a.n,
      laws: a.sum.laws / a.n,
      taxes: a.sum.taxes / a.n,
      contribution: a.sum.contribution / a.n,
      wealth: a.sum.wealth / a.n,
      deferred: a.sum.deferred / a.n,
      total: a.sum.total / a.n,
    }))
    .sort((a, b) => b.total - a.total);
}

export type FactionCompareRow = { faction: string; count: number; DE: number; USA: number; CN: number; official: number };

/** Mittel je Fraktion für Deutschland, USA und China neben der echten Entschädigung. */
export function factionCompareRows(meta: LeistungMeta): FactionCompareRow[] {
  return meta.factionStats.map((f) => ({
    faction: f.faction,
    count: f.count,
    DE: f.avgComparisonDe,
    USA: f.avgComparisonUsa,
    CN: f.avgComparisonCn,
    official: meta.officialPay.monthlyEur,
  }));
}

/** Kurzer Fraktionsname für Achsen (Silbentrennzeichen entfernt, auf n Zeichen gekürzt). */
export function shortFaction(name: string, n = 18): string {
  const clean = name.replace(/\u00ad/g, '').replace('BÜNDNIS 90/DIE GRÜNEN', 'Grüne').replace('. (Gruppe)', '').replace(' (Gruppe)', '');
  return clean.length > n ? `${clean.slice(0, n - 1)}…` : clean;
}
