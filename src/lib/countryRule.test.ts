import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { answerCountryQuestion } from './realWageRule';
import type { Leistung, LeistungDetail, SiteData } from '../types';

const site = JSON.parse(fs.readFileSync('public/data/period-161/site-data.json', 'utf8')) as SiteData;
const detail = JSON.parse(fs.readFileSync('public/data/period-161/leistung-detail.json', 'utf8')) as Record<string, LeistungDetail>;
const find = (part: string) => {
  const m = site.members.find((x) => x.slug.startsWith(part));
  if (!m || !m.leistung) throw new Error(`Mitglied ${part} fehlt`);
  return { name: m.name, l: m.leistung as Leistung, d: detail[m.slug] };
};
const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`;

describe('Fragen in Alltagssprache zum Ländervergleich', () => {
  it('Was würde Merz nach chinesischer Reallohn-Regel 2024 bekommen und warum?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerCountryQuestion('Was würde Merz nach chinesischer Reallohn-Regel 2024 bekommen und warum?', name, l, d);
    const row = d.timeline.find((t) => t[0] === 2024)!;
    expect(a).toContain('2024 im Vergleich China: Die Reallöhne sind gestiegen');
    expect(a).toContain('NBS');
    expect(a).toContain('+2,62 %');
    expect(a).toContain(`volle Abgeordnetenentschädigung von ${eur(10911.19)}`);
    expect(a).toContain(eur(row[14]!));
  });
  it('Was würde Weidel nach amerikanischer Reallohn-Regel 2022 bekommen und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerCountryQuestion('Was würde Weidel nach amerikanischer Reallohn-Regel 2022 bekommen und warum?', name, l, d);
    expect(a).toContain('2022 im Vergleich USA: Die Reallöhne sind nicht gestiegen');
    expect(a).toContain('BLS');
    expect(a).toContain('bisherige Modell mit dem Mindestlohn');
  });
  it('Was würde Scholz 2020 im Vergleich mit den USA bekommen?', () => {
    const { name, l, d } = find('olaf-scholz');
    const a = answerCountryQuestion('Was würde Scholz 2020 im Vergleich mit den USA bekommen?', name, l, d);
    // Scholz war 2020 nicht im Amt
    expect(a).toContain('nicht im Bundestag');
  });
  it('Was würde Weidel 2020 im Vergleich mit den USA bekommen und warum?', () => {
    const { name, l, d } = find('alice-weidel');
    const a = answerCountryQuestion('Was würde Weidel 2020 im Vergleich mit den USA bekommen und warum?', name, l, d);
    expect(a).toContain('2020 im Vergleich USA: Die Reallöhne sind gestiegen');
    expect(a).toContain(`volle Abgeordnetenentschädigung von ${eur(10083.45)}`);
  });
  it('Wie sähe das Gehalt von Merz heute nach der chinesischen Regel aus?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerCountryQuestion('Wie sähe das Gehalt von Merz heute nach der chinesischen Regel aus?', name, l, d);
    expect(a).toContain('Datenlücke');
    expect(a).toContain(eur(l.comparison.CN!.totalMonthly));
  });
  it('Wie sähe das Gehalt von Merz heute nach der US-Regel aus?', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerCountryQuestion('Wie sähe das Gehalt von Merz heute nach der US-Regel aus?', name, l, d);
    expect(a).toContain('vorläufig (Januar bis November 2026 ohne Oktober, BLS)');
    expect(a).toContain('nicht gestiegen');
  });
  it('Was verdient Merz 2022 und warum? bleibt die deutsche Antwort', () => {
    const { name, l, d } = find('friedrich-merz');
    const a = answerCountryQuestion('Was verdient Merz 2022 und warum?', name, l, d);
    expect(a).toContain('Destatis');
  });
});
