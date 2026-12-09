import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { buildCountry, chainFromYoy, fillGaps, toIncomeSeries } from './kaufkraft-lib.mjs';
import { buildKaufkraft } from './kaufkraft-data.mjs';

const cfg = JSON.parse(fs.readFileSync('config/leistungsgehalt.json', 'utf8'));
const raw = JSON.parse(fs.readFileSync('data/raw/kaufkraft/kaufkraft-raw.json', 'utf8'));
const cn = JSON.parse(fs.readFileSync('data/manual/cn-nbs.json', 'utf8'));

describe('geometrische Interpolation', () => {
  it('füllt innere Lücken mit konstanter Jahresrate und markiert sie', () => {
    const r = fillGaps({ 2013: 100, 2016: 133.1, 2017: 140 });
    expect(r.series['2014'].value).toBeCloseTo(110, 10);
    expect(r.series['2015'].value).toBeCloseTo(121, 10);
    expect(r.series['2014'].interpolated).toMatchObject({ method: 'geometrisch', fromYear: 2013, toYear: 2016, fromValue: 100, toValue: 133.1 });
    expect(r.series['2014'].interpolated.annualRate).toBeCloseTo(0.1, 10);
    expect(r.series['2013'].interpolated).toBeUndefined();
    expect(r.series['2016'].interpolated).toBeUndefined();
    expect(r.interpolated.map((x) => x.year)).toEqual([2014, 2015]);
  });
  it('lässt Lücken am Anfang und Ende leer, es gibt keine Extrapolation', () => {
    const r = fillGaps({ 2012: null, 2013: 100, 2014: 105, 2015: undefined });
    expect(Object.keys(r.series)).toEqual(['2013', '2014']);
    expect(r.interpolated).toHaveLength(0);
  });
  it('füllt mehrere getrennte Lücken getrennt', () => {
    const r = fillGaps({ 2010: 1, 2012: 4, 2014: 16 });
    expect(r.series['2011'].value).toBeCloseTo(2, 10);
    expect(r.series['2013'].value).toBeCloseTo(8, 10);
  });
  it('lässt Lücken ohne positive Anker unberührt', () => {
    const r = fillGaps({ 2010: 0, 2012: 5 });
    expect(r.series['2011']).toBeUndefined();
  });
});

describe('Kettung aus Vorjahresraten', () => {
  it('Basisjahr 100, danach Produkt der Raten, Kette endet bei fehlender Rate', () => {
    const lv = chainFromYoy({ 2014: 102, 2015: 101, 2017: 110 }, 2013, 2017);
    expect(lv[2013]).toBe(100);
    expect(lv[2014]).toBeCloseTo(102, 10);
    expect(lv[2015]).toBeCloseTo(103.02, 10);
    expect(lv[2016]).toBeUndefined();
    expect(lv[2017]).toBeUndefined();
  });
});

describe('Kaufkraft eines Landes (Handrechnung)', () => {
  const c = buildCountry({
    wage: { 2013: 1000, 2014: 1100 },
    prices: {
      total: { 2013: 100, 2014: 105 },
      food: { 2013: 100, 2014: 110 },
      housing: { 2013: 100, 2014: 120 },
      transport: { 2013: 100, 2014: 90 },
    },
    weights: { food: 20, housing: 50, transport: 30 },
    ppp: { 2013: 0.5, 2014: 0.5 },
    baseYear: 2013,
    endYear: 2014,
  });
  it('Alltagsindex ist der mit Anteilen gewichtete Mittelwert der Gruppenindizes', () => {
    // 0,2 * 1,10 + 0,5 * 1,20 + 0,3 * 0,90 = 0,22 + 0,60 + 0,27 = 1,09
    expect(c.rows[1].priceFelt).toBeCloseTo(109, 10);
    expect(c.weights.housing).toBeCloseTo(0.5, 10);
  });
  it('amtlicher und gefühlter Reallohn, Basisjahr gleich 100', () => {
    expect(c.rows[0].realFelt).toBeCloseTo(100, 10);
    expect(c.rows[1].realOfficial).toBeCloseTo((110 / 105) * 100, 10);
    expect(c.rows[1].realFelt).toBeCloseTo((110 / 109) * 100, 10);
    expect(c.rows[1].gapPoints).toBeCloseTo((110 / 105 - 110 / 109) * 100, 10);
  });
  it('Lohn in Kaufkraftparität', () => {
    expect(c.rows[1].wagePpp).toBeCloseTo(2200, 10);
  });
  it('liefert die Reihe im Format des Leistungsgehalt-Kerns', () => {
    const s = toIncomeSeries(c, 'realFelt');
    expect(s.firstYear).toBe(2013);
    expect(s.lastYear).toBe(2014);
    expect(s.series['2014'].value).toBeCloseTo((110 / 109) * 100, 10);
  });
  it('markiert gefüllte Jahre in der Zeile und in der Zusammenfassung', () => {
    const g = buildCountry({
      wage: { 2013: 100, 2015: 121 },
      prices: { total: { 2013: 100, 2014: 100, 2015: 100 }, food: { 2013: 100, 2014: 100, 2015: 100 }, housing: { 2013: 100, 2014: 100, 2015: 100 }, transport: { 2013: 100, 2014: 100, 2015: 100 } },
      weights: { food: 1, housing: 1, transport: 1 },
      baseYear: 2013,
      endYear: 2015,
    });
    expect(g.rows[1].interpolated).toEqual(['wage']);
    expect(g.rows[1].wage).toBeCloseTo(110, 10);
    expect(g.interpolated.wage[0]).toMatchObject({ year: 2014, fromYear: 2013, toYear: 2015, fromValue: 100, toValue: 121 });
  });
});

