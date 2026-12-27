/**
 * Baut die Indikator-Rohdaten und Leistungsindex-Reihen für DE, USA und CN.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildKaufkraft } from './kaufkraft-data.mjs';
import { educationContributionByYear, livingCostAufschlag, realWagePctForYear, buildIndexSeries } from './leistungsindex-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

export function parseWorldBankFile(json) {
  const arr = Array.isArray(json) ? json[1] : json;
  const out = {};
  for (const row of arr ?? []) {
    const iso = row.countryiso3code;
    const y = Number(row.date);
    if (row.value == null || !iso) continue;
    out[iso] ??= {};
    out[iso][y] = row.value;
  }
  return out;
}

function mergeLevelsWithSources(wbCountry, wbKey, override = {}) {
  const wb = wbCountry[wbKey] ?? {};
  const levels = { ...wb };
  const sources = {};
  for (const [y, v] of Object.entries(wb)) {
    if (typeof v === 'number') sources[y] = 'worldbank';
  }
  for (const [y, v] of Object.entries(override)) {
    if (y === 'source' || y === 'note') continue;
    if (typeof v === 'number') {
      levels[y] = v;
      sources[y] = 'destatis';
    }
  }
  return { levels, sources };
}

export function buildCountryIndicatorData({
  countryKey,
  realWage,
  pisa,
  kaufkraftRows,
  wb,
  deOverrides = null,
  lastYear,
}) {
  const iso = { DE: 'DEU', USA: 'USA', CN: 'CHN' }[countryKey];
  const firstYear = 2013;
  const realWagePct = {};
  for (let y = firstYear; y <= lastYear; y++) {
    const v = realWagePctForYear(realWage, y);
    if (v != null) realWagePct[y] = v;
  }

  const gdpOverride = countryKey === 'DE' && deOverrides?.gdpGrowthPct ? deOverrides.gdpGrowthPct : {};
  const gdpMerged = mergeLevelsWithSources(wb, 'NY.GDP.MKTP.KD.ZG', gdpOverride);
  const gdpPct = gdpMerged.levels;

  const unempOverride = countryKey === 'DE' && deOverrides?.unemploymentIloPct ? deOverrides.unemploymentIloPct : {};
  const unempMerged = mergeLevelsWithSources(wb, 'SL.UEM.TOTL.ZS', unempOverride);
  const unemploymentPct = unempMerged.levels;
  const unemploymentSources = unempMerged.sources;

  const leOverride = countryKey === 'DE' && deOverrides?.lifeExpectancyYears ? deOverrides.lifeExpectancyYears : {};
  const leMerged = mergeLevelsWithSources(wb, 'SP.DYN.LE00.IN', leOverride);
  const lifeExpectancy = leMerged.levels;
  const lifeExpectancySources = leMerged.sources;

  const livingAufschlagPp = livingCostAufschlag(kaufkraftRows);

  const pisaCountry = pisa.countries[countryKey];
  const eduMin = pisaCountry.educationFromAssessmentYear ?? null;
  const { values: educationPerYear, flags: educationFlags } = educationContributionByYear(
    pisaCountry.assessments,
    firstYear,
    lastYear,
    eduMin,
  );

  return {
    realWagePct,
    gdpPct,
    unemploymentPct,
    unemploymentSources,
    unemploymentWb: { ...wb['SL.UEM.TOTL.ZS'] },
    lifeExpectancy,
    lifeExpectancySources,
    lifeExpectancyWb: { ...wb['SP.DYN.LE00.IN'] },
    livingAufschlagPp,
    educationPerYear,
    educationFlags,
    meta: {
      pisaLabel: pisaCountry.label,
      pisaRegionNote: pisaCountry.regionNote ?? null,
    },
  };
}

export function buildAllLeistungsindex({ cfg, kaufkraftRaw, cnNbs, lastYear }) {
  const kk = buildKaufkraft({ raw: kaufkraftRaw, cn: cnNbs, cfg });
  const cfgDeLiving = {
    ...cfg,
    kaufkraft: { ...cfg.kaufkraft, endYear: Math.max(cfg.kaufkraft.endYear, 2025) },
  };
  const kkDeLiving = buildKaufkraft({ raw: kaufkraftRaw, cn: cnNbs, cfg: cfgDeLiving });
  const wbDir = path.join(ROOT, 'data', 'raw', 'worldbank');
  const wb = {};
  for (const file of ['NY.GDP.MKTP.KD.ZG', 'SL.UEM.TOTL.ZS', 'SP.DYN.LE00.IN']) {
    const j = JSON.parse(fs.readFileSync(path.join(wbDir, `${file}.json`), 'utf8'));
    wb[file] = parseWorldBankFile(j);
  }
  const isoMap = { DE: 'DEU', USA: 'USA', CN: 'CHN' };
  const wbByIso = Object.fromEntries(
    Object.entries(isoMap).map(([k, iso]) => [
      k,
      Object.fromEntries(Object.entries(wb).map(([ind, byIso]) => [ind, byIso[iso] ?? {}])),
    ]),
  );

  const pisa = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'pisa-scores.json'), 'utf8'));
  const deOverrides = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'de-leistungsindikatoren.json'), 'utf8'));
  const realWageDE = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'destatis-reallohn.json'), 'utf8'));
  const realWageUSA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'us-bls-reallohn.json'), 'utf8'));
  const realWageCN = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'cn-nbs-reallohn.json'), 'utf8'));

  const out = {};
  for (const key of ['DE', 'USA', 'CN']) {
    const rw = key === 'DE' ? realWageDE : key === 'USA' ? realWageUSA : realWageCN;
      const data = buildCountryIndicatorData({
      countryKey: key,
      realWage: rw,
      pisa,
      kaufkraftRows: key === 'DE' ? kkDeLiving.DE.rows : kk[key].rows,
      wb: wbByIso[key],
      deOverrides: key === 'DE' ? deOverrides : null,
      lastYear,
    });
    const indexSeries = buildIndexSeries(data, cfg, cfg.leistungsindex.baseYear, lastYear);
    data.changeSourcesByYear = Object.fromEntries(
      Object.entries(indexSeries.series)
        .filter(([, r]) => r.changeSources && Object.keys(r.changeSources).length)
        .map(([y, r]) => [y, r.changeSources]),
    );
    out[key] = { data, indexSeries, kaufkraftLastYear: kk[key].lastYear };
  }
  return { countries: out, pisa, deOverrides };
}

/** Einkommensreihe für Fortschreibung: Wohlstandsindex I. */
export function toIndexIncomeSeries(indexSeries) {
  return {
    firstYear: indexSeries.firstYear,
    lastYear: indexSeries.lastYear,
    series: Object.fromEntries(
      Object.entries(indexSeries.series).map(([y, row]) => [y, { value: row.value }]),
    ),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'leistungsgehalt.json'), 'utf8'));
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'raw', 'kaufkraft', 'kaufkraft-raw.json'), 'utf8'));
  const cn = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'manual', 'cn-nbs.json'), 'utf8'));
  const lastYear = cfg.kaufkraft.endYear + 2;
  const pack = buildAllLeistungsindex({ cfg, kaufkraftRaw: raw, cnNbs: cn, lastYear });
  const scores = {};
  for (const [k, c] of Object.entries(pack.countries)) {
    scores[k] = Object.fromEntries(
      Object.entries(c.indexSeries.series)
        .filter(([, r]) => r.score != null)
        .map(([y, r]) => [y, Number(r.score.toFixed(2))]),
    );
  }
  console.log(JSON.stringify(scores, null, 2));
}