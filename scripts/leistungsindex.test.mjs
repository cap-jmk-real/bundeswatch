import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { buildAllLeistungsindex } from './build-leistungsindex-data.mjs';
import { basisRuleForYear, yearScore, levelYearDelta } from './leistungsindex-lib.mjs';
import { computeLeistung } from './leistung-lib.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
cfg.contribution.referencePoints = 10;
const raw = JSON.parse(fs.readFileSync('data/raw/kaufkraft/kaufkraft-raw.json', 'utf8'));
const cn = JSON.parse(fs.readFileSync('data/manual/cn-nbs.json', 'utf8'));
const pack = buildAllLeistungsindex({ cfg, kaufkraftRaw: raw, cnNbs: cn, lastYear: 2026 });
const indexByCountry = Object.fromEntries(
  Object.entries(pack.countries).map(([k, v]) => [k, { indexSeries: v.indexSeries, data: v.data }]),
);
const officialByYear = { 2022: 10169.37, 2023: 10458.6, 2024: 10911.19, 2025: 11532.83, 2026: 11833.47 };
const B = 13.9 * 40 * 52 / 12;

describe('Leistungsindex Deutschland', () => {
  it('Jahresscore 2025 amtlich wie im Konzept (+0,41), Basis volle Entschädigung', () => {
    const de = pack.countries.DE.indexSeries.series['2025'];
    expect(de.score).toBeCloseTo(0.41, 2);
    const rule = basisRuleForYear(2025, pack.countries.DE.indexSeries, officialByYear, B, cfg);
    expect(rule.full).toBe(true);
    expect(rule.base).toBe(11532.83);
  });
  it('2021 Reallöhne stagnieren, Score folgt aus allen sechs Indikatoren', () => {
    expect(pack.countries.DE.data.realWagePct[2021]).toBe(0);
    expect(typeof pack.countries.DE.indexSeries.series['2021'].score).toBe('number');
  });
  it('2022 negativer Score, Mindestlohn-Basis', () => {
    expect(pack.countries.DE.indexSeries.series['2022'].score).toBeLessThan(0);
    expect(basisRuleForYear(2022, pack.countries.DE.indexSeries, officialByYear, B, cfg).full).toBe(false);
  });
  it('weniger als vier Indikatoren: Datenlücke', () => {
    const data = { ...pack.countries.DE.data, gdpPct: {}, unemploymentPct: {}, lifeExpectancy: {}, livingAufschlagPp: {}, educationPerYear: {}, realWagePct: { 2020: 1 } };
    expect(yearScore(2020, data, cfg).status).toBe('gap');
  });
});

describe('Leistungsindex in computeLeistung', () => {
  const income = {
    firstYear: 2013,
    lastYear: 2026,
    series: Object.fromEntries(
      Object.keys(pack.countries.DE.indexSeries.series).map((y) => [y, { value: pack.countries.DE.indexSeries.series[y].value }]),
    ),
  };
  const run = () =>
    computeLeistung({
      events: [],
      contributions: [],
      mandates: [{ parliament_period: { id: 1 }, start_date: '2017-10-24', end_date: null }],
      legislatureMeta: new Map([[1, { start: '2017-01-01', end: '2026-12-31' }]]),
      asOf: new Date('2026-12-14T00:00:00Z'),
      cfg,
      series: { DE: income, DE_cmp: income, USA_cmp: income, CN_cmp: income },
      officialByYear,
      indexByCountry,
    });
  it('liefert für jedes Mitglied einen Gesamtbetrag', () => {
    const r = run();
    expect(r.totalMonthly).toBeGreaterThan(0);
    expect(r.realWageRule.status).toBe('rise');
    expect(r.realWageRule.basisScoreYear).toBe(2025);
  });
});

describe('Basis bei Datenlücke im Stichtagsjahr', () => {
  it('2026 nutzt den Jahresscore von 2025', () => {
    const rule = basisRuleForYear(2026, pack.countries.DE.indexSeries, officialByYear, B, cfg);
    expect(rule.scoreYearGap).toBe(true);
    expect(rule.basisScoreYear).toBe(2025);
    expect(rule.full).toBe(true);
  });
});

describe('China Bildung', () => {
  it('kein Bildungsbeitrag vor 2018', () => {
    expect(pack.countries.CN.data.educationPerYear[2017]).toBeUndefined();
    expect(pack.countries.CN.data.educationPerYear[2019]).toBeDefined();
  });
});

describe('Deutschland 2024 Quellen-Fallback', () => {
  it('Arbeitslosigkeit und Lebenserwartung über Weltbank 2023 bis 2024', () => {
    const data = pack.countries.DE.data;
    const wbU = data.unemploymentWb;
    const wbL = data.lifeExpectancyWb;
    expect(wbU[2024]).toBeCloseTo(3.4, 1);
    expect(wbL[2024]).toBeCloseTo(80.793, 2);
    const u = levelYearDelta(2024, data.unemploymentPct, data.unemploymentSources, data.unemploymentWb);
    const le = levelYearDelta(2024, data.lifeExpectancy, data.lifeExpectancySources, data.lifeExpectancyWb);
    expect(u?.citation).toBe('worldbank');
    expect(le?.citation).toBe('worldbank');
    const ys = yearScore(2024, data, cfg);
    expect(ys.present).toContain('unemployment');
    expect(ys.present).toContain('lifeExpectancy');
    expect(ys.changeSources.unemployment).toBe('Weltbank SL.UEM.TOTL.ZS');
    expect(ys.changeSources.lifeExpectancy).toBe('Weltbank SP.DYN.LE00.IN');
  });
  it('2025 Arbeitslosigkeit und Lebenserwartung nur Destatis zu Destatis', () => {
    const data = pack.countries.DE.data;
    const ys = yearScore(2025, data, cfg);
    expect(ys.changeSources.unemployment).toBe('Destatis ILO');
    expect(ys.changeSources.lifeExpectancy).toBe('Destatis Periodensterbetafeln');
  });
});

describe('USA Basis-Stichtag 2026', () => {
  it('folgt Jahresscore 2024 wegen Lücke 2025', () => {
    const rule = basisRuleForYear(2026, pack.countries.USA.indexSeries, officialByYear, B, cfg);
    expect(rule.basisScoreYear).toBe(2024);
  });
});