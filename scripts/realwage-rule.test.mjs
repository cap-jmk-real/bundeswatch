import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { computeLeistung, realWageRuleForYear } from './leistung-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
const realWage = JSON.parse(fs.readFileSync('data/manual/destatis-reallohn.json', 'utf8'));
const history = JSON.parse(fs.readFileSync('config/compensation-history.json', 'utf8'));

const income = {
  firstYear: 2017,
  lastYear: 2024,
  series: Object.fromEntries([2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024].map((y) => [y, { value: 100 }])),
};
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
    series: { DE: income, DE_cmp: income, USA_cmp: income, CN_cmp: income },
    officialByYear,
    realWage,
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

describe('Reallohn-Regel im Leistungsgehalt', () => {
  it('Hauptzahl 2026: volle Entschädigung plus dieselben Boni wie im bisherigen Modell', () => {
    const withRule = run();
    const old = run({ realWage: null });
    expect(withRule.baseMonthly).toBe(11833.47);
    expect(withRule.totalMonthly - old.totalMonthly).toBeCloseTo(11833.47 - old.baseMonthly, 6);
    expect(withRule.bonusLaws).toBeCloseTo(old.bonusLaws, 8);
  });
  it('Zeitreihe: je Jahr eigene Basis, 2022 Mindestlohn, 2023 und 2024 volle Entschädigung', () => {
    const t = Object.fromEntries(run().timeline.map((x) => [x.year, x]));
    expect(t[2022].base).toBeCloseTo(run().mindestlohnMonthly, 8);
    expect(t[2022].realWage.status).toBe('no-rise');
    expect(t[2023].base).toBe(10458.6);
    expect(t[2024].base).toBe(10911.19);
    expect(t[2026].realWage.provisional).toBe(true);
    for (const x of Object.values(t)) {
      if (x.base == null) continue;
      expect(x.base + x.laws + x.taxes + x.contribution + x.wealth + x.deferred).toBeCloseTo(x.totals.main, 6);
    }
  });
  it('Rente folgt den Jahreswerten: Kern 2024 steigt um Entschädigung minus Mindestlohn', () => {
    const a = run().pension.rows.find((r) => r.year === 2024);
    const b = run({ realWage: null }).pension.rows.find((r) => r.year === 2024);
    expect(a.core - b.core).toBeCloseTo(10911.19 - run().mindestlohnMonthly, 6);
    expect(run().pension.revaluedMonthly).toBeGreaterThan(run({ realWage: null }).pension.revaluedMonthly);
  });
  it('Ländervergleich folgt derselben Basis', () => {
    const a = run();
    const b = run({ realWage: null });
    for (const c of ['DE', 'USA', 'CN']) {
      expect(a.comparison[c].totalMonthly - b.comparison[c].totalMonthly).toBeCloseTo(11833.47 - b.baseMonthly, 6);
    }
  });
});
