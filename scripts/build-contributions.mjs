#!/usr/bin/env node
/**
 * Baut aus den DIP-Aktivitäten (Person ↔ Drucksache) die eigenen Initiativen je Abgeordnetem.
 * Eingabe: data/raw/dip/initiativen/*.jsonl (scripts/fetch-initiatives.py), data/raw/dip/vorgaenge-initiativen.json
 * Ausgabe: data/raw/dip/contributions.json  { politicianId: [ { id, date, type, adopted, opposition, urheber } ] }
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'raw', 'dip');

const ADOPTED = new Set(['Verkündet', 'Verabschiedet', 'Angenommen', 'Im Vermittlungsverfahren', 'Bundesrat hat Zustimmung versagt', 'Bundesrat hat Vermittlungsausschuss nicht angerufen', 'Abgeschlossen']);

export function normName(s) {
  return s
    .split(', MdB')[0]
    .split(', MdEP')[0]
    .replace(/\b(Dr|Prof|h|c|Ing|Dipl|med|rer|nat|jur|phil)\.?(?=\s|$)/g, ' ')
    .replace(/\(.*?\)/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
}

export function factionKey(u) {
  return u
    .replace(/^Fraktion\s+(der\s+)?/, '')
    .replace(/^Gruppe\s+/, '')
    .replace(/\u00ad/g, '')
    .trim();
}

async function readJsonl(file) {
  try {
    const t = await fs.readFile(file, 'utf8');
    return t.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

async function main() {
  const cfg = JSON.parse(await fs.readFile(path.join(ROOT, 'config', 'leistungsgehalt.json'), 'utf8'));
  const historical = JSON.parse(await fs.readFile(path.join(ROOT, 'data', 'raw', 'historical-mandates.json'), 'utf8'));
  const vorgaenge = JSON.parse(await fs.readFile(path.join(DIR, 'vorgaenge-initiativen.json'), 'utf8'));

  const byName = new Map();
  for (const [pid, ms] of Object.entries(historical)) {
    for (const m of ms) {
      const n = normName(m.politician.label);
      if (!byName.has(n)) byName.set(n, pid);
    }
  }

  // Rückfall: erster und letzter Namensteil (Zweitnamen weglassen), nur wenn eindeutig
  const firstLast = new Map();
  for (const [n, pid] of byName) {
    const t = n.split(' ');
    const k = `${t[0]} ${t[t.length - 1]}`;
    if (!firstLast.has(k)) firstLast.set(k, new Set());
    firstLast.get(k).add(pid);
  }
  const lookup = (titel) => {
    const n = normName(titel);
    if (byName.has(n)) return byName.get(n);
    const t = n.split(' ');
    const set = firstLast.get(`${t[0]} ${t[t.length - 1]}`);
    return set && set.size === 1 ? [...set][0] : undefined;
  };

  const files = (await fs.readdir(path.join(DIR, 'initiativen'))).filter((f) => f.endsWith('.jsonl'));
  const rows = [];
  for (const f of files) rows.push(...(await readJsonl(path.join(DIR, 'initiativen', f))));

  const out = {};
  const unmatched = new Map();
  const seen = new Set();
  for (const r of rows) {
    const type = r.art;
    if (!['Gesetzentwurf', 'Antrag', 'Änderungsantrag'].includes(type)) continue;
    const key = `${r.person_id}|${r.nr}|${type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const pid = lookup(r.titel ?? '');
    if (!pid) {
      unmatched.set(r.titel, (unmatched.get(r.titel) ?? 0) + 1);
      continue;
    }
    const wp = Number((r.nr ?? '0/').split('/')[0]);
    const gov = cfg.governmentFactions[String(wp)] ?? [];
    const urheber = (r.urheber ?? []).map(factionKey);
    const factionUrheber = urheber.filter((u) => /SPD|CDU|GRÜNEN|FDP|AfD|LINKE|BSW/i.test(u));
    const opposition = factionUrheber.length > 0 && factionUrheber.every((u) => !gov.includes(u));
    let adopted = false;
    let status = null;
    // Ein Änderungsantrag hängt am Vorgang des Gesetzes oder Antrags, den er ändern will. Dessen Status
    // sagt nichts darüber, ob der Änderungsantrag selbst angenommen wurde. Deshalb zählt ein
    // Änderungsantrag nie als angenommen. Gesetzentwürfe zählen nur im Vorgangstyp Gesetzgebung, Anträge
    // nur im Vorgangstyp Antrag.
    const expectedTyp = { Gesetzentwurf: 'Gesetzgebung', Antrag: 'Antrag' }[type];
    for (const v of r.vorgang ?? []) {
      const vg = vorgaenge[v.id];
      if (vg) {
        status = vg.beratungsstand;
        if (expectedTyp && vg.typ === expectedTyp && ADOPTED.has(vg.beratungsstand)) adopted = true;
      }
    }
    (out[pid] ??= []).push({
      id: r.nr,
      date: r.datum,
      type,
      adopted,
      opposition,
      status,
      urheber,
      wp,
    });
  }
  for (const arr of Object.values(out)) arr.sort((a, b) => a.date.localeCompare(b.date));
  await fs.writeFile(path.join(DIR, 'contributions.json'), JSON.stringify(out));
  await fs.writeFile(
    path.join(DIR, 'contributions-unmatched.json'),
    JSON.stringify([...unmatched.entries()].sort((a, b) => b[1] - a[1]), null, 1),
  );
  console.log(`Beiträge: ${Object.keys(out).length} Personen, ${seen.size} Zuordnungen, ${unmatched.size} Namen ohne Zuordnung`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
