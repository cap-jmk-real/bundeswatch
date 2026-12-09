#!/usr/bin/env node
/**
 * Holt BIP je Einwohner in konstanten Preisen (Weltbank WDI, NY.GDP.PCAP.KD, konstante 2015 US-Dollar)
 * für Deutschland, USA und China. Dieselbe offene Reihe für alle drei Länder, Grundlage der
 * Vergleichsspalten im Satire-Modul Leistungsgehalt. Kein Zugangsschlüssel nötig.
 * Ergebnis: data/raw/income/gdp-per-capita-wb.json (Aufruf mit Ziel als erstem Argument überschreibbar)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? path.join(__dirname, '..', 'data', 'raw', 'income', 'gdp-per-capita-wb.json');
const cfg = JSON.parse(await fs.readFile(path.join(__dirname, '..', 'config', 'leistungsgehalt.json'), 'utf8'));
const indicator = cfg.comparison.series;
const codes = Object.values(cfg.comparison.countries);
const api = `https://api.worldbank.org/v2/country/${codes.join(';')}/indicator/${indicator}?format=json&per_page=500&date=2004:2025`;

const res = await fetch(api);
if (!res.ok) throw new Error(`Weltbank HTTP ${res.status}`);
const [meta, rows] = await res.json();
const countries = {};
for (const r of rows) {
  if (r.value == null) continue;
  const c = (countries[r.countryiso3code] ??= { name: r.country.value, series: {} });
  c.series[r.date] = { value: Math.round(r.value * 100) / 100 };
}
for (const c of Object.values(countries)) {
  const ys = Object.keys(c.series).map(Number).sort((a, b) => a - b);
  c.firstYear = ys[0];
  c.lastYear = ys[ys.length - 1];
  c.series = Object.fromEntries(ys.map((y) => [String(y), c.series[String(y)]]));
}
const out = {
  indicator,
  title: rows[0]?.indicator?.value ?? 'GDP per capita (constant 2015 US$)',
  source: 'World Bank, World Development Indicators',
  sourceUrl: `https://data.worldbank.org/indicator/${indicator}`,
  apiUrl: api,
  licence: 'CC BY 4.0 (World Bank)',
  countries,
  worldBankLastUpdated: meta.lastupdated,
  fetchDate: new Date().toISOString().slice(0, 10),
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, JSON.stringify(out, null, 1));
console.log(`Weltbank-Reihe ${indicator}: ${Object.keys(countries).join(', ')} gespeichert`);
