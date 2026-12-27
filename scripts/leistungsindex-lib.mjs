/**
 * Leistungsindex: Jahresscore aus sechs Indikatoren und Wohlstandsindex I.
 * Siehe docs/METHODIK-LEISTUNGSGEHALT.md und konzept Leistungsgehalt v2.
 */

const INDICATORS = ['realWage', 'gdp', 'education', 'unemployment', 'lifeExpectancy', 'livingCost'];

export function pisaAverage(assessment) {
  return (assessment.math + assessment.reading + assessment.science) / 3;
}

/**
 * Bildungsbeitrag g_B je Jahr aus PISA-Erhebungen (gleichmäßige Verteilung zwischen Erhebungen).
 * Nach der letzten Erhebung ist der Beitrag 0 (markiert als stale).
 */
export function educationContributionByYear(assessments, firstYear, lastYear, minAssessmentYear = null) {
  let years = Object.keys(assessments)
    .map(Number)
    .sort((a, b) => a - b);
  if (minAssessmentYear != null) years = years.filter((y) => y >= minAssessmentYear);
  const out = {};
  const flags = {};
  for (let i = 0; i + 1 < years.length; i++) {
    const y0 = years[i];
    const y1 = years[i + 1];
    const d = (pisaAverage(assessments[String(y1)]) - pisaAverage(assessments[String(y0)])) / (y1 - y0);
    for (let y = y0 + 1; y <= y1; y++) {
      if (y >= firstYear && y <= lastYear) out[y] = d;
    }
  }
  const last = years[years.length - 1];
  for (let y = last + 1; y <= lastYear; y++) {
    if (y >= firstYear) {
      out[y] = 0;
      flags[y] = 'pisa-waiting';
    }
  }
  return { values: out, flags };
}

export function yoyPercent(levels, year) {
  const cur = levels[year] ?? levels[String(year)];
  const prev = levels[year - 1] ?? levels[String(year - 1)];
  if (typeof cur !== 'number' || typeof prev !== 'number') return null;
  return cur - prev;
}

export function yoyPctChange(levels, year) {
  const cur = levels[year] ?? levels[String(year)];
  const prev = levels[year - 1] ?? levels[String(year - 1)];
  if (typeof cur !== 'number' || typeof prev !== 'number' || prev === 0) return null;
  return ((cur / prev - 1) * 100);
}

/** Alltagsaufschlag in Prozentpunkten: Alltagspreisänderung minus Gesamtpreisänderung. */
export function livingCostAufschlag(rows) {
  const byYear = Object.fromEntries(rows.map((r) => [r.year, r]));
  const out = {};
  for (const r of rows) {
    const prev = byYear[r.year - 1];
    if (!prev) continue;
    const alltag = (r.priceFelt / prev.priceFelt - 1) * 100;
    const cpi = (r.priceOfficial / prev.priceOfficial - 1) * 100;
    out[r.year] = alltag - cpi;
  }
  return out;
}

export function realWagePctForYear(realWage, year) {
  const row = realWage?.years?.[String(year)];
  if (!row) return null;
  if (row.provisional && row.quarters?.length) {
    const pos = row.quarters.every((q) => q.realPct > 0);
    if (!pos) return row.quarters.reduce((s, q) => s + q.realPct, 0) / row.quarters.length;
    return row.quarters.reduce((s, q) => s + q.realPct, 0) / row.quarters.length;
  }
  if (typeof row.realPct === 'number') return row.realPct;
  return null;
}

/** Jahresveränderung aus einer Quelle; bei Quellenwechsel Fallback auf reine Weltbank-Reihe. */
export function levelYearDelta(year, levels, sources, wbLevels) {
  const cur = levels?.[year];
  const prev = levels?.[year - 1];
  const sCur = sources?.[year];
  const sPrev = sources?.[year - 1];
  if (typeof cur === 'number' && typeof prev === 'number' && sCur && sPrev && sCur === sPrev) {
    return { delta: cur - prev, citation: sCur };
  }
  const wbCur = wbLevels?.[year];
  const wbPrev = wbLevels?.[year - 1];
  if (typeof wbCur === 'number' && typeof wbPrev === 'number') {
    return { delta: wbCur - wbPrev, citation: 'worldbank' };
  }
  return null;
}

/**
 * Rohbeiträge g_i(t) je Indikator (positiv ist besser für Bürger).
 */
export function indicatorContributions(year, data, steps) {
  const g = {};
  const z = {};
  const present = [];
  const changeSources = {};

  const rw = data.realWagePct?.[year];
  if (typeof rw === 'number') {
    g.realWage = rw;
    z.realWage = rw / steps.realWage;
    present.push('realWage');
  }

  const gdp = data.gdpPct?.[year];
  if (typeof gdp === 'number') {
    g.gdp = gdp;
    z.gdp = gdp / steps.gdp;
    present.push('gdp');
  }

  const edu = data.educationPerYear?.[year];
  if (typeof edu === 'number') {
    g.education = edu;
    z.education = edu / steps.education;
    present.push('education');
  }

  const unDelta = levelYearDelta(
    year,
    data.unemploymentPct,
    data.unemploymentSources,
    data.unemploymentWb,
  );
  if (unDelta) {
    g.unemployment = -unDelta.delta;
    z.unemployment = g.unemployment / steps.unemployment;
    present.push('unemployment');
    changeSources.unemployment = unDelta.citation === 'worldbank' ? 'Weltbank SL.UEM.TOTL.ZS' : 'Destatis ILO';
  }

  const leDelta = levelYearDelta(
    year,
    data.lifeExpectancy,
    data.lifeExpectancySources,
    data.lifeExpectancyWb,
  );
  if (leDelta) {
    g.lifeExpectancy = leDelta.delta;
    z.lifeExpectancy = g.lifeExpectancy / steps.lifeExpectancy;
    present.push('lifeExpectancy');
    changeSources.lifeExpectancy = leDelta.citation === 'worldbank' ? 'Weltbank SP.DYN.LE00.IN' : 'Destatis Periodensterbetafeln';
  }

  const auf = data.livingAufschlagPp?.[year];
  if (typeof auf === 'number') {
    g.livingCost = -auf;
    z.livingCost = g.livingCost / steps.livingCost;
    present.push('livingCost');
  }

  return { g, z, present, changeSources };
}

