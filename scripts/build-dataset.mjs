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
import { computeLeistung, contributionPoints, mindestlohnAt, officialPayByYear } from './leistung-lib.mjs';
import { classifyPoll } from './poll-classify.mjs';
import { buildKaufkraft } from './kaufkraft-data.mjs';
import { toIncomeSeries } from './kaufkraft-lib.mjs';
import { buildAllLeistungsindex, toIndexIncomeSeries } from './build-leistungsindex-data.mjs';
import { INDICATORS } from './leistungsindex-lib.mjs';

const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'data', 'raw');
const OUT_PUBLIC = path.join(ROOT, 'public', 'data');
const CONFIG = path.join(ROOT, 'config', 'compensation.json');
const PERIODS_CONFIG = path.join(ROOT, 'config', 'periods.json');
const LEISTUNG_CONFIG = path.join(ROOT, 'config', 'leistungsgehalt.json');
const TAX_CONFIG = path.join(ROOT, 'config', 'tax-classification.json');
const OVERRIDES_CONFIG = path.join(ROOT, 'config', 'poll-overrides.json');
const DIP_DIR = path.join(RAW, 'dip');
const KAUFKRAFT_FILE = path.join(RAW, 'kaufkraft', 'kaufkraft-raw.json');
const CN_NBS_FILE = path.join(ROOT, 'data', 'manual', 'cn-nbs.json');
const CONTRIB_FILE = path.join(DIP_DIR, 'contributions.json');

