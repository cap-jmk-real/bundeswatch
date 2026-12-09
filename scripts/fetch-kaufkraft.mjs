#!/usr/bin/env node
/**
 * Holt die offenen Reihen für den Kaufkraft-Index (Deutschland und USA) und die Kaufkraftparität (alle drei Länder).
 * Quellen:
 *  - OECD, Average annual wages (DSD_EARNINGS@AV_AN_WAGE), nominal, nationale Währung
 *  - OECD, Consumer price indices (DSD_PRICES@DF_PRICES_ALL), Jahresindizes gesamt und nach Gruppen
 *  - ILOSTAT, Warenkorbgewichte (DF_CPI_NWGT_COI_RT)
 *  - Weltbank, PA.NUS.PRVT.PP (Kaufkraftparität private Konsumausgaben, Landeswährung je internationalem Dollar)
 * China kommt nicht von hier, sondern aus data/manual/cn-nbs.json (Handübernahme aus dem Jahrbuch des NBS).
 * Kein Zugangsschlüssel nötig. Ergebnis: data/raw/kaufkraft/kaufkraft-raw.json (Ziel als erstes Argument überschreibbar).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import https from 'node:https';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? path.join(__dirname, '..', 'data', 'raw', 'kaufkraft', 'kaufkraft-raw.json');
const START = 2012;
const OECD = 'https://sdmx.oecd.org/public/rest/data';
const ILO = 'https://sdmx.ilo.org/rest/data';

/** Minimaler CSV-Parser mit Anführungszeichen. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

/** GET über IPv4 (manche Netze verlieren IPv6-Verbindungen zu den SDMX-Servern). */
function httpGet(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'bundeswatch-fetch/1.0', ...headers }, family: 4, timeout: 60000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung')));
    req.on('error', reject);
  });
}

async function getText(url, accept) {
  let last;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await httpGet(url, { Accept: accept });
      if (res.status === 200) return res.text;
      last = `HTTP ${res.status} bei ${url}`;
    } catch (e) {
      last = `${e.message} bei ${url}`;
    }
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  throw new Error(last);
}

const getCsv = async (url, accept) => parseCsv(await getText(url, accept));

const num = (v) => (v === '' || v == null ? null : Number(v));
const put = (obj, k1, k2, v) => {
  (obj[k1] ??= {})[k2] = v;
};

// 1. OECD Durchschnittslohn nominal
const wageUrl = `${OECD}/OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE/DEU+USA......?startPeriod=${START}`;
const wageRows = await getCsv(wageUrl, 'application/vnd.sdmx.data+csv');
const wages = {};
for (const r of wageRows) {
  if (r.MEASURE !== 'WG' || r.PRICE_BASE !== 'V' || !['EUR', 'USD'].includes(r.UNIT_MEASURE)) continue;
  put(wages, r.REF_AREA, r.TIME_PERIOD, num(r.OBS_VALUE));
}

// 2. OECD Verbraucherpreise nach Gruppen (Jahresindex)
const GROUPS = { total: '_T', food: 'CP01', housing: 'CP04', transport: 'CP07' };
const cpi = {};
const cpiUrls = {};
for (const [name, code] of Object.entries(GROUPS)) {
  const url = `${OECD}/OECD.SDD.TPS,DSD_PRICES@DF_PRICES_ALL,1.0/DEU+USA.A.N.CPI.IX.${code}.N._Z?startPeriod=${START}`;
  cpiUrls[name] = url;
  const rows = await getCsv(url, 'application/vnd.sdmx.data+csv');
  for (const r of rows) {
    cpi[r.REF_AREA] ??= {};
    put(cpi[r.REF_AREA], name, r.TIME_PERIOD, num(r.OBS_VALUE));
  }
}

// 3. ILOSTAT Gewichte
const wUrl = `${ILO}/ILO,DF_CPI_NWGT_COI_RT/DEU+USA...?startPeriod=2013`;
const wRows = await getCsv(wUrl, 'application/vnd.sdmx.data+csv;version=1.0.0');
const weights = {};
const wCode = { COI_COICOP_CP01: 'food', COI_COICOP_CP04: 'housing', COI_COICOP_CP07: 'transport' };
for (const r of wRows) {
  const g = wCode[r.COI];
  if (!g) continue;
  weights[r.REF_AREA] ??= {};
  put(weights[r.REF_AREA], g, r.TIME_PERIOD, num(r.OBS_VALUE));
}

// 4. Weltbank Kaufkraftparität privater Konsum
const ppUrl = 'https://api.worldbank.org/v2/country/DEU;USA;CHN/indicator/PA.NUS.PRVT.PP?format=json&per_page=500&date=2012:2025';
const [ppMeta, ppRows] = JSON.parse(await getText(ppUrl, 'application/json'));
const ppp = {};
for (const r of ppRows) if (r.value != null) put(ppp, r.countryiso3code, r.date, r.value);

const out = {
  fetchDate: new Date().toISOString().slice(0, 10),
  wages: {
    title: 'Durchschnittlicher Jahreslohn, Vollzeitäquivalent, brutto, nominal (OECD)',
    source: 'OECD, Average annual wages',
    sourceUrl: 'https://data-explorer.oecd.org/?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_EARNINGS%40AV_AN_WAGE&df[ag]=OECD.ELS.SAE',
    apiUrl: wageUrl,
    licence: 'OECD Terms and Conditions, Namensnennung',
    unit: { DEU: 'EUR', USA: 'USD' },
    values: wages,
  },
  cpi: {
    title: 'Verbraucherpreisindex, Jahresdurchschnitt: gesamt, Lebensmittel (CP01), Wohnen samt Energie (CP04), Verkehr (CP07)',
    source: 'OECD, Consumer price indices (CPIs), COICOP 1999',
    sourceUrl: 'https://data-explorer.oecd.org/?lc=en&df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_PRICES%40DF_PRICES_ALL&df[ag]=OECD.SDD.TPS',
    apiUrls: cpiUrls,
    licence: 'OECD Terms and Conditions, Namensnennung',
    values: cpi,
  },
  weights: {
    title: 'Anteile am amtlichen Warenkorb in Prozent (Gewichte der Verbraucherpreisindizes)',
    source: 'ILOSTAT, CPI weights by COICOP division',
    sourceUrl: 'https://ilostat.ilo.org/data/',
    apiUrl: wUrl,
    licence: 'CC BY 4.0 (ILO)',
    values: weights,
  },
  ppp: {
    indicator: 'PA.NUS.PRVT.PP',
    title: ppRows[0]?.indicator?.value ?? 'PPP conversion factor, private consumption (LCU per international $)',
    source: 'World Bank, International Comparison Program und WDI',
    sourceUrl: 'https://data.worldbank.org/indicator/PA.NUS.PRVT.PP',
    apiUrl: ppUrl,
    licence: 'CC BY 4.0 (World Bank)',
    worldBankLastUpdated: ppMeta.lastupdated,
    values: ppp,
  },
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, JSON.stringify(out, null, 1));
console.log(`Kaufkraft-Rohdaten gespeichert: ${OUT}`);
