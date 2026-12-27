import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { computeLeistung } from './leistung-lib.mjs';
import { buildAllLeistungsindex, toIndexIncomeSeries } from './build-leistungsindex-data.mjs';
import { basisRuleForYear } from './leistungsindex-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
const DE = JSON.parse(fs.readFileSync('data/manual/destatis-reallohn.json', 'utf8'));
const USA = JSON.parse(fs.readFileSync('data/manual/us-bls-reallohn.json', 'utf8'));
const CN = JSON.parse(fs.readFileSync('data/manual/cn-nbs-reallohn.json', 'utf8'));
const byCountry = { DE, USA, CN };
const raw = JSON.parse(fs.readFileSync('data/raw/kaufkraft/kaufkraft-raw.json', 'utf8'));
const cnNbs = JSON.parse(fs.readFileSync('data/manual/cn-nbs.json', 'utf8'));
const idxPack = buildAllLeistungsindex({ cfg, kaufkraftRaw: raw, cnNbs, lastYear: 2026 });
const indexByCountry = Object.fromEntries(
  Object.entries(idxPack.countries).map(([k, v]) => [k, { indexSeries: v.indexSeries, data: v.data }]),
);
const income = toIndexIncomeSeries(idxPack.countries.DE.indexSeries);
const legislature = new Map([[1, { start: '2017-01-01', end: '2026-12-31' }]]);
const mandates = [{ parliament_period: { id: 1 }, start_date: '2017-10-24', end_date: null }];
const events = [];
for (const y of [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]) events.push({ id: `${y}a`, date: `${y}-03-01`, taxDirection: null });
const officialByYear = { 2017: 9435.25, 2018: 9661.99, 2019: 9933.11, 2020: 10083.45, 2021: 10047.88, 2022: 10169.37, 2023: 10458.6, 2024: 10911.19, 2025: 11532.83, 2026: 11833.47 };
const run = (extra = {}) =>
  computeLeistung({
    events,
    contributions: [],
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
    realWage: DE,
    realWageByCountry: byCountry,
    indexByCountry,
    ...extra,
  });

describe('Reallohn-Regel je Land: Daten', () => {
  it('USA: BLS-Werte, 2022 negativ, 2024 positiv, 2025 Lücke, 2026 vorläufig', () => {
    expect(USA.years['2022'].realPct).toBeLessThan(0);
    expect(USA.years['2024'].realPct).toBe(1.0);
    expect(USA.years['2025']).toBeUndefined();
    expect(USA.gaps['2025']).toMatch(/Oktober 2025/);
    expect(USA.years['2026'].provisional).toBe(true);
    expect(USA.sources.length).toBeGreaterThan(0);
  });
  it('China: amtliche NBS-Werte, 2024 berechnet, vor 2014 und 2026 Lücke', () => {
    expect(CN.years['2023'].realPct).toBe(5.5);
    expect(CN.years['2024'].realPct).toBe(2.62);
    expect(CN.years['2013']).toBeUndefined();
    expect(CN.years['2026']).toBeUndefined();
    for (const v of Object.values(CN.years)) expect(v.realPct).toBeGreaterThan(0);
  });
  it('China PISA nur vier Regionen', () => {
    expect(idxPack.pisa.countries.CN.regionNote).toMatch(/Peking/);
  });
});

describe('Leistungsindex je Land: Rechnung', () => {
  it('Vergleich Stichtag 2026: eigene Index-Reihen je Land', () => {
    const r = run();
    const B = r.mindestlohnMonthly;
    const usaRule = basisRuleForYear(2026, idxPack.countries.USA.indexSeries, officialByYear, B, cfg);
    expect(r.comparison.USA.baseMonthly).toBe(usaRule.base);
    expect(r.comparison.CN.wealthBonus).not.toBe(r.comparison.USA.wealthBonus);
  });
  it('Zeitreihe 2020: USA Mindestlohn, China volle Entschädigung', () => {
    const t = Object.fromEntries(run().timeline.map((x) => [x.year, x]));
    expect(t[2020].countries.USA.base).toBeCloseTo(run().mindestlohnMonthly, 6);
    expect(t[2020].countries.CN.base).toBe(10083.45);
  });
  it('Boni im Vergleich bleiben gleich, nur die Basis unterscheidet sich', () => {
    const a = run();
    const b = run({ indexByCountry: null, realWageByCountry: null });
    expect(a.comparison.USA.totalMonthly - a.comparison.USA.baseMonthly).toBeCloseTo(
      b.comparison.USA.totalMonthly - b.comparison.USA.baseMonthly,
      6,
    );
  });
  it('Rente im Vergleich nutzt den jeweiligen Index', () => {
    const r = run();
    expect(r.comparison.CN.pensionRevaluedMonthly).toBeGreaterThan(0);
    expect(r.pension.revaluedMonthly).toBeGreaterThan(0);
  });
});
