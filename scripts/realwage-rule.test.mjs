import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { computeLeistung, realWageRuleForYear } from './leistung-lib.mjs';
import { buildAllLeistungsindex, toIndexIncomeSeries } from './build-leistungsindex-data.mjs';
import { basisRuleForYear, yearScore } from './leistungsindex-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
const realWage = JSON.parse(fs.readFileSync('data/manual/destatis-reallohn.json', 'utf8'));
const history = JSON.parse(fs.readFileSync('config/compensation-history.json', 'utf8'));
const raw = JSON.parse(fs.readFileSync('data/raw/kaufkraft/kaufkraft-raw.json', 'utf8'));
const cn = JSON.parse(fs.readFileSync('data/manual/cn-nbs.json', 'utf8'));
const idxPack = buildAllLeistungsindex({ cfg, kaufkraftRaw: raw, cnNbs: cn, lastYear: 2026 });
const indexByCountry = Object.fromEntries(
  Object.entries(idxPack.countries).map(([k, v]) => [k, { indexSeries: v.indexSeries, data: v.data }]),
);
const indexIncome = toIndexIncomeSeries(idxPack.countries.DE.indexSeries);

const income = indexIncome;
const legislature = new Map([[1, { start: '2017-01-01', end: '2026-12-31' }]]);
const mandates = [{ parliament_period: { id: 1 }, start_date: '2017-10-24', end_date: null }];
const events = [];
for (const y of [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]) {
  events.push({ id: `${y}a`, date: `${y}-03-01`, taxDirection: y === 2022 ? 1 : null });
  events.push({ id: `${y}b`, date: `${y}-09-01`, taxDirection: null });
}
const officialByYear = { 2017: 9435.25, 2018: 9661.99, 2019: 9933.11, 2020: 10083.45, 2021: 10047.88, 2022: 10169.37, 2023: 10458.6, 2024: 10911.19, 2025: 11532.83, 2026: 11833.47 };
const run = (extra = {}) =>
  computeLeistung({
    events,
    contributions: [{ id: '20/1', date: '2022-05-01', type: 'Antrag', adopted: true, opposition: true }],
    mandates,
    legislatureMeta: legislature,
    asOf: new Date('2026-12-14T00:00:00Z'),
    cfg,
    series: {
      DE: income,
      DE_cmp: income,
      USA_cmp: toIndexIncomeSeries(idxPack.countries.USA.indexSeries),
      CN_cmp: toIndexIncomeSeries(idxPack.countries.CN.indexSeries),
    },
    officialByYear,
    realWage,
    indexByCountry,
    ...extra,
  });

describe('Reallohn-Regel je Jahr', () => {
  const B = 13.9 * 40 * 52 / 12;
  it('nimmt die amtlichen Destatis-Werte: 2022 −4,1 %, 2023 +0,2 %, 2021 ±0,0 %', () => {
    expect(realWage.years['2022'].realPct).toBe(-4.1);
    expect(realWage.years['2023'].realPct).toBe(0.2);
    expect(realWage.years['2021'].realPct).toBe(0);
    expect(history.steps.length).toBeGreaterThan(10);
  });
  it('steigende Reallöhne: Basis ist die volle Entschädigung des Jahres', () => {
    const r = realWageRuleForYear(2024, realWage, officialByYear, B);
    expect(r.status).toBe('rise');
    expect(r.base).toBe(10911.19);
  });
  it('keine Steigerung oder genau 0 %: bisheriges Modell mit Mindestlohn', () => {
    expect(realWageRuleForYear(2022, realWage, officialByYear, B).base).toBeCloseTo(B, 8);
    expect(realWageRuleForYear(2021, realWage, officialByYear, B).status).toBe('no-rise');
    expect(realWageRuleForYear(2021, realWage, officialByYear, B).base).toBeCloseTo(B, 8);
  });
  it('vor 2008 Datenlücke, bisheriges Modell', () => {
    const r = realWageRuleForYear(2005, realWage, { 2005: 7009 }, B);
    expect(r.status).toBe('gap-data');
    expect(r.base).toBeCloseTo(B, 8);
  });
  it('2026 vorläufig (Q1 bis Q3 2026, Destatis): alle Quartale über 0 %, Regel greift', () => {
    const r = realWageRuleForYear(2026, realWage, officialByYear, B);
    expect(r.provisional).toBe(true);
    expect(r.quarters.map((q) => q.realPct)).toEqual([1.8, 1.5, 1.3]);
    expect(r.label).toBe('vorläufig (Q1 bis Q3 2026, Destatis)');
    expect(r.base).toBe(11833.47);
  });
  it('Reallohn gestiegen, aber Entschädigung fehlt: Lücke, bisheriges Modell', () => {
    const r = realWageRuleForYear(2024, realWage, {}, B);
    expect(r.status).toBe('gap-official');
    expect(r.base).toBeCloseTo(B, 8);
  });
});

const B = 13.9 * 40 * 52 / 12;

describe('Leistungsindex im Leistungsgehalt', () => {
  it('Stichtag 2026: Basis folgt dem Jahresscore 2025', () => {
    const r = run();
    expect(basisRuleForYear(2026, idxPack.countries.DE.indexSeries, officialByYear, B, cfg).full).toBe(true);
    expect(r.realWageRule.basisScoreYear).toBe(2025);
  });
  it('Zeitreihe: 2022 und 2024 Mindestlohn, 2023 volle Entschädigung', () => {
    const t = Object.fromEntries(run().timeline.map((x) => [x.year, x]));
    expect(t[2022].base).toBeCloseTo(run().mindestlohnMonthly, 8);
    expect(t[2022].realWage.status).toBe('no-rise');
    expect(t[2023].base).toBe(10458.6);
    expect(t[2024].base).toBeCloseTo(run().mindestlohnMonthly, 8);
    expect(t[2024].realWage.status).toBe('no-rise');
    for (const x of Object.values(t)) {
      if (x.base == null) continue;
      expect(x.base + x.laws + x.taxes + x.contribution + x.wealth + x.deferred).toBeCloseTo(x.totals.main, 6);
    }
  });
  it('2024: alle sechs Indikatoren mit Weltbank-Fallback, Score unter 0', () => {
    const row = run().pension.rows.find((r) => r.year === 2024);
    expect(row.core).toBeGreaterThan(run().mindestlohnMonthly * 0.99);
    expect(basisRuleForYear(2024, idxPack.countries.DE.indexSeries, officialByYear, B, cfg).full).toBe(false);
    const ys = yearScore(2024, idxPack.countries.DE.data, cfg);
    expect(ys.present.length).toBe(6);
    expect(ys.changeSources.unemployment).toBe('Weltbank SL.UEM.TOTL.ZS');
  });
});
