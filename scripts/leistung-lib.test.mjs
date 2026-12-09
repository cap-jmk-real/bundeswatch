import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  computeLeistung,
  incomeAt,
  lawCredit,
  mindestlohnAt,
  revaluationFactor,
  taxCredit,
  wealthGrowth,
  yearFractions,
} from './leistung-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
const income = {
  firstYear: 2020,
  lastYear: 2024,
  series: {
    2020: { index2008: 100 },
    2021: { index2008: 100 },
    2022: { index2008: 90 },
    2023: { index2008: 100 },
    2024: { index2008: 110 },
  },
};
const legislature = new Map([
  [1, { start: '2020-01-01', end: '2024-12-31' }],
]);
const asOf = new Date('2024-12-31T00:00:00Z');

describe('Mindestlohn', () => {
  it('nimmt 13,90 € bis Ende 2026 und 14,60 € ab 2027, 173,33 Stunden', () => {
    const a = mindestlohnAt(cfg, new Date('2026-12-09T00:00:00Z'));
    expect(a.hourlyEur).toBe(13.9);
    expect(a.monthlyEur).toBeCloseTo(2409.33, 2);
    const b = mindestlohnAt(cfg, new Date('2027-01-01T00:00:00Z'));
    expect(b.hourlyEur).toBe(14.6);
    expect(b.monthlyEur).toBeCloseTo(2530.67, 2);
  });
});

describe('Einkommensreihe', () => {
  it('klemmt Jahre auf den Rand und berechnet Zuwachs und Fortschreibung', () => {
    expect(incomeAt(income, 1999)).toBe(100);
    expect(incomeAt(income, 2030)).toBe(110);
    const w = wealthGrowth(income, 2022);
    expect(w.growth).toBeCloseTo(110 / 90 - 1, 10);
    expect(wealthGrowth(income, 2010).clampedToSeriesStart).toBe(true);
    expect(revaluationFactor(income, 2023)).toBeCloseTo(1.1, 10);
  });
});

describe('Gutschriften', () => {
  it('Gesetze: nur Ja zählt', () => {
    expect(lawCredit('yes')).toBe(1);
    expect(lawCredit('no')).toBe(0);
    expect(lawCredit('no_show')).toBe(0);
  });
  it('Steuern sind symmetrisch', () => {
    expect(taxCredit(1, 'yes')).toBe(1);
    expect(taxCredit(1, 'no')).toBe(-1);
    expect(taxCredit(-1, 'yes')).toBe(-1);
    expect(taxCredit(-1, 'no')).toBe(1);
    expect(taxCredit(1, 'abstain')).toBe(0);
  });
});

describe('Amtsjahre', () => {
  it('verteilt ein Mandat auf Kalenderjahre', () => {
    const f = yearFractions(
      [{ parliament_period: { id: 1 }, start_date: '2021-07-01', end_date: null }],
      legislature,
      asOf,
    );
    expect(f.get(2021)).toBeCloseTo(184 / 365, 3);
    expect(f.get(2022)).toBeCloseTo(1, 5);
    expect(f.get(2024)).toBeCloseTo(1, 2);
  });
});

describe('computeLeistung', () => {
  const mandates = [{ parliament_period: { id: 1 }, start_date: '2020-01-01', end_date: null }];
  const pollMeta = new Map([
    [1, { counted: true, taxDirection: null }],
    [2, { counted: true, taxDirection: 1 }],
    [3, { counted: false, taxDirection: null }],
  ]);
  const run = (votes) =>
    computeLeistung({
      records: votes.map(([pollId, vote], i) => ({ pollId, vote, date: `2022-0${i + 1}-15` })),
      pollMeta,
      mandates,
      legislatureMeta: legislature,
      asOf,
      cfg,
      income,
    });

  it('lauter Ja-Stimmen: Gesetzesbonus 60 %, Steuerbonus 40 %', () => {
    const r = run([[1, 'yes'], [2, 'yes'], [3, 'yes']]);
    expect(r.lawN).toBe(2);
    expect(r.lawShare).toBe(1);
    expect(r.taxScore).toBe(1);
    expect(r.bonusLaws).toBeCloseTo(r.baseMonthly * 0.6, 6);
    expect(r.bonusTaxes).toBeCloseTo(r.baseMonthly * 0.4, 6);
  });

  it('Nein bei Steuerentlastung ergibt Malus, nicht gezählte Abstimmungen werden ignoriert', () => {
    const r = run([[1, 'no'], [2, 'no'], [3, 'yes']]);
    expect(r.lawShare).toBe(0);
    expect(r.taxScore).toBe(-1);
    expect(r.bonusTaxes).toBeLessThan(0);
  });

  it('Wohlstandsanteil folgt dem realen Einkommen seit Eintritt', () => {
    const r = run([[1, 'yes']]);
    expect(r.entryYear).toBe(2020);
    expect(r.wealth.growth).toBeCloseTo(0.1, 10);
    expect(r.wealthBonus).toBeCloseTo(r.baseMonthly * 0.1, 6);
  });

  it('sofortiges Gehalt = Basis + halber Bonus + Wohlstand, Langzeitprämie getrennt', () => {
    const r = run([[1, 'yes'], [2, 'yes']]);
    const expected =
      r.baseMonthly + 0.5 * (r.bonusLaws + r.bonusTaxes) + r.wealthBonus;
    expect(r.immediateMonthly).toBeCloseTo(expected, 6);
    expect(r.deferredMatured + r.deferredLocked).toBeGreaterThan(0);
    expect(r.totalMonthly).toBeCloseTo(r.immediateMonthly + r.deferredMatured, 6);
  });

  it('Rente: Erwerb jedes Jahr, Fortschreibung mit realem Einkommen, Deckel 65 %', () => {
    const r = run([[1, 'yes']]);
    const sumAccrual = r.pension.rows.reduce((s, x) => s + x.accrual, 0);
    expect(r.pension.flatMonthly).toBeCloseTo(sumAccrual, 6);
    expect(r.pension.revaluedMonthly).toBeGreaterThan(0);
    expect(r.pension.rate).toBeCloseTo(Math.min(r.pension.yearsInOffice * 0.025, 0.65), 6);
    const long = computeLeistung({
      records: [],
      pollMeta,
      mandates: [{ parliament_period: { id: 1 }, start_date: '1980-01-01', end_date: null }],
      legislatureMeta: legislature,
      asOf,
      cfg,
      income,
    });
    expect(long.pension.rate).toBe(0.65);
  });
});
