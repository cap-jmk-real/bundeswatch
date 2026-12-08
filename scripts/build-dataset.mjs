#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mandateDurationYears,
  membershipYearsInPeriod,
  pensionEffectiveYears,
  totalMembershipYears,
} from './membership-lib.mjs';
import { readVotesArchive } from './raw-io.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT_PUBLIC = path.join(ROOT, 'public', 'data');
const CONFIG = path.join(ROOT, 'config', 'compensation.json');
const PERIODS_CONFIG = path.join(ROOT, 'config', 'periods.json');

function isPresent(vote) {
  return vote === 'yes' || vote === 'no' || vote === 'abstain';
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

function referenceDateForPeriod(periodId, legislatureMeta) {
  const meta = legislatureMeta.get(periodId);
  if (meta?.end) return new Date(meta.end);
  return new Date();
}

async function buildPeriod(
  periodId,
  periodMeta,
  historical,
  legislatureMeta,
  compensation,
  manifest,
) {
  const dir = path.join(RAW, `period-${periodId}`);
  const polls = JSON.parse(
    await fs.readFile(path.join(dir, 'polls.json'), 'utf8'),
  );
  const votes = await readVotesArchive(dir);
  const mandateDetails = JSON.parse(
    await fs.readFile(path.join(dir, 'mandate-details.json'), 'utf8'),
  );
  const politicians = JSON.parse(
    await fs.readFile(path.join(dir, 'politicians.json'), 'utf8'),
  );

  const refDate = referenceDateForPeriod(periodId, legislatureMeta);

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

    const stats = statsByMandate.get(mid) ?? {
      present: 0,
      total: 0,
      fraction: detail.fraction,
    };
    const rate = stats.total > 0 ? stats.present / stats.total : 1;

    const hist = historical[String(detail.politicianId)] ?? [];
    const membershipYears = totalMembershipYears(hist, legislatureMeta, refDate);
    const yearsInViewed = membershipYearsInPeriod(
      hist,
      periodId,
      legislatureMeta,
      refDate,
    );
    const effectiveYears = pensionEffectiveYears(
      membershipYears,
      yearsInViewed,
      rate,
    );

    const fullPensionRate = Math.min(membershipYears * ratePerYear, maxRate);
    const hypoPensionRate = Math.min(effectiveYears * ratePerYear, maxRate);

    const party = pol.party?.label ?? 'parteilos';
    const name = pol.label;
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
      membershipYears,
      membershipYearsInViewedPeriod: yearsInViewed,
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
      parliamentPeriodId: periodId,
      wahlperiode: periodMeta.wahlperiode,
      wahlperiodeLabel: periodMeta.label,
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
      pension: {
        ...compensation.pension,
        pensionPayNote: compensation.pension.pensionPayNote,
      },
      sources: compensation.sources,
    },
    overview: {
      avgAttendance,
      totalHypotheticalMonthlySavings: totalSavings,
      totalPolls: polls.length,
    },
    partyStats,
    members,
  };

  const outDir = path.join(OUT_PUBLIC, `period-${periodId}`);
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(
    path.join(outDir, 'site-data.json'),
    JSON.stringify(siteData),
  );
  await fs.writeFile(
    path.join(outDir, 'timelines.json'),
    JSON.stringify(timelines),
  );

  return {
    periodId,
    wahlperiode: periodMeta.wahlperiode,
    polls: polls.length,
    members: members.length,
    votes: votes.length,
    avgAttendance,
  };
}

async function main() {
  const manifest = JSON.parse(
    await fs.readFile(path.join(RAW, 'manifest.json'), 'utf8'),
  );
  const historical = JSON.parse(
    await fs.readFile(path.join(RAW, 'historical-mandates.json'), 'utf8'),
  );
  const compensation = JSON.parse(await fs.readFile(CONFIG, 'utf8'));
  const periodsCfg = JSON.parse(await fs.readFile(PERIODS_CONFIG, 'utf8'));

  const legislatureMeta = new Map(
    (manifest.legislaturePeriods ?? []).map((p) => [p.id, p]),
  );

  const built = [];
  for (const p of periodsCfg.periods) {
    built.push(
      await buildPeriod(
        p.id,
        p,
        historical,
        legislatureMeta,
        compensation,
        manifest,
      ),
    );
  }

  const catalog = {
    defaultPeriodId: periodsCfg.defaultPeriodId,
    fetchDate: manifest.fetchDate,
    periods: periodsCfg.periods,
    coverage: built,
    periodStatsFromFetch: manifest.periodStats ?? {},
  };

  await fs.mkdir(OUT_PUBLIC, { recursive: true });
  await fs.writeFile(
    path.join(OUT_PUBLIC, 'catalog.json'),
    JSON.stringify(catalog, null, 2),
  );

  for (const row of built) {
    console.log(
      `Built WP ${row.wahlperiode}: ${row.members} MdB, ${row.polls} polls, ${row.votes} votes, Ø ${(row.avgAttendance * 100).toFixed(1)}%`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});