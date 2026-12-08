#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT_PUBLIC = path.join(ROOT, 'public', 'data');
const CONFIG = path.join(ROOT, 'config', 'compensation.json');
const PERIOD_ID = 161;

function isPresent(vote) {
  return vote === 'yes' || vote === 'no' || vote === 'abstain';
}

function yearsBetween(start, end) {
  if (!start) return 0;
  const s = new Date(start);
  const e = end ? new Date(end) : new Date();
  const ms = e - s;
  if (ms <= 0) return 0;
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

function slugify(name, id) {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base}-${id}`;
}

function fractionShort(label) {
  if (!label) return '—';
  return label
    .replace(/\(Bundestag[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeMembershipYears(historicalMandates, legislatureMeta) {
  let total = 0;
  for (const m of historicalMandates) {
    const pid = m.parliament_period?.id;
    const meta = legislatureMeta.get(pid);
    let start = m.start_date;
    let end = m.end_date;
    if (meta) {
      if (!start) start = meta.start;
      if (!end && pid === PERIOD_ID) end = null;
      else if (!end) end = meta.end;
    }
    if (pid === PERIOD_ID) {
      // handled separately as current period
      continue;
    }
    total += yearsBetween(start, end ?? meta?.end);
  }
  return total;
}

function currentPeriodYears(mandate, legislatureMeta) {
  const meta = legislatureMeta.get(PERIOD_ID);
  const start = mandate.start_date ?? meta?.start ?? '2025-03-25';
  return yearsBetween(start, null);
}

async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(RAW, 'manifest.json'), 'utf8'));
  const polls = JSON.parse(await fs.readFile(path.join(RAW, 'polls.json'), 'utf8'));
  const votes = JSON.parse(await fs.readFile(path.join(RAW, 'votes.json'), 'utf8'));
  const mandateDetails = JSON.parse(
    await fs.readFile(path.join(RAW, 'mandate-details.json'), 'utf8'),
  );
  const politicians = JSON.parse(
    await fs.readFile(path.join(RAW, 'politicians.json'), 'utf8'),
  );
  const historical = JSON.parse(
    await fs.readFile(path.join(RAW, 'historical-mandates.json'), 'utf8'),
  );
  const compensation = JSON.parse(await fs.readFile(CONFIG, 'utf8'));

  const legislatureMeta = new Map(
    (manifest.legislaturePeriods ?? []).map((p) => [p.id, p]),
  );

  const pollById = new Map(
    polls.map((p) => [
      p.id,
      {
        id: p.id,
        label: p.label,
        date: p.field_poll_date,
        accepted: p.field_accepted,
      },
    ]),
  );

  const statsByMandate = new Map();
  const voteTimelineByMandate = new Map();

  for (const v of votes) {
    const mid = v.mandate?.id;
    if (!mid) continue;
    let s = statsByMandate.get(mid);
    if (!s) {
      s = { present: 0, total: 0, fraction: fractionShort(v.fraction?.label) };
      statsByMandate.set(mid, s);
    }
    s.total += 1;
    if (isPresent(v.vote)) s.present += 1;

    let tl = voteTimelineByMandate.get(mid);
    if (!tl) {
      tl = [];
      voteTimelineByMandate.set(mid, tl);
    }
    const poll = pollById.get(v.poll?.id);
    tl.push({
      pollId: v.poll?.id,
      date: poll?.date ?? '',
      label: poll?.label ?? v.poll?.label,
      vote: v.vote,
      present: isPresent(v.vote),
    });
  }

  const members = [];
  const timelines = {};
  const entsch = compensation.abgeordnetenentschaedigungMonthlyEur;
  const { ratePerYear, maxRate } = compensation.pension;

  for (const [midStr, detail] of Object.entries(mandateDetails)) {
    const mid = Number(midStr);
    const pol = politicians[detail.politicianId];
    if (!pol) continue;

    const stats = statsByMandate.get(mid) ?? { present: 0, total: 0, fraction: detail.fraction };
    const rate = stats.total > 0 ? stats.present / stats.total : 1;

    const hist = historical[String(detail.politicianId)] ?? [];
    const yearsBefore = computeMembershipYears(hist, legislatureMeta);
    const currentYears = currentPeriodYears(
      hist.find((h) => h.id === mid) ?? { start_date: detail.startDate },
      legislatureMeta,
    );
    const effectiveYears = yearsBefore + currentYears * rate;

    const hypoPensionRate = Math.min(effectiveYears * ratePerYear, maxRate);
    const fullPensionRate = Math.min(
      (yearsBefore + currentYears) * ratePerYear,
      maxRate,
    );

    const party = pol.party?.label ?? 'parteilos';
    const name = pol.label ?? `${pol.first_name} ${pol.last_name}`;
    const slug = slugify(name, pol.id);

    const timeline = (voteTimelineByMandate.get(mid) ?? []).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    members.push({
      id: pol.id,
      mandateId: mid,
      slug,
      name,
      party,
      faction: stats.fraction || detail.fraction,
      state: detail.state,
      attendanceRate: rate,
      votesPresent: stats.present,
      votesTotal: stats.total,
      membershipYearsTotal: yearsBefore + currentYears,
      membershipYearsBeforePeriod: yearsBefore,
      currentPeriodYears: currentYears,
      effectiveMembershipYears: effectiveYears,
      actualMonthlyPay: entsch,
      hypotheticalMonthlyPay: entsch * rate,
      monthlySavings: entsch * (1 - rate),
      actualPensionMonthly: entsch * fullPensionRate,
      hypotheticalPensionMonthly: entsch * hypoPensionRate,
      profileUrl: pol.abgeordnetenwatch_url,
    });
    timelines[slug] = timeline;
  }

  members.sort((a, b) => a.attendanceRate - b.attendanceRate);

  const avgAttendance =
    members.reduce((s, m) => s + m.attendanceRate, 0) / (members.length || 1);
  const totalSavings = members.reduce((s, m) => s + m.monthlySavings, 0);

  const partyBuckets = new Map();
  for (const m of members) {
    const key = m.faction || m.party;
    let b = partyBuckets.get(key);
    if (!b) {
      b = { faction: key, sum: 0, n: 0 };
      partyBuckets.set(key, b);
    }
    b.sum += m.attendanceRate;
    b.n += 1;
  }
  const partyStats = [...partyBuckets.values()]
    .map((b) => ({
      faction: b.faction,
      avgAttendance: b.sum / b.n,
      count: b.n,
    }))
    .sort((a, b) => a.avgAttendance - b.avgAttendance);

  const siteData = {
    meta: {
      fetchDate: manifest.fetchDate,
      generatedAt: new Date().toISOString(),
      parliamentPeriodId: PERIOD_ID,
      pollCount: polls.length,
      memberCount: members.length,
      voteCount: votes.length,
      dataSources: [
        {
          name: 'abgeordnetenwatch.de API v2',
          url: 'https://www.abgeordnetenwatch.de/api',
          licence: 'CC0 1.0',
        },
        {
          name: 'Deutscher Bundestag (Entschädigung / AbgG)',
          url: 'https://www.bundestag.de',
        },
      ],
    },
    compensation: {
      validFrom: compensation.validFrom,
      abgeordnetenentschaedigungMonthlyEur: entsch,
      kostenpauschaleMonthlyEur: compensation.kostenpauschaleMonthlyEur,
      kostenpauschaleNote: compensation.kostenpauschaleNote,
      pension: compensation.pension,
      sources: compensation.sources,
    },
    overview: {
      avgAttendance,
      totalHypotheticalMonthlySavings: totalSavings,
      totalPolls: polls.length,
    },
    polls: [...pollById.values()].sort((a, b) => a.date.localeCompare(b.date)),
    partyStats,
    members,
  };

  await fs.mkdir(OUT_PUBLIC, { recursive: true });
  const json = JSON.stringify(siteData);
  await fs.writeFile(path.join(OUT_PUBLIC, 'site-data.json'), json);
  await fs.writeFile(
    path.join(OUT_PUBLIC, 'timelines.json'),
    JSON.stringify(timelines),
  );
  console.log(
    `Built dataset: ${members.length} members, ${polls.length} polls, avg attendance ${(avgAttendance * 100).toFixed(1)}%`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});