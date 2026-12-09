import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  computeLeistung,
  contributionPoints,
  contributionShare,
  incomeAt,
  mindestlohnAt,
  officialPayByYear,
  outcomeForMember,
  revaluationFactor,
  wealthGrowth,
  yearFractions,
} from './leistung-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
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


describe('Eigener Beitrag', () => {
  it('Typgewichte, angenommen ×2, angenommene Oppositionsinitiative ×3', () => {
    const r = contributionPoints(
      [
        { type: 'Gesetzentwurf', adopted: false, opposition: false },
        { type: 'Antrag', adopted: false, opposition: true },
        { type: 'Antrag', adopted: true, opposition: false },
        { type: 'Änderungsantrag', adopted: true, opposition: true },
      ],
      cfg,
    );
    // 3 + 1 + 1×2 + 2×3
    expect(r.points).toBe(3 + 1 + 2 + 6);
    expect(r.adopted).toBe(2);
    expect(r.oppAdopted).toBe(1);
    expect(r.n).toBe(4);
  });
  it('Regierung und Opposition werden bei gleicher Initiative nicht schlechter gestellt', () => {
    const gov = contributionPoints([{ type: 'Gesetzentwurf', adopted: true, opposition: false }], cfg);
    const opp = contributionPoints([{ type: 'Gesetzentwurf', adopted: true, opposition: true }], cfg);
    expect(opp.points).toBeGreaterThan(gov.points);
    const govRej = contributionPoints([{ type: 'Antrag', adopted: false, opposition: false }], cfg);
    const oppRej = contributionPoints([{ type: 'Antrag', adopted: false, opposition: true }], cfg);
    expect(oppRej.points).toBe(govRej.points);
  });
});

describe('Ergebnis im Zeitraum', () => {
  const events = [];
  for (const y of [2020, 2021, 2022, 2023]) {
    events.push({ id: `${y}a`, date: `${y}-03-01`, taxDirection: y === 2021 ? 1 : null });
    events.push({ id: `${y}b`, date: `${y}-09-01`, taxDirection: null });
  }
  const full = yearFractions(
    [{ parliament_period: { id: 1 }, start_date: '2020-01-01', end_date: null }],
    legislature,
    asOf,
  );
  const half = yearFractions(
    [{ parliament_period: { id: 1 }, start_date: '2022-01-01', end_date: null }],
    legislature,
    asOf,
  );
  it('Voller Zeitraum ergibt Faktor 1, halber Zeitraum 0,5, unabhängig von Fraktion', () => {
    expect(outcomeForMember(events, full, cfg).lawFactor).toBeCloseTo(1, 6);
    expect(outcomeForMember(events, half, cfg).lawFactor).toBeCloseTo(0.5, 2);
  });
  it('Steuerbilanz zählt nur Amtsjahre mit Steuergesetz', () => {
    expect(outcomeForMember(events, full, cfg).taxScore).toBe(1);
    expect(outcomeForMember(events, half, cfg).taxExposure).toBe(0);
    expect(outcomeForMember(events, half, cfg).taxScore).toBe(0);
  });
});