async function readJsonOr(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

const VOTE_CODE = { yes: 'j', no: 'n', abstain: 'e', no_show: 'x' };

/** Sammelt Einordnung aller Abstimmungen und die Stimmen je Politiker über alle Wahlperioden. */
async function buildLeistungContext(periodsCfg) {
  const dip = {
    drucksachen: await readJsonOr(path.join(DIP_DIR, 'drucksachen.json'), {}),
    vorgaenge: await readJsonOr(path.join(DIP_DIR, 'vorgaenge.json'), {}),
  };
  const overrides = await readJsonOr(OVERRIDES_CONFIG, { polls: {} });
  const taxMap = await readJsonOr(TAX_CONFIG, { polls: {} });
  const classified = new Map();
  const recordsByPolitician = new Map();

  for (const p of periodsCfg.periods) {
    const dir = path.join(RAW, `period-${p.id}`);
    const polls = JSON.parse(await fs.readFile(path.join(dir, 'polls.json'), 'utf8'));
    const details = JSON.parse(await fs.readFile(path.join(dir, 'mandate-details.json'), 'utf8'));
    const votes = await readVotesArchive(dir);
    const dateByPoll = new Map();
    for (const poll of polls) {
      classified.set(poll.id, classifyPoll(poll, dip, overrides, taxMap));
      dateByPoll.set(poll.id, poll.field_poll_date);
    }
    for (const v of votes) {
      const meta = classified.get(v.poll?.id);
      if (!meta?.counted) continue;
      const polId = details[String(v.mandate?.id)]?.politicianId;
      if (!polId) continue;
      let arr = recordsByPolitician.get(polId);
      if (!arr) {
        arr = [];
        recordsByPolitician.set(polId, arr);
      }
      arr.push({ pollId: v.poll.id, date: dateByPoll.get(v.poll.id), vote: v.vote });
    }
  }
  const pollMeta = new Map(
    [...classified.values()].map((c) => [
      c.id,
      { counted: c.counted, taxDirection: c.taxDirection },
    ]),
  );
  return { classified, pollMeta, recordsByPolitician };
}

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

/** Kaufkraft-Block für die Oberfläche: Reihen je Land, Quellen, Lücken und Interpolationen. */
function kaufkraftSummary(ctx) {
  const { cfg, kaufkraft } = ctx;
  const kc = cfg.kaufkraft;
  const countries = {};
  for (const [key, c] of Object.entries(kaufkraft.countries)) {
    countries[key] = {
      name: c.name,
      currency: c.currency,
      firstYear: c.firstYear,
      lastYear: c.lastYear,
      weightsYear: c.weightsYear,
      weights: c.weights,
      wageNote: c.wageNote,
      interpolated: c.interpolated,
      rows: c.rows.map((r) => ({
        year: r.year,
        wage: r.wage,
        wageIndex: r.wageIndex,
        priceOfficial: r.priceOfficial,
        priceFelt: r.priceFelt,
        realOfficial: r.realOfficial,
        realFelt: r.realFelt,
        wagePpp: r.wagePpp,
        interpolated: r.interpolated,
      })),
    };
  }
  return {
    baseYear: kc.baseYear,
    endYear: kc.endYear,
    groups: kc.groups,
    note: kc.note,
    interpolationNote: kc.interpolation.note,
    fetchDate: kaufkraft.fetchDate,
    sources: kaufkraft.sources,
    countries,
  };
}

function leistungSummary(ctx, members, compensation) {
  const { cfg, income, classified } = ctx;
  const buckets = new Map();
  for (const m of members) {
    if (!m.leistung) continue;
    const key = m.faction || m.party;
    const b = buckets.get(key) ?? { faction: key, n: 0, total: 0, law: 0, contrib: 0, usa: 0, cn: 0, dec: 0 };
    b.n += 1;
    b.total += m.leistung.totalMonthly;
    b.law += m.leistung.lawFactor;
    b.contrib += m.leistung.contributionShare;
    b.dec += m.leistung.comparison.DE?.totalMonthly ?? 0;
    b.usa += m.leistung.comparison.USA?.totalMonthly ?? 0;
    b.cn += m.leistung.comparison.CN?.totalMonthly ?? 0;
    buckets.set(key, b);
  }
  const factionStats = [...buckets.values()]
    .map((b) => ({
      faction: b.faction,
      count: b.n,
      avgTotalMonthly: b.total / b.n,
      avgLawFactor: b.law / b.n,
      avgContributionShare: b.contrib / b.n,
      avgComparisonDe: b.dec / b.n,
      avgComparisonUsa: b.usa / b.n,
      avgComparisonCn: b.cn / b.n,
    }))
    .sort((a, b) => b.avgTotalMonthly - a.avgTotalMonthly);
  const all = members.filter((m) => m.leistung);
  const avgTotal = all.reduce((s, m) => s + m.leistung.totalMonthly, 0) / (all.length || 1);
  return {
    label: cfg.label,
    asOf: ctx.asOf.toISOString().slice(0, 10),
    minimumWage: ctx.minimumWage,
    weights: cfg.weights,
    contribution: {
      typeWeights: cfg.contribution.typeWeights,
      adoptedMultiplier: cfg.contribution.adoptedMultiplier,
      oppositionAdoptedMultiplier: cfg.contribution.oppositionAdoptedMultiplier,
      referencePoints: cfg.contribution.referencePoints,
      windowYears: cfg.contribution.windowYears,
      scale: cfg.contribution.scale,
      scaleNote: cfg.contribution.scaleNote,
      note: cfg.contribution.note,
    },
    outcome: cfg.outcome,
    wealthParticipation: cfg.wealth.participation,
    longTerm: cfg.longTerm,
    pension: cfg.pension,
    income: {
      title: 'Leistungsindex I Deutschland (Basisjahr 2013 gleich 100)',
      baseYear: cfg.leistungsindex.baseYear,
      fetchDate: ctx.kaufkraft.fetchDate,
      firstYear: income.firstYear,
      lastYear: income.lastYear,
      lastIndex: income.series[String(income.lastYear)].value,
    },
    leistungsindex: ctx.leistungsindexMeta,
    kaufkraft: kaufkraftSummary(ctx),
    officialHistory: ctx.officialHistory
      ? { note: ctx.officialHistory.note, sources: ctx.officialHistory.sources }
      : null,
    realWage: ctx.realWage
      ? {
          title: ctx.realWage.title,
          note: ctx.realWage.note,
          rule: ctx.realWage.rule,
          years: ctx.realWage.years,
          gaps: ctx.realWage.gaps,
          sources: ctx.realWage.sources,
          retrieved: ctx.realWage.retrieved,
        }
      : null,
    realWageCountries: ctx.realWageByCountry
      ? Object.fromEntries(
          ['USA', 'CN'].map((k) => {
            const c = ctx.realWageByCountry[k];
            return [k, c ? { title: c.title, why: c.why, years: c.years, gaps: c.gaps, sources: c.sources, retrieved: c.retrieved } : null];
          }),
        )
      : null,
    mindestlohnSources: cfg.mindestlohn.sources,
    mindestlohnNote: cfg.mindestlohn.note,
    officialPay: {
      monthlyEur: compensation.abgeordnetenentschaedigungMonthlyEur,
      validFrom: compensation.validFrom,
      sources: compensation.sources,
    },
    polls: {
      lawsCounted: [...classified.values()].filter((c) => c.counted).length,
      taxCounted: [...classified.values()].filter((c) => c.taxDirection).length,
    },
    avgTotalMonthly: avgTotal,
    factionStats,
  };
}

async function buildPeriod(
  periodId,
  periodMeta,
  historical,
  legislatureMeta,
  compensation,
  manifest,
  leistungCtx,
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
  const leistungDetail = {};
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

    let leistung = null;
    if (leistungCtx) {
      const l = computeLeistung({
        events: leistungCtx.events,
        contributions: leistungCtx.contrib[String(pol.id)] ?? [],
        mandates: hist,
        legislatureMeta,
        asOf: leistungCtx.asOf,
        cfg: leistungCtx.cfg,
        series: leistungCtx.series,
        officialByYear: leistungCtx.officialByYear,
        realWage: leistungCtx.realWage,
        realWageByCountry: leistungCtx.realWageByCountry,
        indexByCountry: leistungCtx.indexByCountry,
      });
      leistung = {
        baseMonthly: l.baseMonthly,
        entryYear: l.entryYear,
        wealthFromYear: l.wealth.fromYear,
        wealthToYear: l.wealth.toYear,
        wealthGrowth: l.wealth.growth,
        wealthClamped: l.wealth.clampedToSeriesStart,
        lawPoints: l.outcome.lawPoints,
        lawFactor: l.outcome.lawFactor,
        taxScore: l.outcome.taxScore,
        taxExposure: l.outcome.taxExposure,
        contributionPoints: l.contribution.points,
        contributionShare: l.contribution.share,
        contributionN: l.contribution.n,
        contributionCounts: l.contribution.counts,
        contributionAdopted: l.contribution.adopted,
        contributionOppositionAdopted: l.contribution.oppAdopted,
        bonusLaws: l.bonusLaws,
        bonusTaxes: l.bonusTaxes,
        bonusContribution: l.bonusContribution,
        wealthBonus: l.wealthBonus,
        immediateMonthly: l.immediateMonthly,
        deferredMatured: l.deferredMatured,
        deferredLocked: l.deferredLocked,
        totalMonthly: l.totalMonthly,
        pensionYears: l.pension.yearsInOffice,
        pensionRate: l.pension.rate,
        pensionFlatMonthly: l.pension.flatMonthly,
        pensionRevaluedMonthly: l.pension.revaluedMonthly,
        comparison: l.comparison,
        mindestlohnMonthly: l.mindestlohnMonthly,
        realWageRule: l.realWageRule,
      };
      leistungDetail[slug] = {
        rows: l.pension.rows.map((r) => [
          r.year,
          Number(r.fraction.toFixed(4)),
          r.lawsInYear,
          Number(r.lawFactor.toFixed(4)),
          r.taxN,
          Number(r.taxScore.toFixed(4)),
          Number(r.core.toFixed(2)),
          Number(r.accrual.toFixed(2)),
          Number(r.factor.toFixed(4)),
          Number(r.revalued.toFixed(2)),
          Number(r.contributionPoints.toFixed(2)),
          Number(r.base.toFixed(2)),
          r.realWageStatus,
          r.realPct,
        ]),
        timeline: l.timeline.map((t) => [
          t.year,
          Number(t.fraction.toFixed(3)),
          t.official == null ? null : Math.round(t.official * 100) / 100,
          t.base == null ? null : Math.round(t.base * 100) / 100,
          t.laws == null ? null : Math.round(t.laws * 100) / 100,
          t.taxes == null ? null : Math.round(t.taxes * 100) / 100,
          t.contribution == null ? null : Math.round(t.contribution * 100) / 100,
          t.wealth == null ? null : Math.round(t.wealth * 100) / 100,
          t.deferred == null ? null : Math.round(t.deferred * 100) / 100,
          Math.round(t.pensionClaim * 100) / 100,
          t.pensionReal == null ? null : Math.round(t.pensionReal * 100) / 100,
          t.totals ? Math.round(t.totals.main * 100) / 100 : null,
          t.totals?.DE == null ? null : Math.round(t.totals.DE * 100) / 100,
          t.totals?.USA == null ? null : Math.round(t.totals.USA * 100) / 100,
          t.totals?.CN == null ? null : Math.round(t.totals.CN * 100) / 100,
          t.realWage.status,
          t.realWage.realPct,
          t.realWage.provisional ? 1 : 0,
          t.realWage.quarters ? t.realWage.quarters.map((q) => q.realPct) : null,
          t.countries?.USA ? [t.countries.USA.status, t.countries.USA.realPct, t.countries.USA.provisional ? 1 : 0, Math.round(t.countries.USA.base * 100) / 100] : null,
          t.countries?.CN ? [t.countries.CN.status, t.countries.CN.realPct, t.countries.CN.provisional ? 1 : 0, Math.round(t.countries.CN.base * 100) / 100] : null,
          t.realWage.basisScoreYear ?? null,
          t.realWage.yearScore == null ? null : Math.round(t.realWage.yearScore * 100) / 100,
        ]),
        contributions: (leistungCtx.contrib[String(pol.id)] ?? []).map((c) => [
          c.id,
          c.date,
          c.type,
          c.adopted ? 1 : 0,
          c.opposition ? 1 : 0,
        ]),
      };
    }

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
      leistung,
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
    leistung: leistungCtx ? leistungSummary(leistungCtx, members, compensation) : null,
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
  if (leistungCtx) {
    await fs.writeFile(
      path.join(outDir, 'leistung-detail.json'),
      JSON.stringify(leistungDetail),
    );
  }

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

  const kaufkraftRaw = await readJsonOr(KAUFKRAFT_FILE, null);
  const cnNbs = await readJsonOr(CN_NBS_FILE, null);
  const cfgL = await readJsonOr(LEISTUNG_CONFIG, null);
  let leistungCtx = null;
  if (kaufkraftRaw && cnNbs && cfgL) {
    const base = await buildLeistungContext(periodsCfg);
    const asOf = new Date(`${manifest.fetchDate}T00:00:00Z`);
    leistungCtx = {
      ...base,
      cfg: cfgL,
      asOf,
      minimumWage: mindestlohnAt(cfgL, asOf),
    };
    const kk = buildKaufkraft({ raw: kaufkraftRaw, cn: cnNbs, cfg: cfgL });
    // Eine Reihe für Hauptzahl und Vergleichsspalte Deutschland: Reihenwechsel ausgeschlossen
    const incomeDe = toIncomeSeries(kk.DE, 'realFelt');
    leistungCtx.incomeFelt = incomeDe;
    const idxPack = buildAllLeistungsindex({
      cfg: cfgL,
      kaufkraftRaw,
      cnNbs: cnNbs,
      lastYear: asOf.getUTCFullYear(),
    });
    leistungCtx.indexByCountry = Object.fromEntries(
      Object.entries(idxPack.countries).map(([k, v]) => [k, { indexSeries: v.indexSeries, data: v.data }]),
    );
    const incomeDeIdx = toIndexIncomeSeries(idxPack.countries.DE.indexSeries);
    leistungCtx.income = incomeDeIdx;
    const lastY = String(asOf.getUTCFullYear());
    const IND_LABEL = {
      realWage: 'Reallöhne',
      gdp: 'Wirtschaftswachstum',
      education: 'Bildung (PISA)',
      unemployment: 'Arbeitslosigkeit',
      lifeExpectancy: 'Lebenserwartung',
      livingCost: 'Lebenshaltungskosten',
    };
    leistungCtx.leistungsindexMeta = {
      ...cfgL.leistungsindex,
      indicators: INDICATORS.map((key) => ({
        key,
        label: IND_LABEL[key],
        weight: '1/6',
        step: cfgL.leistungsindex.steps[key],
      })),
      countries: Object.fromEntries(
        Object.entries(idxPack.countries).map(([k, c]) => {
          const row = c.indexSeries.series[lastY] ?? c.indexSeries.series[String(c.indexSeries.lastYear)];
          return [
            k,
            {
              label: c.data.meta.pisaLabel,
              regionNote: c.data.meta.pisaRegionNote,
              lastYear: c.indexSeries.lastYear,
              lastScore: row?.score ?? null,
              lastIndex: row?.value ?? null,
              years: Object.fromEntries(
                Object.entries(c.indexSeries.series).map(([y, r]) => [
                  y,
                  { score: r.score, status: r.status, n: r.n, value: r.value },
                ]),
              ),
            },
          ];
        }),
      ),
      pisa: { title: idxPack.pisa.title, note: idxPack.pisa.note },
    };
    leistungCtx.kaufkraft = {
      countries: kk,
      fetchDate: kaufkraftRaw.fetchDate,
      sources: {
        wages: pick(kaufkraftRaw.wages, ['title', 'source', 'sourceUrl', 'licence']),
        cpi: pick(kaufkraftRaw.cpi, ['title', 'source', 'sourceUrl', 'licence']),
        weights: pick(kaufkraftRaw.weights, ['title', 'source', 'sourceUrl', 'licence']),
        ppp: pick(kaufkraftRaw.ppp, ['title', 'source', 'sourceUrl', 'licence']),
        china: {
          source: cnNbs.source,
          sourceUrl: cnNbs.sourceIndexUrl,
          retrieved: cnNbs.retrieved,
          note: cnNbs.cpiGroupsYoY.note,
          wageTitle: cnNbs.wage.title,
          wageNote: cnNbs.wage.note,
          weightsNote: cnNbs.weights.note,
          tables: ['4-11 (Ausgabe 2016)', '4-9 (Ausgabe 2025)', '5-1 (Ausgabe 2025)', '5-3 (Ausgaben 2014 bis 2025)', '6-21 (Ausgabe 2025)'],
          gaps: cnNbs.gaps,
        },
      },
    };
    const contrib = await readJsonOr(CONTRIB_FILE, {});
    leistungCtx.contrib = contrib;
    const realWage = await readJsonOr(path.join(ROOT, 'data', 'manual', 'destatis-reallohn.json'), null);
    leistungCtx.realWage = realWage;
    const realWageUSA = await readJsonOr(path.join(ROOT, 'data', 'manual', 'us-bls-reallohn.json'), null);
    const realWageCN = await readJsonOr(path.join(ROOT, 'data', 'manual', 'cn-nbs-reallohn.json'), null);
    leistungCtx.realWageByCountry = { DE: realWage, USA: realWageUSA, CN: realWageCN };
    const history = await readJsonOr(path.join(ROOT, 'config', 'compensation-history.json'), null);
    leistungCtx.officialByYear = history
      ? officialPayByYear(history.steps, 2001, asOf.getUTCFullYear())
      : null;
    leistungCtx.officialHistory = history;
    leistungCtx.series = {
      DE: incomeDeIdx,
      DE_cmp: incomeDeIdx,
      USA_cmp: toIndexIncomeSeries(idxPack.countries.USA.indexSeries),
      CN_cmp: toIndexIncomeSeries(idxPack.countries.CN.indexSeries),
    };
    // Ergebnis-Ereignisse: beschlossene Gesetze (dedupliziert nach DIP-Vorgang)
    const seen = new Set();
    leistungCtx.events = [];
    for (const c of [...base.classified.values()].sort((a, b) => a.date.localeCompare(b.date))) {
      if (!c.counted) continue;
      const key = c.vorgangId ?? `poll-${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      leistungCtx.events.push({
        id: c.id,
        date: c.date,
        taxDirection: c.taxDirection ?? null,
      });
    }
    // Referenz für den eigenen Beitrag: Median der Beitragspunkte aller Personen mit Beitrag > 0
    const pts = [];
    for (const arr of Object.values(contrib)) {
      const r = contributionPoints(arr, cfgL);
      if (r.points > 0) pts.push(r.points);
    }
    pts.sort((a, b) => a - b);
    const median = pts.length ? pts[Math.floor(pts.length / 2)] : 1;
    cfgL.contribution.referencePoints = median;
    const evYears = leistungCtx.events.map((e) => Number(e.date.slice(0, 4)));
    cfgL.contribution.windowYears = evYears.length ? Math.max(...evYears) - Math.min(...evYears) + 1 : 1;
    leistungCtx.contributionMedian = median;
    console.log(`Eigener Beitrag: Referenz (Median) ${median} Punkte, ${pts.length} Personen mit Beitrag, ${leistungCtx.events.length} Ergebnis-Gesetze`);
    const polls = [...base.classified.values()]
      .filter((c) => c.kind === 'gesetz')
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((c) => ({
        id: c.id,
        date: c.date,
        label: c.label,
        accepted: c.accepted,
        adopted: c.adopted,
        counted: c.counted,
        reason: c.reason,
        vorgangTitel: c.vorgangTitel,
        beratungsstand: c.beratungsstand,
        inkrafttreten: c.inkrafttreten,
        dipUrl: c.dipUrl,
        url: c.url,
        tax: c.tax
          ? {
              direction: c.tax.direction,
              steuerart: c.tax.steuerart,
              fullYearEffectMioEur: c.tax.fullYearEffectMioEur,
              drucksache: c.tax.drucksache,
              source: c.tax.source,
              note: c.tax.note,
            }
          : null,
      }));
    await fs.mkdir(OUT_PUBLIC, { recursive: true });
    await fs.writeFile(
      path.join(OUT_PUBLIC, 'leistung-polls.json'),
      JSON.stringify(polls),
    );
    const notLaw = [...base.classified.values()].filter((c) => c.kind !== 'gesetz').length;
    console.log(
      `Leistungsgehalt: ${polls.length} Gesetzesabstimmungen, ${polls.filter((x) => x.counted).length} beschlossen und gezählt, ${polls.filter((x) => x.tax).length} steuerlich eingeordnet, ${notLaw} Nicht-Gesetze`,
    );
  } else {
    console.warn('Leistungsgehalt übersprungen: Einkommensreihe oder Konfiguration fehlt.');
  }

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
        leistungCtx,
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