describe('echte Daten', () => {
  const kk = buildKaufkraft({ raw, cn, cfg });
  const base = cfg.kaufkraft.baseYear;
  const end = cfg.kaufkraft.endYear;
  it('alle drei Länder decken Basisjahr bis Endjahr lückenlos ab', () => {
    for (const k of ['DE', 'USA', 'CN']) {
      expect(kk[k].firstYear).toBe(base);
      expect(kk[k].lastYear).toBe(end);
      expect(kk[k].rows).toHaveLength(end - base + 1);
    }
  });
  it('die Handübernahme für China hat keine Lücken und keine interpolierten Werte', () => {
    for (let y = base; y <= end; y++) {
      for (const s of [cn.wage.values, cn.cpiTotalYoY.values, cn.cpiGroupsYoY.food, cn.cpiGroupsYoY.housing, cn.cpiGroupsYoY.transport]) {
        expect(typeof s[String(y)]?.value).toBe('number');
        expect(s[String(y)].url).toMatch(/^https:\/\/www\.stats\.gov\.cn\/sj\/ndsj\//);
        expect(s[String(y)].retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
    expect(kk.CN.interpolated).toEqual({});
  });
  it('Probe gegen die Handrechnung aus den Rohwerten (Deutschland 2024)', () => {
    const de = raw.cpi.values.DEU;
    const w = raw.weights.values.DEU;
    const y = '2025';
    const sum = w.food[y] + w.housing[y] + w.transport[y];
    const felt =
      ((w.food[y] * de.food['2024'] / de.food['2013'] + w.housing[y] * de.housing['2024'] / de.housing['2013'] + w.transport[y] * de.transport['2024'] / de.transport['2013']) / sum) * 100;
    const wage = (raw.wages.values.DEU['2024'] / raw.wages.values.DEU['2013']) * 100;
    const row = kk.DE.rows.at(-1);
    expect(row.priceFelt).toBeCloseTo(felt, 8);
    expect(row.realFelt).toBeCloseTo((wage / felt) * 100, 8);
    expect(row.realOfficial).toBeCloseTo((wage / ((de.total['2024'] / de.total['2013']) * 100)) * 100, 8);
  });
  it('China: Kettung der Jahresraten stimmt mit der Handrechnung überein', () => {
    let lv = 100;
    for (let y = base + 1; y <= end; y++) lv *= cn.cpiTotalYoY.values[String(y)].value / 100;
    expect(kk.CN.rows.at(-1).priceOfficial).toBeCloseTo(lv, 8);
    expect(kk.CN.rows.at(-1).wageIndex).toBeCloseTo((124110 / 51483) * 100, 8);
  });
  it('Gewichte von China: Anteile der drei Gruppen ergeben 1', () => {
    const sum = Object.values(kk.CN.weights).reduce((s, v) => s + v, 0);
    expect(sum).toBeCloseTo(1, 12);
    expect(kk.CN.weights.food).toBeCloseTo(8411 / (8411 + 6263 + 3976), 12);
  });
  it('Kaufkraftparität liegt für alle Länder und Jahre vor', () => {
    for (const k of ['DE', 'USA', 'CN']) for (const r of kk[k].rows) expect(r.wagePpp).toBeGreaterThan(0);
  });
});
