#!/usr/bin/env node
/**
 * Fetches raw JSON from abgeordnetenwatch.de API v2 (CC0).
 * Rate limit: max 1 req/s — 1100ms pause between requests.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const API = 'https://api.abgeordnetenwatch.de/api/v2';
const PARLIAMENT_PERIOD_ID = 161;
const BUNDESTAG_PARLIAMENT_ID = 5;
const PAGE_SIZE = 1000;
const DELAY_MS = 1100;

const fetchDate = new Date().toISOString().slice(0, 10);

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function apiGet(urlPath, params = {}) {
  const url = new URL(`${API}${urlPath}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    await sleep(DELAY_MS);
    const res = await fetch(url);
    if (res.status === 429) {
      console.warn('429 rate limited, waiting 60s…');
      await sleep(60_000);
      continue;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${url}`);
    }
    return res.json();
  }
  throw new Error(`Failed after retries: ${url}`);
}

async function fetchPaginated(urlPath, params, label) {
  const all = [];
  let page = 0;
  let total = Infinity;
  while (all.length < total) {
    const body = await apiGet(urlPath, {
      ...params,
      page,
      pager_limit: PAGE_SIZE,
    });
    if (body.meta?.status !== 'ok') {
      throw new Error(`${label}: ${body.meta?.status_message}`);
    }
    total = body.meta.result.total ?? 0;
    all.push(...body.data);
    console.log(`  ${label}: ${all.length}/${total}`);
    if (body.data.length === 0) break;
    page += 1;
  }
  return all;
}

function profileSlugFromName(label) {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function extractState(mandate) {
  const list = mandate.electoral_data?.electoral_list;
  const listLabel = list?.name ?? list?.label ?? '';
  const m = listLabel.match(/Landesliste\s+(.+?)(?:\s*\(|$)/i);
  if (m) return m[1].trim();
  return 'Unbekannt';
}

function fractionShort(label) {
  if (!label) return '—';
  return label
    .replace(/\(Bundestag[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });

  console.log('Fetching legislature periods for Bundestag…');
  const periodsBody = await apiGet('/parliament-periods', {
    parliament: BUNDESTAG_PARLIAMENT_ID,
    type: 'legislature',
    range_end: 50,
  });
  const legislaturePeriods = periodsBody.data;

  console.log('Fetching polls…');
  const polls = await fetchPaginated(
    '/polls',
    { field_legislature: PARLIAMENT_PERIOD_ID },
    'polls',
  );

  console.log('Fetching votes (current period)…');
  const votes = await fetchPaginated(
    '/votes',
    { 'mandate[entity.parliament_period]': PARLIAMENT_PERIOD_ID },
    'votes',
  );

  console.log('Fetching current mandates…');
  const currentMandates = await fetchPaginated(
    '/candidacies-mandates',
    { parliament_period: PARLIAMENT_PERIOD_ID, type: 'mandate' },
    'mandates',
  );

  console.log('Fetching mandates per legislature (membership years)…');
  const allLegislatureMandates = [];
  for (const period of legislaturePeriods) {
    const chunk = await fetchPaginated(
      '/candidacies-mandates',
      { parliament_period: period.id, type: 'mandate' },
      `mandates-${period.id}`,
    );
    allLegislatureMandates.push(...chunk);
  }

  const historicalMandatesByPolitician = {};
  for (const m of allLegislatureMandates) {
    const pid = m.politician?.id;
    if (!pid) continue;
    if (!historicalMandatesByPolitician[pid]) {
      historicalMandatesByPolitician[pid] = [];
    }
    historicalMandatesByPolitician[pid].push(m);
  }

  const politicians = {};
  const mandateDetails = {};
  for (const m of currentMandates) {
    const pid = m.politician.id;
    const name = m.politician.label;
    politicians[pid] = {
      id: pid,
      label: name,
      party: { label: fractionShort(m.fraction_membership?.[0]?.fraction?.label) },
      abgeordnetenwatch_url: `https://www.abgeordnetenwatch.de/profile/${profileSlugFromName(name)}`,
    };
    mandateDetails[m.id] = {
      id: m.id,
      politicianId: pid,
      startDate: m.start_date,
      endDate: m.end_date,
      state: extractState(m),
      fraction:
        fractionShort(m.fraction_membership?.[0]?.fraction?.label) ?? '—',
    };
  }

  const manifest = {
    fetchDate,
    apiBase: API,
    licence: 'CC0 1.0',
    parliamentPeriodId: PARLIAMENT_PERIOD_ID,
    counts: {
      polls: polls.length,
      votes: votes.length,
      currentMandates: currentMandates.length,
      politicians: Object.keys(politicians).length,
      legislatureMandateRows: allLegislatureMandates.length,
    },
    legislaturePeriods: legislaturePeriods.map((p) => ({
      id: p.id,
      label: p.label,
      start: p.start_date_period,
      end: p.end_date_period,
    })),
  };

  await fs.writeFile(
    path.join(RAW_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
  );
  await fs.writeFile(path.join(RAW_DIR, 'polls.json'), JSON.stringify(polls));
  await fs.writeFile(path.join(RAW_DIR, 'votes.json'), JSON.stringify(votes));
  await fs.writeFile(
    path.join(RAW_DIR, 'current-mandates.json'),
    JSON.stringify(currentMandates),
  );
  await fs.writeFile(
    path.join(RAW_DIR, 'politicians.json'),
    JSON.stringify(politicians),
  );
  await fs.writeFile(
    path.join(RAW_DIR, 'mandate-details.json'),
    JSON.stringify(mandateDetails),
  );
  await fs.writeFile(
    path.join(RAW_DIR, 'historical-mandates.json'),
    JSON.stringify(historicalMandatesByPolitician),
  );

  console.log('Done.', manifest.counts);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});