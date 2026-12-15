import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  COMPONENT_KEYS,
  factionComponentAverages,
  factionCompareRows,
  pensionBarRows,
  pieSlices,
  salaryBarRows,
  salaryComponents,
  shortFaction,
  timelinePoints,
} from './leistungCharts';
import type { LeistungDetail, SiteData, TimelineRow } from '../types';

const read = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const site = read<SiteData>('public/data/period-161/site-data.json');
const detail = read<Record<string, LeistungDetail>>('public/data/period-161/leistung-detail.json');
const meta = site.leistung!;
const members = site.members.filter((m) => m.leistung);
const merz = site.members.find((m) => m.slug.startsWith('friedrich-merz'))!;

describe('Bausteine des Leistungsgehalts', () => {
  it('die Summe der Bausteine ergibt für alle Mitglieder genau das berechnete Gesamt', () => {
    expect(members.length).toBeGreaterThan(500);
    for (const m of members) {
      const c = salaryComponents(m.leistung!, meta, 'main')!;
      const sum = COMPONENT_KEYS.reduce((s, k) => s + c[k], 0);
      expect(sum).toBeCloseTo(m.leistung!.totalMonthly, 6);
      expect(c.total).toBeCloseTo(m.leistung!.totalMonthly, 6);
    }
  });

  it('gilt auch für die Vergleichsspalten Deutschland, USA und China', () => {
    for (const m of members.slice(0, 200)) {
      for (const v of ['DE', 'USA', 'CN'] as const) {
        const c = salaryComponents(m.leistung!, meta, v)!;
        expect(c.total).toBeCloseTo(m.leistung!.comparison[v]!.totalMonthly, 6);
      }
    }
  });

  it('Gesetze, Steuern und Beitrag sind in allen Ländern gleich, Basis folgt der Reallohn-Regel des Landes, Wohlstand und Langzeitprämie ändern sich', () => {
    const l = merz.leistung!;
    const de = salaryComponents(l, meta, 'main')!;
    const cn = salaryComponents(l, meta, 'CN')!;
    expect(cn.base).toBe(l.comparison.CN!.baseMonthly ?? de.base);
    expect(cn.laws).toBe(de.laws);
    expect(cn.taxes).toBe(de.taxes);
    expect(cn.contribution).toBe(de.contribution);
    expect(cn.wealth).not.toBe(de.wealth);
  });

  it('Deutschland als Vergleichsspalte und als Hauptzahl nutzen dieselbe Reihe und stimmen überein', () => {
    for (const m of members.slice(0, 200)) {
      expect(m.leistung!.comparison.DE!.totalMonthly).toBeCloseTo(m.leistung!.totalMonthly, 6);
      expect(m.leistung!.comparison.DE!.wealthGrowth).toBeCloseTo(m.leistung!.wealthGrowth, 12);
    }
  });

  it('liefert null für ein fehlendes Vergleichsland', () => {
    const l = { ...merz.leistung!, comparison: {} };
    expect(salaryComponents(l, meta, 'USA')).toBeNull();
  });
});

describe('Balkenzeilen', () => {
  it('Gehaltsbalken: drei Länderzeilen plus echte Entschädigung als letzte Zeile', () => {
    const rows = salaryBarRows(merz.leistung!, meta, merz.actualMonthlyPay);
    expect(rows.map((r) => r.label)).toEqual(['Deutschland', 'USA', 'China', 'Echte Entschädigung']);
    const last = rows[rows.length - 1];
    expect(last.official).toBe(merz.actualMonthlyPay);
    expect(COMPONENT_KEYS.every((k) => last[k] === 0)).toBe(true);
    expect(rows[0].official).toBe(0);
  });

  it('Rentenbalken enthalten Leistungsrente je Land, echte Altersentschädigung und Anwesenheits-Variante', () => {
    const rows = pensionBarRows(merz.leistung!, merz);
    expect(rows.filter((r) => r.kind === 'leistung')).toHaveLength(3);
    expect(rows.find((r) => r.kind === 'real')!.value).toBe(merz.actualPensionMonthly);
    expect(rows.find((r) => r.kind === 'attendance')!.value).toBe(merz.hypotheticalPensionMonthly);
    expect(rows[0].value).toBe(merz.leistung!.pensionRevaluedMonthly);
  });
});