export function yearScore(year, data, cfg) {
  const steps = cfg.leistungsindex.steps;
  const minN = cfg.leistungsindex.minIndicators ?? 4;
  const { g, z, present, changeSources } = indicatorContributions(year, data, steps);
  const n = present.length;
  if (n < minN) {
    return {
      year,
      score: null,
      status: 'gap',
      present,
      n,
      g,
      z,
      changeSources,
      flags: [...(data.educationFlags?.[year] ? [data.educationFlags[year]] : [])],
    };
  }
  const sumZ = present.reduce((s, k) => s + z[k], 0);
  const score = sumZ / n;
  const status = n < 6 ? 'partial' : 'complete';
  return {
    year,
    score,
    status,
    present,
    n,
    g,
    z,
    changeSources,
    flags: [...(data.educationFlags?.[year] ? [data.educationFlags[year]] : []), ...(n < 6 ? ['partial-data'] : [])],
  };
}

export function buildIndexSeries(data, cfg, fromYear, toYear) {
  const baseYear = cfg.leistungsindex.baseYear;
  const series = {};
  let I = 100;
  series[String(baseYear)] = { value: I, score: null, status: 'base', present: [], n: 0, g: {}, z: {} };

  for (let y = baseYear + 1; y <= toYear; y++) {
    const ys = yearScore(y, data, cfg);
    if (ys.status === 'gap' || ys.score == null) {
      series[String(y)] = { ...ys, value: I, indexUnchanged: true };
      continue;
    }
    I = I * (1 + ys.score / 100);
    series[String(y)] = { ...ys, value: I };
  }
  return {
    baseYear,
    firstYear: baseYear,
    lastYear: toYear,
    series,
  };
}

export function indexAt(indexSeries, year) {
  const y = Math.min(Math.max(year, indexSeries.firstYear), indexSeries.lastYear);
  return indexSeries.series[String(y)]?.value ?? indexSeries.series[String(indexSeries.firstYear)]?.value ?? 100;
}

export function indexGrowth(indexSeries, fromYear) {
  const clampedFrom = Math.min(Math.max(fromYear, indexSeries.firstYear), indexSeries.lastYear);
  const start = indexAt(indexSeries, clampedFrom);
  const end = indexAt(indexSeries, indexSeries.lastYear);
  return {
    fromYear: clampedFrom,
    toYear: indexSeries.lastYear,
    startIndex: start,
    endIndex: end,
    growth: end / start - 1,
    clampedToSeriesStart: fromYear < indexSeries.firstYear,
  };
}

export function indexRevaluationFactor(indexSeries, year) {
  return indexAt(indexSeries, indexSeries.lastYear) / indexAt(indexSeries, year);
}

/** Jüngstes Jahr mit gültigem Jahresscore (nicht Datenlücke), höchstens year. */
export function mostRecentValidScoreYear(indexSeries, year) {
  const floor = indexSeries.baseYear ?? indexSeries.firstYear ?? 2013;
  for (let y = year; y > floor; y--) {
    const row = indexSeries.series[String(y)];
    if (row && row.status !== 'gap' && row.score != null) return y;
  }
  return null;
}

/**
 * Basisregel: volle Entschädigung wenn Jahresscore > 0, sonst Mindestlohn.
 * Fehlt im Jahr ein gültiger Score, gilt der letzte gültige Score davor (basisScoreYear).
 */
export function basisRuleForYear(year, indexSeries, officialByYear, mindestlohnMonthly, cfg) {
  const row = indexSeries.series[String(year)];
  const scoreYear = mostRecentValidScoreYear(indexSeries, year);
  const scoreRow = scoreYear != null ? indexSeries.series[String(scoreYear)] : null;
  const official = officialByYear ? officialByYear[year] ?? officialByYear[String(year)] ?? null : null;
  const carryNote = scoreYear != null && scoreYear !== year;
  const base = {
    year,
    yearScore: row?.score ?? null,
    score: scoreRow?.score ?? null,
    basisScoreYear: scoreYear,
    scoreYearGap: carryNote,
    status: 'gap-data',
    full: false,
    base: mindestlohnMonthly,
    indicatorCount: row?.n ?? scoreRow?.n ?? 0,
    indicatorStatus: row?.status ?? scoreRow?.status ?? 'gap',
    present: row?.present ?? scoreRow?.present ?? [],
    flags: row?.flags ?? scoreRow?.flags ?? [],
    official,
    mindestlohn: mindestlohnMonthly,
    realPct: row?.g?.realWage ?? scoreRow?.g?.realWage ?? null,
    provisional: false,
  };

  if (!scoreRow || scoreRow.status === 'gap' || scoreRow.score == null) return base;
  if (scoreRow.score > 0) {
    if (official == null) return { ...base, status: 'gap-official', score: scoreRow.score };
    return { ...base, status: 'rise', full: true, base: official, score: scoreRow.score };
  }
  return { ...base, status: 'no-rise', full: false, base: mindestlohnMonthly, score: scoreRow.score };
}

export { INDICATORS };