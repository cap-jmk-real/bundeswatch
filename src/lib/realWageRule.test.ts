import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { answerSalaryQuestion, explainCurrent, realWageYearRows } from './realWageRule';
import type { Leistung, LeistungDetail, SiteData } from '../types';

const site = JSON.parse(fs.readFileSync('public/data/period-161/site-data.json', 'utf8')) as SiteData;
const detail = JSON.parse(fs.readFileSync('public/data/period-161/leistung-detail.json', 'utf8')) as Record<string, LeistungDetail>;
const find = (part: string) => {
  const m = site.members.find((x) => x.slug.startsWith(part));
  if (!m || !m.leistung) throw new Error(`Mitglied ${part} fehlt`);
  return { name: m.name, l: m.leistung as Leistung, d: detail[m.slug] };
};
const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`;

describe('Fragen in Alltagssprache zum Jahresscore', () => {
  it('Was verdient Alice Weidel im Jahr 2022 und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerSalaryQuestion('Was verdient Alice Weidel im Jahr 2022 und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2022)!;
    expect(a).toContain('liegt bei 0 oder darunter');
    expect(a).toContain('Mindestlohn');
    expect(a).toContain(eur(row[11]!));
    expect(row[3]).toBeCloseTo(2409.33, 2);
  });
  it('Was verdient Alice Weidel im Jahr 2023 und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerSalaryQuestion('Was verdient Alice Weidel im Jahr 2023 und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2023)!;
    expect(a).toContain('liegt über 0');
    expect(a).toContain(`volle Abgeordnetenentschädigung von ${eur(10458.6)}`);
    expect(a).toContain(eur(row[11]!));
  });
  it('Was verdient Alice Weidel im Jahr 2024 und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerSalaryQuestion('Was verdient Alice Weidel im Jahr 2024 und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2024)!;
    expect(a).toContain('liegt bei 0 oder darunter');
    expect(a).toContain('-0,09');
    expect(a).toContain('Mindestlohn');
    expect(a).toContain(eur(row[11]!));
  });
  it('Wie viel bekommt Friedrich Merz 2026 und wieso?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerSalaryQuestion('Wie viel bekommt Friedrich Merz 2026 und wieso?', name, l, d);
    expect(a).toContain('keinen eigenen Jahresscore');
    expect(a).toContain('aus 2025');
    expect(a).not.toContain('Der Jahresscore liegt über 0, für 2026 fehlen');
    expect(a).toContain('volle Abgeordnetenentschädigung');
    expect(a).toContain(eur(l.totalMonthly));
  });
  it('Was verdient Friedrich Merz heute?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerSalaryQuestion('Was verdient Friedrich Merz heute?', name, l, d);
    expect(a).toContain('2026');
    expect(a).toContain(eur(l.totalMonthly));
  });
  it('Warum dieser Betrag nennt den Jahresscore der Basis, nicht den Reallohn', () => {
    const { name, l } = find('friedrich-merz');
    const a = explainCurrent(name, l);
    expect(a).toContain('Jahresscore 2025 lag bei +0,41');
    expect(a).not.toContain('+1,53');
    expect(a).not.toContain('Reallohnindex');
  });
  it('Warum ist das Gehalt von Olaf Scholz 2006 so niedrig?', () => {
    const { name, l, d } = find('olaf-scholz');
    const a = answerSalaryQuestion('Warum ist das Gehalt von Olaf Scholz 2006 so niedrig?', name, l, d);
    expect(a).toContain('fehlen zu viele Indikatoren');
    expect(a).toContain('Mindestlohn');
  });
  it('Was verdient Olaf Scholz im Jahr 2010 und warum?', () => {
    const { name, l, d } = find('olaf-scholz');
    const a = answerSalaryQuestion('Was verdient Olaf Scholz im Jahr 2010 und warum?', name, l, d);
    expect(a).toContain('fehlen zu viele Indikatoren');
    expect(a).toContain(eur(2409.33));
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