describe('computeLeistung', () => {
  const mandates = [{ parliament_period: { id: 1 }, start_date: '2020-01-01', end_date: null }];
  const events = [];
  for (const y of [2020, 2021, 2022, 2023]) {
    events.push({ id: `${y}a`, date: `${y}-03-01`, taxDirection: y === 2021 ? 1 : null });
    events.push({ id: `${y}b`, date: `${y}-09-01`, taxDirection: null });
  }
  const flat = { firstYear: 2020, lastYear: 2024, series: Object.fromEntries([2020, 2021, 2022, 2023, 2024].map((y) => [y, { value: 100 }])) };
  const usa = { firstYear: 2020, lastYear: 2024, series: Object.fromEntries([2020, 2021, 2022, 2023, 2024].map((y, i) => [y, { value: 100 + 5 * i }])) };
  const cn = { firstYear: 2020, lastYear: 2024, series: Object.fromEntries([2020, 2021, 2022, 2023, 2024].map((y, i) => [y, { value: 100 + 25 * i }])) };
  const series = { DE: income, DE_cmp: income, USA_cmp: usa, CN_cmp: cn };
  const run = (contributions = [], custom = {}) =>
    computeLeistung({
      events,
      contributions,
      mandates,
      legislatureMeta: legislature,
      asOf,
      cfg,
      series,
      ...custom,
    });

  it('Gesetzes- und Steuerteil: Faktor 1 und Bilanz 1 ergeben 30 % und 20 % der Basis', () => {
    const r = run();
    expect(r.outcome.lawFactor).toBeCloseTo(1, 6);
    expect(r.bonusLaws).toBeCloseTo(r.baseMonthly * 0.3, 6);
    expect(r.bonusTaxes).toBeCloseTo(r.baseMonthly * 0.2, 6);
    expect(r.bonusContribution).toBe(0);
  });

  it('Beitrag: logarithmischer Anteil ln(1+Punkte) ÷ ln(1+Median) × 0,5 der Basis', () => {
    const r = run([{ id: '20/1', date: '2022-05-01', type: 'Gesetzentwurf', adopted: true, opposition: true }]);
    // 3 × 3 = 9 Punkte, Referenz 10
    expect(r.contribution.points).toBe(9);
    const share = Math.log(10) / Math.log(11);
    expect(r.contribution.share).toBeCloseTo(share, 10);
    expect(r.bonusContribution).toBeCloseTo(r.baseMonthly * 0.5 * share, 6);
  });

  it('Beitragsanteil: Median ergibt 1, linear proportional, log mit abnehmendem Grenzertrag', () => {
    expect(contributionShare(10, cfg)).toBeCloseTo(1, 10);
    expect(contributionShare(0, cfg)).toBe(0);
    const lin = { ...cfg, contribution: { ...cfg.contribution, scale: 'linear' } };
    expect(contributionShare(20, lin)).toBeCloseTo(2, 10);
    expect(contributionShare(100, cfg)).toBeLessThan(contributionShare(100, lin));
    expect(contributionShare(1000, cfg)).toBeLessThan(3.5);
  });

  it('Wohlstandsanteil folgt dem realen Einkommen seit Eintritt', () => {
    const r = run();
    expect(r.entryYear).toBe(2020);
    expect(r.wealth.growth).toBeCloseTo(0.1, 10);
    expect(r.wealthBonus).toBeCloseTo(r.baseMonthly * 0.1, 6);
  });

  it('Sofort = Basis + halber Bonus + Wohlstand, Gesamt = Sofort + gereifte Langzeitprämie', () => {
    const r = run([{ id: '20/1', date: '2022-05-01', type: 'Antrag', adopted: false, opposition: false }]);
    const expected =
      r.baseMonthly + 0.5 * (r.bonusLaws + r.bonusTaxes + r.bonusContribution) + r.wealthBonus;
    expect(r.immediateMonthly).toBeCloseTo(expected, 6);
    expect(r.totalMonthly).toBeCloseTo(r.immediateMonthly + r.deferredMatured, 6);
  });

  it('Langzeitprämie gereift plus gesperrt ergibt bei konstantem Einkommen genau den aufgeschobenen Anteil', () => {
    const r = run(
      [{ id: '20/1', date: '2022-05-01', type: 'Gesetzentwurf', adopted: false, opposition: false }],
      { series: { DE: flat, DE_cmp: flat, USA_cmp: flat, CN_cmp: flat } },
    );
    expect(r.deferredMatured + r.deferredLocked).toBeCloseTo(
      0.5 * (r.bonusLaws + r.bonusTaxes + r.bonusContribution),
      6,
    );
    expect(r.deferredLocked).toBeGreaterThan(0);
  });

  it('Vergleichsspalten: gleiche Basis- und Ergebnisteile, nur Wohlstand und Fortschreibung unterscheiden sich', () => {
    const r = run([{ id: '20/1', date: '2022-05-01', type: 'Antrag', adopted: true, opposition: false }]);
    const { DE, USA, CN } = r.comparison;
    expect(DE.wealthGrowth).toBeCloseTo(0.1, 10);
    expect(USA.wealthGrowth).toBeCloseTo(0.2, 10);
    expect(CN.wealthGrowth).toBeCloseTo(1, 10);
    // Sofort-Unterschied entspricht nur dem Wohlstandsteil
    expect(USA.immediateMonthly - DE.immediateMonthly).toBeCloseTo(r.baseMonthly * 0.1, 6);
    expect(CN.immediateMonthly - DE.immediateMonthly).toBeCloseTo(r.baseMonthly * 0.9, 6);
    expect(CN.totalMonthly).toBeGreaterThan(USA.totalMonthly);
    expect(USA.totalMonthly).toBeGreaterThan(DE.totalMonthly);
    expect(CN.pensionRevaluedMonthly).toBeGreaterThan(DE.pensionRevaluedMonthly);
  });

  it('Rente: Jahresgesetzesfaktor nutzt dieselbe Bezugsgröße wie das Gehalt', () => {
    const r = run();
    // Jedes Jahr 2 Gesetze, Gesetze je Jahr 2, also Jahresfaktor 1, passend zum Gehaltsfaktor 1
    for (const row of r.pension.rows.filter((x) => x.year <= 2023)) {
      expect(row.lawFactor).toBeCloseTo(1, 6);
    }
    expect(r.outcome.lawFactor).toBeCloseTo(1, 6);
  });

  it('Rente: Erwerb jedes Jahr, Fortschreibung mit realem Einkommen, Deckel 65 %', () => {
    const r = run();
    const sumAccrual = r.pension.rows.reduce((s, x) => s + x.accrual, 0);
    expect(r.pension.flatMonthly).toBeCloseTo(sumAccrual, 6);
    expect(r.pension.revaluedMonthly).toBeGreaterThan(r.pension.flatMonthly * 0.99);
    expect(r.pension.rate).toBeCloseTo(Math.min(r.pension.yearsInOffice * 0.025, 0.65), 6);
    const long = run([], {
      mandates: [{ parliament_period: { id: 1 }, start_date: '1980-01-01', end_date: null }],
    });
    expect(long.pension.rate).toBe(0.65);
  });
});

