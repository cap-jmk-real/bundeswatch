#!/usr/bin/env node
/**
 * Legt für die Leistungsgehalt-Seiten eigene index.html mit passenden Meta- und OG-Angaben an,
 * damit Vorschauen (Messenger, Suchmaschinen) ohne JavaScript den Satirehinweis zeigen.
 * nginx liefert sie über try_files $uri/ aus, die SPA übernimmt danach das Routing.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SATIRE = 'Satire. Hypothetische Rechnung mit offener Formel, keine Bewertung realer Leistung.';

const pages = [
  {
    dir: 'leistungsgehalt',
    title: 'Leistungsgehalt (Satire) | Bundeswatch',
    description: `${SATIRE} Wie hoch wäre das Gehalt von Bundestagsabgeordneten, wenn es beim Mindestlohn beginnt und nach beschlossenen Gesetzen, Steuern und dem realen Einkommen der Bürger wächst?`,
  },
  {
    dir: 'leistungsgehalt/methodik',
    title: 'Methodik Leistungsgehalt (Satire) | Bundeswatch',
    description: `${SATIRE} Offene Formel, Quellen und Grenzen des Leistungsgehalt-Gedankenspiels.`,
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const html = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');

for (const p of pages) {
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/s, `$1${esc(p.description)}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/s, `$1${esc(p.title)}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/s, `$1${esc(p.description)}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/s, `$1https://bundeswatch.d3bu7.com/${p.dir}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/s, `$1${esc(p.description)}$2`);
  const dir = path.join(DIST, p.dir);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'index.html'), out);
}
console.log(`Meta-Seiten erzeugt: ${pages.map((p) => p.dir).join(', ')}`);