describe('Torte', () => {
  it('Anteile der positiven Bausteine summieren sich auf 1, negative stehen getrennt', () => {
    const p = pieSlices({ base: 100, laws: 50, taxes: 0, contribution: 25, wealth: -10, deferred: 25, total: 190 });
    expect(p.slices.map((s) => s.key)).toEqual(['base', 'laws', 'contribution', 'deferred']);
    expect(p.positiveTotal).toBe(200);
    expect(p.slices.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 10);
    expect(p.slices[0].share).toBe(0.5);
    expect(p.negative).toEqual([{ key: 'wealth', name: 'Wohlstand der Bürger', value: -10 }]);
  });

  it('für echte Daten stimmen Torte und Gesamt überein, wenn nichts negativ ist', () => {
    const c = salaryComponents(merz.leistung!, meta, 'main')!;
    const p = pieSlices(c);
    expect(p.negative).toHaveLength(0);
    expect(p.positiveTotal).toBeCloseTo(c.total, 6);
  });
});

describe('Zeitreihe', () => {
  const rows = detail[merz.slug].timeline;
  const pts = timelinePoints(rows);

  it('hat eine Zeile je Jahr vom Eintritt bis zum Stichtagsjahr ohne Lücken', () => {
    const years = pts.map((p) => p.year);
    expect(years[0]).toBe(merz.leistung!.entryYear);
    expect(years[years.length - 1]).toBe(new Date(meta.asOf).getUTCFullYear());
    for (let i = 1; i < years.length; i++) expect(years[i]).toBe(years[i - 1] + 1);
  });

  it('lässt Gehaltswerte in Jahren ohne Mandat leer, die Rente läuft weiter', () => {
    const gap = pts.find((p) => p.year === 2015)!;
    expect(gap.inOffice).toBe(false);
    expect(gap.total).toBeNull();
    expect(gap.official).toBeNull();
    expect(gap.pensionClaim).toBeGreaterThan(0);
  });

  it('Jahressumme ist die Summe der Bausteine, der letzte Rentenwert entspricht der fortgeschriebenen Leistungsrente', () => {
    const y = pts.find((p) => p.year === 2024)!;
    expect(y.inOffice).toBe(true);
    expect(y.total).toBeCloseTo((y.base ?? 0) + (y.laws ?? 0) + (y.taxes ?? 0) + (y.contribution ?? 0) + (y.wealth ?? 0) + (y.deferred ?? 0), 6);
    expect(pts[pts.length - 1].pensionClaim).toBeCloseTo(merz.leistung!.pensionRevaluedMonthly, 1);
  });

  it('echte Entschädigung zeigt die bekannten Stufen und fehlt vor 2001', () => {
    const rowsIn: TimelineRow[] = [
      [2000, 1, null, 2409, 0, 0, 0, 0, 0, 10, null, null, null, null, null],
      [2025, 1, 11532.83, 2409, 0, 0, 0, 0, 0, 20, 100, 4000, 4000, 4100, 4500],
    ];
    const p = timelinePoints(rowsIn);
    expect(p[0].official).toBeNull();
    expect(p[1].official).toBe(11532.83);
    const y2025 = pts.find((x) => x.year === 2025)!;
    // Jahresdurchschnitt 2025: Januar bis Juni 11.227,20 €, ab Juli 11.833,47 €
    expect(y2025.official).toBeGreaterThan(11227.2);
    expect(y2025.official).toBeLessThan(11833.47);
  });
});

describe('Fraktionsdiagramme', () => {
  it('Fraktionsmittel der Bausteine ergibt die Fraktionsmittel des Gesamts aus den Meta-Daten', () => {
    const rows = factionComponentAverages(site.members, meta);
    for (const r of rows) {
      const stat = meta.factionStats.find((f) => f.faction === r.faction)!;
      expect(r.count).toBe(stat.count);
      expect(COMPONENT_KEYS.reduce((s, k) => s + r[k], 0)).toBeCloseTo(stat.avgTotalMonthly, 4);
    }
    const sorted = [...rows].sort((a, b) => b.total - a.total).map((r) => r.faction);
    expect(rows.map((r) => r.faction)).toEqual(sorted);
  });

  it('Vergleichszeilen zeigen Deutschland, USA, China und die echte Entschädigung je Fraktion', () => {
    const rows = factionCompareRows(meta);
    expect(rows).toHaveLength(meta.factionStats.length);
    expect(rows[0].official).toBe(meta.officialPay.monthlyEur);
    expect(rows[0].USA).toBe(meta.factionStats[0].avgComparisonUsa);
  });

  it('kürzt Fraktionsnamen für Achsen', () => {
    expect(shortFaction('BÜNDNIS 90/\u00adDIE GRÜNEN')).toBe('Grüne');
    expect(shortFaction('Die Linke. (Gruppe)')).toBe('Die Linke');
    expect(shortFaction('Eine sehr lange Fraktionsbezeichnung', 10)).toHaveLength(10);
  });
});