describe('Jahresreihe', () => {
  it('echte Entschädigung: zeitgewichteter Jahresdurchschnitt über Stufen', () => {
    const steps = [
      { validFrom: '2024-07-01', eur: 11000 },
      { validFrom: '2025-07-01', eur: 12000 },
    ];
    const o = officialPayByYear(steps, 2023, 2026);
    expect(o[2023]).toBeNull();
    // 2024: ab 1. Juli 184 von 366 Tagen
    expect(o[2024]).toBeCloseTo(11000, 6);
    // 2025: 181 Tage 11.000 €, 184 Tage 12.000 €
    expect(o[2025]).toBeCloseTo((181 * 11000 + 184 * 12000) / 365, 6);
    expect(o[2026]).toBe(12000);
  });

  const mandates = [{ parliament_period: { id: 1 }, start_date: '2022-01-01', end_date: '2023-12-31' }];
  const events = [
    { id: 'a', date: '2022-03-01', taxDirection: 1 },
    { id: 'b', date: '2022-09-01', taxDirection: null },
    { id: 'c', date: '2023-03-01', taxDirection: null },
    { id: 'd', date: '2023-09-01', taxDirection: null },
    { id: 'e', date: '2021-03-01', taxDirection: null },
    { id: 'f', date: '2024-03-01', taxDirection: null },
  ];
  const run = (official) =>
    computeLeistung({
      events,
      contributions: [{ id: '20/1', date: '2022-05-01', type: 'Antrag', adopted: false, opposition: false }],
      mandates,
      legislatureMeta: legislature,
      asOf,
      cfg,
      series: { DE: income, DE_cmp: income, USA_cmp: income, CN_cmp: income },
      officialByYear: official,
    });

  it('Zeitreihe: ein Eintrag je Jahr, Gehaltswerte nur im Amt, Bausteine ergeben das Gesamt', () => {
    const r = run({ 2022: 10000, 2023: 11000, 2024: 12000 });
    expect(r.timeline.map((t) => t.year)).toEqual([2022, 2023, 2024]);
    const t22 = r.timeline[0];
    expect(t22.base).toBeCloseTo(r.baseMonthly, 8);
    expect(t22.official).toBe(10000);
    const t24 = r.timeline[2];
    expect(t24.base).toBeNull();
    expect(t24.wealth).toBeNull();
    expect(t24.totals).toBeNull();
    expect(t24.official).toBe(12000);
    // Bausteine ergeben zusammen das Gesamt des Jahres
    const t23 = r.timeline[1];
    const parts = t23.base + t23.laws + t23.taxes + t23.contribution + t23.wealth + t23.deferred;
    expect(parts).toBeCloseTo(t23.totals.main, 6);
    // Das Mandat endet am 31.12.2023. Bis zum Stichtag 2024 reift die Langzeitprämie weiter, deshalb liegt das
    // rückblickende Gesamt von 2023 unter der Hauptrechnung
    expect(t23.totals.main).toBeLessThan(r.totalMonthly);
    expect(t23.totals.USA).toBeCloseTo(t23.totals.main, 6);
  });

  it('Rentenanspruch zum Jahresende: wächst mit dem Erwerb und endet bei der fortgeschriebenen Leistungsrente', () => {
    const r = run({ 2022: 10000, 2023: 11000, 2024: 12000 });
    const claims = r.timeline.map((t) => t.pensionClaim);
    expect(claims[1]).toBeGreaterThan(claims[0]);
    expect(claims[2]).toBeCloseTo(r.pension.revaluedMonthly, 6);
    expect(r.timeline[0].pensionReal).toBeCloseTo(0.025 * 1 * 10000, 4);
  });

  it('Rückblick: frühere Jahre kennen nur Gesetze und Initiativen bis zu diesem Jahr', () => {
    const r = run({});
    // 2022: nur die zwei Gesetze von 2022, 2023: vier Gesetze von 2022 und 2023
    expect(r.timeline[0].laws).toBeLessThan(r.timeline[1].laws);
    expect(r.timeline[0].contribution).toBeGreaterThan(0);
  });

  it('Wohlstand der Reihe: im Eintrittsjahr der Zuwachs bis zum Jahresende, danach weiter bis zum jeweiligen Jahresende', () => {
    const r = run({});
    // Eintritt 2022, Stichtag 31.12.2022, Einkommensjahr 2022
    expect(r.timeline[0].wealth).toBeCloseTo(0, 6);
    const g23 = income.series[2023].index2008 / income.series[2022].index2008 - 1;
    expect(r.timeline[1].wealth).toBeCloseTo(r.baseMonthly * g23, 6);
    expect(r.timeline[0].official).toBeNull();
  });

});
