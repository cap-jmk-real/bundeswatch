import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  currentValues,
  distributionStats,
  histogram,
  quantile,
  yearlyDistribution,
  type DistMember,
} from './distribution';
import type { LeistungDetail, SiteData } from '../types';

const read = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const site = read<SiteData>('public/data/period-161/site-data.json');
const detail = read<Record<string, LeistungDetail>>('public/data/period-161/leistung-detail.json');
const members = site.members as unknown as DistMember[];
const slugs = site.members.filter((m) => m.leistung).map((m) => m.slug);
const official = site.compensation.abgeordnetenentschaedigungMonthlyEur;

describe('Quantile und Kennzahlen', () => {
  it('Quantil interpoliert linear', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([5, 1, 3], 0)).toBe(1);
    expect(quantile([5, 1, 3], 1)).toBe(5);
    expect(quantile([10], 0.9)).toBe(10);
  });

  it('Kennzahlen zählen Anteile über und unter der echten Entschädigung', () => {
    const s = distributionStats([100, 200, 300, 400], 250)!;
    expect(s.n).toBe(4);
    expect(s.min).toBe(100);
    expect(s.max).toBe(400);
    expect(s.median).toBe(250);
    expect(s.below).toBe(2);
    expect(s.above).toBe(2);
    expect(s.shareBelow).toBe(0.5);
    expect(distributionStats([], 1)).toBeNull();
  });
});

describe('Ist-Zustand', () => {
  it('nimmt für jedes Mitglied mit Leistungsgehalt genau einen Wert je Land', () => {
    for (const c of ['main', 'USA', 'CN'] as const) {
      expect(currentValues(members, c)).toHaveLength(slugs.length);
    }
    expect(slugs.length).toBeGreaterThan(500);
  });

  it('das letzte Jahr der Zeitreihe entspricht dem Ist-Zustand nur für Mitglieder, die im Stichtagsjahr im Amt sind', () => {
    const active = slugs.filter((s) => {
      const rows = detail[s].timeline;
      const last = rows[rows.length - 1];
      return last && last[1] > 0;
    });
    for (const s of active) {
      const m = site.members.find((x) => x.slug === s)!;
      const last = detail[s].timeline[detail[s].timeline.length - 1];
      expect(last[11]).toBeCloseTo(m.leistung!.totalMonthly, 1);
      expect(last[13]).toBeCloseTo(m.leistung!.comparison.USA!.totalMonthly, 1);
      expect(last[14]).toBeCloseTo(m.leistung!.comparison.CN!.totalMonthly, 1);
    }
  });
});

describe('Histogramm', () => {
  it('nutzt gemeinsame Klassen und zählt alle Werte', () => {
    const bins = histogram({ main: [2100, 2400, 2900], USA: [2600, 5100] }, 500);
    expect(bins[0].from).toBe(2000);
    expect(bins[bins.length - 1].to).toBe(5500);
    expect(bins.reduce((s, b) => s + b.main, 0)).toBe(3);
    expect(bins.reduce((s, b) => s + b.USA, 0)).toBe(2);
    expect(bins.reduce((s, b) => s + b.CN, 0)).toBe(0);
  });

  it('nimmt Zusatzwerte wie die echte Entschädigung in den Bereich auf', () => {
    const bins = histogram({ main: [2100, 2400] }, 500, [11833.47]);
    expect(bins[bins.length - 1].to).toBe(12000);
    expect(bins.some((b) => 11833.47 >= b.from && 11833.47 < b.to)).toBe(true);
  });

  it('ein Wert genau auf einer Klassengrenze fällt in die obere Klasse', () => {
    const bins = histogram({ main: [2500] }, 500);
    const hit = bins.find((b) => b.main === 1)!;
    expect(hit.from).toBe(2500);
  });

  it('für echte Daten liegen alle Mitglieder in den Klassen', () => {
    const vals = {
      main: currentValues(members, 'main'),
      USA: currentValues(members, 'USA'),
      CN: currentValues(members, 'CN'),
    };
    const bins = histogram(vals, 500);
    for (const c of ['main', 'USA', 'CN'] as const) {
      expect(bins.reduce((s, b) => s + b[c], 0)).toBe(vals[c].length);
    }
  });
});

describe('Zeitreihe der Verteilung', () => {
  const series = yearlyDistribution(detail, slugs);

  it('hat aufsteigende Jahre ohne Lücken und zählt je Jahr nur Mitglieder im Amt', () => {
    expect(series.length).toBeGreaterThan(5);
    for (let i = 1; i < series.length; i++) expect(series[i].year).toBe(series[i - 1].year + 1);
    for (const p of series) {
      expect(p.n.main).toBeLessThanOrEqual(slugs.length);
      if (p.n.main > 0) {
        expect(p.main_min!).toBeLessThanOrEqual(p.main_p10!);
        expect(p.main_p10!).toBeLessThanOrEqual(p.main_median!);
        expect(p.main_median!).toBeLessThanOrEqual(p.main_p90!);
        expect(p.main_p90!).toBeLessThanOrEqual(p.main_max!);
        expect(p.main_band).toEqual([p.main_p10, p.main_p90]);
      }
    }
  });

  it('das letzte Jahr entspricht dem Ist-Zustand der im Stichtagsjahr amtierenden Mitglieder', () => {
    const last = series[series.length - 1];
    const vals: number[] = [];
    for (const s of slugs) {
      const rows = detail[s].timeline;
      const r = rows.find((x) => x[0] === last.year);
      if (r && r[1] > 0 && r[11] != null) vals.push(r[11]);
    }
    expect(last.n.main).toBe(vals.length);
    expect(last.main_median).toBeCloseTo(quantile(vals, 0.5), 6);
  });

  it('die echte Entschädigung fehlt vor 2001 und ist danach vorhanden', () => {
    const early = series.find((p) => p.year === 1999);
    if (early) expect(early.official).toBeNull();
    const later = series.find((p) => p.year === 2024);
    expect(later?.official).toBeGreaterThan(10000);
    expect(official).toBeGreaterThan(11000);
  });
});
