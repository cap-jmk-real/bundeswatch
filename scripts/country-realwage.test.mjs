import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { computeLeistung, realWageRuleForYear } from './leistung-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
const DE = JSON.parse(fs.readFileSync('data/manual/destatis-reallohn.json', 'utf8'));
const USA = JSON.parse(fs.readFileSync('data/manual/us-bls-reallohn.json', 'utf8'));
const CN = JSON.parse(fs.readFileSync('data/manual/cn-nbs-reallohn.json', 'utf8'));
const byCountry = { DE, USA, CN };

const yrs = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
const income = { firstYear: 2017, lastYear: 2024, series: Object.fromEntries(yrs.map((y) => [y, { value: 100 }])) };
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
    series: { DE: income, DE_cmp: income, USA_cmp: income, CN_cmp: income },
    officialByYear,
    realWage: DE,
    realWageByCountry: byCountry,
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
  it('Regel je Land: USA 2026 vorläufig ohne Steigerung, China 2026 Lücke, Deutschland 2026 volle Entschädigung', () => {
    const B = 2409.3333333;
    expect(realWageRuleForYear(2026, USA, officialByYear, B).status).toBe('no-rise');
    expect(realWageRuleForYear(2026, CN, officialByYear, B).status).toBe('gap-data');
    expect(realWageRuleForYear(2026, DE, officialByYear, B).base).toBe(11833.47);
    expect(realWageRuleForYear(2025, USA, officialByYear, B).status).toBe('gap-data');
  });
});

describe('Reallohn-Regel je Land: Rechnung', () => {
  it('Vergleich 2026: USA und China mit Mindestlohn-Basis, Deutschland mit voller Entschädigung', () => {
    const r = run();
    expect(r.comparison.DE.baseMonthly).toBe(11833.47);
    expect(r.comparison.USA.baseMonthly).toBeCloseTo(r.mindestlohnMonthly, 8);
    expect(r.comparison.CN.baseMonthly).toBeCloseTo(r.mindestlohnMonthly, 8);
    expect(r.baseMonthly).toBe(11833.47);
  });
  it('Zeitreihe: 2022 USA Mindestlohn, China volle Entschädigung, 2020 USA volle Entschädigung', () => {
    const t = Object.fromEntries(run().timeline.map((x) => [x.year, x]));
    expect(t[2022].countries.USA.status).toBe('no-rise');
    expect(t[2022].countries.USA.base).toBeCloseTo(run().mindestlohnMonthly, 8);
    expect(t[2022].countries.CN.status).toBe('rise');
    expect(t[2022].countries.CN.base).toBe(10169.37);
    expect(t[2020].countries.USA.status).toBe('rise');
    expect(t[2020].countries.USA.base).toBe(10083.45);
  });
  it('Boni im Vergleich bleiben gleich, nur die Basis unterscheidet sich', () => {
    const a = run();
    const b = run({ realWageByCountry: null });
    // ohne Länderdaten gilt weiter die deutsche Regel
    expect(b.comparison.USA.baseMonthly).toBe(11833.47);
    const diff = b.comparison.USA.totalMonthly - a.comparison.USA.totalMonthly;
    expect(diff).toBeCloseTo(11833.47 - a.mindestlohnMonthly, 6);
  });
  it('Rente im Vergleich folgt den Jahreswerten des Landes', () => {
    const a = run();
    const b = run({ realWageByCountry: null });
    expect(a.comparison.CN.pensionRevaluedMonthly).not.toBeCloseTo(b.comparison.CN.pensionRevaluedMonthly, 2);
    expect(a.pension.revaluedMonthly).toBeCloseTo(b.pension.revaluedMonthly, 8);
  });
});
