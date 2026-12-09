#!/usr/bin/env node
/**
 * Holt die Reihe "Reales verfügbares Einkommen der privaten Haushalte je Einwohner" (Deutschland,
 * Index 2008=100) von Eurostat (Tabelle tepsr_wc310, Quelle der Zahlen: Sektorkonten der
 * Volkswirtschaftlichen Gesamtrechnungen, in Deutschland vom Statistischen Bundesamt geliefert).
 * Kein Zugangsschlüssel nötig. Ergebnis: data/raw/income/real-income-de.json
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'data', 'raw', 'income');
const DATASET = 'tepsr_wc310';
const URL_API = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${DATASET}?format=JSON&lang=EN&geo=DE`;

const res = await fetch(URL_API);
if (!res.ok) throw new Error(`Eurostat HTTP ${res.status}`);
const d = await res.json();

const timeIdx = d.dimension.time.category.index;
const byPos = Object.fromEntries(Object.entries(timeIdx).map(([y, i]) => [i, y]));
const series = {};
for (const [pos, val] of Object.entries(d.value)) {
  const year = byPos[pos];
  series[year] = { index2008: val, provisional: Boolean(d.status?.[pos]) };
}
const years = Object.keys(series).map(Number).sort((a, b) => a - b);
const out = {
  dataset: DATASET,
  title: d.label,
  indicator: d.dimension.na_item.category.label,
  geo: 'DE',
  unit: 'Index 2008=100',
  source: `https://ec.europa.eu/eurostat/databrowser/view/${DATASET}/default/table?lang=de`,
  doi: 'https://doi.org/10.2908/TEPSR_WC310',
  licence: 'Eurostat, Nutzung nach Beschluss 2011/833/EU (CC BY 4.0)',
  eurostatUpdated: d.updated,
  fetchDate: new Date().toISOString().slice(0, 10),
  firstYear: years[0],
  lastYear: years[years.length - 1],
  series,
};
await fs.mkdir(OUT, { recursive: true });
await fs.writeFile(path.join(OUT, 'real-income-de.json'), JSON.stringify(out, null, 1));
await fs.writeFile(
  path.join(OUT, 'real-income-de.csv'),
  'jahr,index_2008_100,vorlaeufig\n' +
    years.map((y) => `${y},${series[y].index2008},${series[y].provisional}`).join('\n') +
    '\n',
);
console.log(`Einkommensreihe ${out.firstYear}-${out.lastYear} gespeichert`);
