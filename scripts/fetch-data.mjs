#!/usr/bin/env node
/**
 * Fetches raw JSON from abgeordnetenwatch.de API v2 (CC0).
 * Rate limit: max 1 req/s — 1100ms pause between requests.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readVotesArchive,
  votesArchivePresent,
  writeVotesArchive,
} from './raw-io.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const API = 'https://api.abgeordnetenwatch.de/api/v2';
const BUNDESTAG_PARLIAMENT_ID = 5;
const PAGE_SIZE = 1000;
const DELAY_MS = 1100;

const periodsConfig = JSON.parse(
  await fs.readFile(path.join(ROOT, 'config', 'periods.json'), 'utf8'),
);
const PERIOD_IDS = periodsConfig.periods.map((p) => p.id);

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
    const chunk = body.data;
    all.push(...chunk);
    console.log(`  ${label}: ${all.length}/${total} (page ${page})`);
    if (chunk.length === 0 || all.length >= total) break;
    page += 1;
  }
  if (all.length !== total) {
    console.warn(
      `  ${label}: WARN fetched ${all.length} but API total=${total}`,
    );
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

async function periodDir(periodId) {
  const dir = path.join(RAW_DIR, `period-${periodId}`);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function fetchViewPeriod(periodId, legislaturePeriods) {
  const dir = await periodDir(periodId);
  const meta = periodsConfig.periods.find((p) => p.id === periodId);

  console.log(
    `\n=== Periode ${meta?.wahlperiode}. WP (id ${periodId}) ===`,
  );

  const polls = await fetchPaginated(
    '/polls',
    { field_legislature: periodId },
    `polls-${periodId}`,
  );

  const votes = await fetchPaginated(
    '/votes',
    { 'mandate[entity.parliament_period]': periodId },
    `votes-${periodId}`,
  );

  const currentMandates = await fetchPaginated(
    '/candidacies-mandates',
    { parliament_period: periodId, type: 'mandate' },
    `mandates-${periodId}`,
  );

  const politicians = {};
  const mandateDetails = {};
  for (const m of currentMandates) {
    const pid = m.politician.id;
    const name = m.politician.label;
    politicians[pid] = {
      id: pid,
      label: name,
      party: {
        label: fractionShort(m.fraction_membership?.[0]?.fraction?.label),
      },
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

  await fs.writeFile(path.join(dir, 'polls.json'), JSON.stringify(polls));
  await writeVotesArchive(dir, votes);
  await fs.writeFile(
    path.join(dir, 'current-mandates.json'),
    JSON.stringify(currentMandates),
  );
  await fs.writeFile(
    path.join(dir, 'politicians.json'),
    JSON.stringify(politicians),
  );
  await fs.writeFile(
    path.join(dir, 'mandate-details.json'),
    JSON.stringify(mandateDetails),
  );

  return {
    periodId,
    wahlperiode: meta?.wahlperiode,
    label: meta?.label,
    polls: polls.length,
    votes: votes.length,
    mandates: currentMandates.length,
    apiPollTotal: polls.length,
  };
}

async function migrateLegacyRawLayout() {
  const legacyVotes = path.join(RAW_DIR, 'votes.json');
  const period161 = path.join(RAW_DIR, 'period-161');
  try {
    await fs.access(legacyVotes);
    await fs.access(period161);
  } catch {
    if (
      await fs
        .access(legacyVotes)
        .then(() => true)
        .catch(() => false)
    ) {
      await fs.mkdir(period161, { recursive: true });
      for (const file of [
        'polls.json',
        'votes.json',
        'current-mandates.json',
        'politicians.json',
        'mandate-details.json',
      ]) {
        try {
          await fs.rename(
            path.join(RAW_DIR, file),
            path.join(period161, file),
          );
        } catch {
          /* already moved */
        }
      }
    }
  }
}

async function main() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  await migrateLegacyRawLayout();

  console.log('Fetching legislature periods for Bundestag…');
  const periodsBody = await apiGet('/parliament-periods', {
    parliament: BUNDESTAG_PARLIAMENT_ID,
    type: 'legislature',
    range_end: 50,
  });
  const legislaturePeriods = periodsBody.data;

  console.log('Fetching mandates per legislature (membership years)…');
  const allLegislatureMandates = [];
  for (const period of legislaturePeriods) {
    const chunk = await fetchPaginated(
      '/candidacies-mandates',
      { parliament_period: period.id, type: 'mandate' },
      `all-mandates-${period.id}`,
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

  const periodStats = {};
  for (const periodId of PERIOD_IDS) {
    const periodPath = path.join(RAW_DIR, `period-${periodId}`);
    let skip = false;
    if (process.env.FORCE_FETCH !== '1') {
      skip = await votesArchivePresent(periodPath);
    }
    if (skip) {
      console.log(`\n=== Periode ${periodId}: skipped (cache) ===`);
      const polls = JSON.parse(
        await fs.readFile(path.join(periodPath, 'polls.json'), 'utf8'),
      );
      const votes = await readVotesArchive(periodPath);
      const mandates = JSON.parse(
        await fs.readFile(path.join(periodPath, 'current-mandates.json'), 'utf8'),
      );
      const meta = periodsConfig.periods.find((p) => p.id === periodId);
      periodStats[periodId] = {
        periodId,
        wahlperiode: meta?.wahlperiode,
        polls: polls.length,
        votes: votes.length,
        mandates: mandates.length,
        cached: true,
      };
      continue;
    }
    periodStats[periodId] = await fetchViewPeriod(
      periodId,
      legislaturePeriods,
    );
  }

  const manifest = {
    fetchDate,
    apiBase: API,
    licence: 'CC0 1.0',
    defaultPeriodId: periodsConfig.defaultPeriodId,
    periodStats,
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
  await fs.writeFile(
    path.join(RAW_DIR, 'historical-mandates.json'),
    JSON.stringify(historicalMandatesByPolitician),
  );

  console.log('\nDone. Period counts:', periodStats);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});