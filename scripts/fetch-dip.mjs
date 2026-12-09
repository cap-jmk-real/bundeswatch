#!/usr/bin/env node
/**
 * Holt zu jeder namentlichen Abstimmung (abgeordnetenwatch) die verlinkten Bundestagsdrucksachen
 * aus dem DIP-API des Bundestags (https://search.dip.bundestag.de/api/v1) und die zugehörigen
 * Vorgänge (Gesetzgebung, Beratungsstand, Verkündung, Inkrafttreten).
 *
 * Der DIP-API-Schlüssel ist der öffentliche Schlüssel des Bundestags
 * (https://dip.bundestag.de/über-dip/hilfe/api). Übergabe per Umgebungsvariable DIP_API_KEY.
 * Ohne Schlüssel bricht das Skript ab, bereits committete Daten in data/raw/dip/ bleiben gültig.
 *
 * Ergebnis (inkrementell, schon vorhandene Einträge werden nicht erneut abgefragt):
 *   data/raw/dip/drucksachen.json  { "21/326": { ... } | null }
 *   data/raw/dip/vorgaenge.json    { "322241": { ... } }
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT = path.join(RAW, 'dip');
const API = 'https://search.dip.bundestag.de/api/v1';
const KEY = process.env.DIP_API_KEY;
const DELAY_MS = 250;

if (!KEY) {
  console.error('DIP_API_KEY fehlt (öffentlicher Schlüssel, siehe Skriptkopf). Abbruch.');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dip(urlPath, params = {}) {
  const url = new URL(`${API}${urlPath}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 5; attempt++) {
    await sleep(DELAY_MS);
    const res = await fetch(url, { headers: { Authorization: `ApiKey ${KEY}` } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`DIP HTTP ${res.status} ${urlPath}`);
    return res.json();
  }
  throw new Error(`DIP: zu viele Fehlversuche ${urlPath}`);
}

/** btd/21/078/2107860.pdf -> "21/7860" */
export function drucksacheFromUrl(wp, file) {
  const n = Number(file.slice(wp.length));
  return `${Number(wp)}/${n}`;
}

function drucksachenFromIntro(html) {
  const out = new Set();
  const re = /dserver\.bundestag\.de\/btd\/(\d+)\/\d+\/(\d+)\.pdf/g;
  let m;
  while ((m = re.exec(html ?? ''))) out.add(drucksacheFromUrl(m[1], m[2]));
  return [...out];
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const periodsCfg = JSON.parse(
    await fs.readFile(path.join(ROOT, 'config', 'periods.json'), 'utf8'),
  );
  const drucksachen = await readJson(path.join(OUT, 'drucksachen.json'), {});
  const vorgaenge = await readJson(path.join(OUT, 'vorgaenge.json'), {});

  const wanted = new Set();
  for (const p of periodsCfg.periods) {
    const polls = JSON.parse(
      await fs.readFile(path.join(RAW, `period-${p.id}`, 'polls.json'), 'utf8'),
    );
    for (const poll of polls) {
      for (const d of drucksachenFromIntro(poll.field_intro)) wanted.add(d);
    }
  }
  const todo = [...wanted].filter((d) => !(d in drucksachen));
  console.log(`Drucksachen: ${wanted.size} verlinkt, ${todo.length} neu abzufragen`);

  for (const nr of todo) {
    const body = await dip('/drucksache', { 'f.dokumentnummer': nr });
    const doc = body.documents?.find((d) => d.dokumentnummer === nr);
    drucksachen[nr] = doc
      ? {
          id: doc.id,
          typ: doc.drucksachetyp ?? null,
          titel: doc.titel ?? null,
          datum: doc.datum ?? null,
          urheber: (doc.urheber ?? []).map((u) => u.titel),
          url: doc.fundstelle?.pdf_url ?? null,
          vorgaenge: (doc.vorgangsbezug ?? []).map((v) => ({
            id: v.id,
            titel: v.titel,
            typ: v.vorgangstyp,
          })),
        }
      : null;
  }

  // Vorgänge der Gesetzgebung
  const vorgangIds = new Set();
  for (const d of Object.values(drucksachen)) {
    for (const v of d?.vorgaenge ?? []) {
      if (v.typ === 'Gesetzgebung') vorgangIds.add(v.id);
    }
  }
  const vtodo = [...vorgangIds].filter((id) => !(id in vorgaenge));
  console.log(`Gesetzgebungs-Vorgänge: ${vorgangIds.size}, ${vtodo.length} neu`);
  for (const id of vtodo) {
    const v = await dip(`/vorgang/${id}`);
    vorgaenge[id] = {
      id: v.id,
      titel: v.titel,
      typ: v.vorgangstyp,
      gesta: v.gesta ?? null,
      beratungsstand: v.beratungsstand ?? null,
      abstract: v.abstract ?? null,
      sachgebiete: v.sachgebiet ?? [],
      initiative: v.initiative ?? [],
      inkrafttreten: (v.inkrafttreten ?? []).map((i) => i.datum),
      verkuendung: (v.verkuendung ?? []).map((x) => ({
        datum: x.verkuendungsdatum ?? null,
        fundstelle: x.fundstelle ?? null,
      })),
      url: `https://dip.bundestag.de/vorgang/-/${v.id}`,
    };
  }

  const sortObj = (o) =>
    Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
  await fs.writeFile(
    path.join(OUT, 'drucksachen.json'),
    JSON.stringify(sortObj(drucksachen), null, 1),
  );
  await fs.writeFile(
    path.join(OUT, 'vorgaenge.json'),
    JSON.stringify(sortObj(vorgaenge), null, 1),
  );
  await fs.writeFile(
    path.join(OUT, 'manifest.json'),
    JSON.stringify(
      {
        fetchDate: new Date().toISOString().slice(0, 10),
        source: 'DIP Bundestag API',
        url: 'https://search.dip.bundestag.de/api/v1',
        drucksachen: Object.keys(drucksachen).length,
        vorgaenge: Object.keys(vorgaenge).length,
      },
      null,
      2,
    ),
  );
  console.log('DIP fertig.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
