import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { answerSalaryQuestion, realWageYearRows } from './realWageRule';
import type { Leistung, LeistungDetail, SiteData } from '../types';

const site = JSON.parse(fs.readFileSync('public/data/period-161/site-data.json', 'utf8')) as SiteData;
const detail = JSON.parse(fs.readFileSync('public/data/period-161/leistung-detail.json', 'utf8')) as Record<string, LeistungDetail>;
const find = (part: string) => {
  const m = site.members.find((x) => x.slug.startsWith(part));
  if (!m || !m.leistung) throw new Error(`Mitglied ${part} fehlt`);
  return { name: m.name, l: m.leistung as Leistung, d: detail[m.slug] };
};
const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`;

describe('Fragen in Alltagssprache zur Reallohn-Regel', () => {
  it('Was verdient Alice Weidel im Jahr 2022 und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerSalaryQuestion('Was verdient Alice Weidel im Jahr 2022 und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2022)!;
    expect(a).toContain('2022 sind die Reallöhne der Bürger nicht gestiegen');
    expect(a).toContain('−4,1 %');
    expect(a).toContain('bisherige Modell mit dem Mindestlohn');
    expect(a).toContain(eur(row[11]!));
    expect(row[3]).toBeCloseTo(2409.33, 2);
  });
  it('Was verdient Alice Weidel im Jahr 2024 und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerSalaryQuestion('Was verdient Alice Weidel im Jahr 2024 und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2024)!;
    expect(a).toContain('2024 sind die Reallöhne der Bürger gestiegen');
    expect(a).toContain('+2,9 %');
    expect(a).toContain(`volle Abgeordnetenentschädigung von ${eur(10911.19)}`);
    expect(a).toContain(eur(row[11]!));
  });
  it('Wie viel bekommt Friedrich Merz 2026 und wieso?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerSalaryQuestion('Wie viel bekommt Friedrich Merz 2026 und wieso?', name, l, d);
    expect(a).toContain('vorläufig (Q1 bis Q3 2026, Destatis)');
    expect(a).toContain('volle Abgeordnetenentschädigung');
    expect(a).toContain(eur(l.totalMonthly));
  });
  it('Was verdient Friedrich Merz heute?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerSalaryQuestion('Was verdient Friedrich Merz heute?', name, l, d);
    expect(a).toContain('2026 sind die Reallöhne der Bürger gestiegen');
    expect(a).toContain(eur(l.totalMonthly));
  });
  it('Warum ist das Gehalt von Olaf Scholz 2006 so niedrig?', () => {
    const { name, l, d } = find('olaf-scholz');
    const a = answerSalaryQuestion('Warum ist das Gehalt von Olaf Scholz 2006 so niedrig?', name, l, d);
    expect(a).toContain('Datenlücke');
    expect(a).toContain('bisherigen Modell mit dem Mindestlohn');
  });
  it('Was verdient Olaf Scholz im Jahr 2010 und warum?', () => {
    const { name, l, d } = find('olaf-scholz');
    const a = answerSalaryQuestion('Was verdient Olaf Scholz im Jahr 2010 und warum?', name, l, d);
    expect(a).toContain('2010 sind die Reallöhne der Bürger gestiegen');
    expect(a).toContain(eur(7668));
  });
  it('Jahresliste: jede Zeile im Amt hat eine Erklärung, Jahre außer Amt nicht', () => {
    const { name, d } = find('friedrich-merz');
    const rows = realWageYearRows(name, d);
    expect(rows.find((r) => r.year === 2015)!.explanation).toContain('nicht im Bundestag');
    expect(rows.find((r) => r.year === 2025)!.status).toBe('rise');
  });
  it('Die Erklärungen sprechen niemanden mit Sie an', () => {
    for (const part of ['friedrich-merz', 'alice-weidel', 'olaf-scholz']) {
      const { name, d } = find(part);
      for (const r of realWageYearRows(name, d)) expect(r.explanation).not.toMatch(/\bSie\b|\bIhre/);
    }
  });
});
