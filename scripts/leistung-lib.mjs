/**
 * Rechenkern des Moduls "Leistungsgehalt". Reine Funktionen, keine Dateizugriffe.
 * Formel und Parameter: docs/METHODIK-LEISTUNGSGEHALT.md und config/leistungsgehalt.json.
 * Alles hypothetisch, keine Bewertung realer Leistung.
 */

import {
  basisRuleForYear,
  indexGrowth,
  indexRevaluationFactor,
} from './leistungsindex-lib.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
export const ADOPTED_STATES = new Set([
  'Verkündet',
  'Verabschiedet',
  'Im Vermittlungsverfahren',
  'Bundesrat hat Zustimmung versagt',
  'Bundesrat hat Vermittlungsausschuss nicht angerufen',
  'Abgeschlossen',
]);

/** Gesetzlicher Mindestlohn je Stunde zum Stichtag und Monatswert (Vollzeitäquivalent). */
export function mindestlohnAt(cfg, asOf) {
  const steps = [...cfg.mindestlohn.hourlyEur].sort((a, b) =>
    a.validFrom.localeCompare(b.validFrom),
  );
  const iso = asOf.toISOString().slice(0, 10);
  let current = steps[0];
  for (const s of steps) if (s.validFrom <= iso) current = s;
  const next = steps.find((s) => s.validFrom > iso) ?? null;
  const hours =
    (cfg.mindestlohn.fullTimeHoursPerWeek * cfg.mindestlohn.weeksPerYear) / 12;
  return {
    hourlyEur: current.eur,
    validFrom: current.validFrom,
    hoursPerMonth: hours,
    monthlyEur: current.eur * hours,
    next: next
      ? { ...next, monthlyEur: next.eur * hours }
      : null,
  };
}

/** Wert der Einkommensreihe, Jahre außerhalb der Reihe werden auf den Rand gesetzt. */
export function incomeAt(income, year) {
  const y = Math.min(Math.max(year, income.firstYear), income.lastYear);
  const row = income.series[String(y)];
  return row.value;
}

/** Realer Einkommenszuwachs der Bürger vom Eintrittsjahr bis zum letzten verfügbaren Jahr. */
export function wealthGrowth(income, fromYear) {
  const clampedFrom = Math.min(Math.max(fromYear, income.firstYear), income.lastYear);
  const start = incomeAt(income, clampedFrom);
  const end = incomeAt(income, income.lastYear);
  return {
    fromYear: clampedFrom,
    toYear: income.lastYear,
    startIndex: start,
    endIndex: end,
    growth: end / start - 1,
    clampedToSeriesStart: fromYear < income.firstYear,
  };
}

/** Fortschreibungsfaktor eines in Jahr y erworbenen Anspruchs bis zum letzten Datenjahr. */
export function revaluationFactor(income, year) {
  return incomeAt(income, income.lastYear) / incomeAt(income, year);
}

export function yearsBetween(startMs, endMs) {
  return Math.max(0, (endMs - startMs) / (365.25 * DAY_MS));
}

/**
 * Anteil jedes Kalenderjahres, in dem das Mitglied im Amt war (0..1 je Jahr).
 * Mandatsintervall: Start = start_date oder Beginn der Wahlperiode, Ende = end_date oder
 * Ende der Wahlperiode, höchstens der Stichtag.
 */
export function yearFractions(mandates, legislatureMeta, asOf) {
  const out = new Map();
  for (const m of mandates) {
    const meta = legislatureMeta.get(m.parliament_period?.id);
    const startIso = m.start_date ?? meta?.start;
    if (!startIso) continue;
    let end = m.end_date ? new Date(m.end_date) : meta?.end ? new Date(meta.end) : asOf;
    if (end > asOf) end = asOf;
    const start = new Date(startIso);
    if (end <= start) continue;
    for (let y = start.getUTCFullYear(); y <= end.getUTCFullYear(); y++) {
      const ys = Date.UTC(y, 0, 1);
      const ye = Date.UTC(y + 1, 0, 1);
      const a = Math.max(ys, start.getTime());
      const b = Math.min(ye, end.getTime());
      if (b > a) out.set(y, (out.get(y) ?? 0) + (b - a) / (ye - ys));
    }
  }
  for (const [y, v] of out) out.set(y, Math.min(v, 1));
  return out;
}

/** Mandatsintervalle [startMs, endMs] eines Mitglieds, Ende höchstens Stichtag. */
export function officeIntervals(mandates, legislatureMeta, asOf) {
  const out = [];
  for (const m of mandates) {
    const meta = legislatureMeta.get(m.parliament_period?.id);
    const startIso = m.start_date ?? meta?.start;
    if (!startIso) continue;
    let end = m.end_date ? new Date(m.end_date) : meta?.end ? new Date(meta.end) : asOf;
    if (end > asOf) end = asOf;
    const start = new Date(startIso);
    if (end <= start) continue;
    out.push([start.getTime(), end.getTime()]);
  }
  return out;
}

export function inOfficeOn(intervals, isoDate) {
  const t = new Date(`${isoDate}T12:00:00Z`).getTime();
  return intervals.some(([a, b]) => t >= a && t <= b);
}

/**
 * Anteil eines Kalenderjahres, der innerhalb eines Fensters [fromIso, toIso] liegt (0..1).
 * Wird gebraucht, um Jahreswerte einer Reihe zeitanteilig zu gewichten.
 */
function overlapFractionOfYear(year, fromMs, toMs) {
  const ys = Date.UTC(year, 0, 1);
  const ye = Date.UTC(year + 1, 0, 1);
  const a = Math.max(ys, fromMs);
  const b = Math.min(ye, toMs);
  return b > a ? (b - a) / (ye - ys) : 0;
}

/**
 * Ergebnis-Teil eines Mitglieds: beschlossene Gesetze und Steuerbilanz im eigenen Amtszeitraum.
 * events: [{ id, date, taxDirection: +1|-1|null }] beschlossene Gesetze (dedupliziert)
 * Rückgabe: Faktor für Gesetze (Summe der Amtsanteile der Jahre, gewichtet mit Gesetzen je Jahr,
 * geteilt durch Gesetze pro Bezugsjahr) und Steuerbilanz.
 */
export function outcomeForMember(events, fractions, cfg) {
  const byYear = new Map();
  for (const e of events) {
    const y = Number(e.date.slice(0, 4));
    const b = byYear.get(y) ?? { laws: 0, taxSum: 0, taxN: 0 };
    b.laws += 1;
    if (e.taxDirection) {
      b.taxSum += e.taxDirection;
      b.taxN += 1;
    }
    byYear.set(y, b);
  }
  const years = [...byYear.keys()].sort((a, b) => a - b);
  const span = years.length ? years[years.length - 1] - years[0] + 1 : 1;
  const totalLaws = events.length;
  const perYear = totalLaws / span;
  const ref = perYear * (cfg.outcome?.referenceYears ?? 4);
  let lawPoints = 0;
  let taxPoints = 0;
  let taxExposure = 0;
  const rows = [];
  for (const y of years) {
    const b = byYear.get(y);
    const f = fractions.get(y) ?? 0;
    lawPoints += f * b.laws;
    taxPoints += f * b.taxSum;
    taxExposure += f * b.taxN;
    rows.push({ year: y, fraction: f, laws: b.laws, taxN: b.taxN, taxSum: b.taxSum });
  }
  return {
    lawPoints,
    lawFactor: ref > 0 ? lawPoints / ref : 0,
    taxScore: taxExposure > 0 ? taxPoints / taxExposure : 0,
    taxExposure,
    lawsPerYear: perYear,
    rows,
  };
}

/**
 * Beitragsanteil aus Punkten. Maßstab "log" (Standard): ln(1 + Punkte) ÷ ln(1 + Referenz), abnehmender
 * Grenzertrag, damit Massenanträge das Gehalt nicht beliebig treiben. Maßstab "linear": Punkte ÷ Referenz.
 * Bei Punkten gleich Referenz ist der Anteil in beiden Fällen 1.
 */
export function contributionShare(points, cfg) {
  const ref = cfg.contribution.referencePoints;
  if (!(ref > 0) || !(points > 0)) return 0;
  return cfg.contribution.scale === 'linear' ? points / ref : Math.log1p(points) / Math.log1p(ref);
}

/**
 * Eigener Beitrag: items [{ id, date, type, adopted, opposition }]
 * Punkte = Typgewicht × (angenommen ? adoptedMultiplier : 1) × (Opposition und angenommen ? oppositionMultiplier : 1)
 */
export function contributionPoints(items, cfg) {
  const tw = cfg.contribution.typeWeights;
  let pts = 0;
  const counts = { Gesetzentwurf: 0, Änderungsantrag: 0, Antrag: 0 };
  let adopted = 0;
  let oppAdopted = 0;
  for (const it of items) {
    let p = tw[it.type] ?? 1;
    if (it.adopted) {
      p *= cfg.contribution.adoptedMultiplier;
      adopted += 1;
    }
    if (it.adopted && it.opposition) {
      p *= cfg.contribution.oppositionAdoptedMultiplier / cfg.contribution.adoptedMultiplier;
      oppAdopted += 1;
    }
    pts += p;
    counts[it.type] = (counts[it.type] ?? 0) + 1;
  }
  return { points: pts, counts, adopted, oppAdopted, n: items.length };
}

/**
 * Reallohn-Regel (Julian M. Kleber, 15.12.2026): In jedem Jahr, in dem die Reallöhne der Bürger steigen,
 * also der Destatis-Reallohnindex gegenüber dem Vorjahr um mehr als 0 % zulegt, ist die Basis die echte
 * Abgeordnetenentschädigung dieses Jahres (Jahresdurchschnitt). Dazu kommen die Boni unverändert.
 * Sonst bleibt die Basis der Mindestlohn (bisheriges Modell).
 * Status: 'rise' (volles Gehalt), 'no-rise' (kein Zuwachs, bisheriges Modell), 'gap-data' (kein Reallohnwert
 * für das Jahr), 'gap-official' (Reallohn gestiegen, aber keine Entschädigung für das Jahr hinterlegt),
 * 'gap-office' (in dem Jahr nicht im Amt).
 */
export function realWageRuleForYear(year, realWage, officialByYear, mindestlohnMonthly) {
  const row = realWage?.years?.[String(year)] ?? null;
  const official = officialByYear ? officialByYear[year] ?? officialByYear[String(year)] ?? null : null;
  const base = {
    year,
    realPct: row ? row.realPct : null,
    nominalPct: row ? row.nominalPct : null,
    cpiPct: row ? row.cpiPct : null,
    official,
    mindestlohn: mindestlohnMonthly,
  };
  if (!row) return { ...base, status: 'gap-data', full: false, base: mindestlohnMonthly };
  if (row.provisional) {
    // Vorläufiges Jahr (2026): Grundlage sind die veröffentlichten Quartale. Steigen alle über 0 %, gilt die Regel.
    const qs = row.quarters ?? [];
    const rise = qs.length > 0 && qs.every((q) => q.realPct > 0);
    const pb = { ...base, provisional: true, quarters: qs, label: row.label ?? null };
    if (!rise) return { ...pb, status: 'no-rise', full: false, base: mindestlohnMonthly };
    if (official == null) return { ...pb, status: 'gap-official', full: false, base: mindestlohnMonthly };
    return { ...pb, status: 'rise', full: true, base: official };
  }
  if (!(row.realPct > 0)) return { ...base, status: 'no-rise', full: false, base: mindestlohnMonthly };
  if (official == null) return { ...base, status: 'gap-official', full: false, base: mindestlohnMonthly };
  return { ...base, status: 'rise', full: true, base: official };
}

/**
 * Leistungsgehalt eines Mitglieds, neue Fassung (Zeitraum statt Stimmverhalten).
 *
 * events: beschlossene Gesetze [{ id, date, taxDirection }]
 * contributions: eigene Initiativen [{ id, date, type, adopted, opposition }]
 * series: { DE: eurostatReihe, USA: wb, CN: wb, DE_wb: wb } Reihen mit firstYear/lastYear/series
 */
/**
 * Leistungsgehalt eines Mitglieds zum Stand eines Stichtags (rückblickend). Nur Gesetze, Initiativen und
 * Amtszeiten bis zum Stichtag zählen. Einkommensreihen und die echte Entschädigung enden im Stichtagsjahr.
 * Die Bezugswerte (Gesetze je Jahr, Median der Beiträge) bleiben die des vollen Datensatzes, damit die
 * Maßstäbe über die Jahre gleich sind.
 */
export function computeLeistungAt({ events, contributions, cutoff, ...rest }) {
  const cutMs = cutoff.getTime();
  const cutYear = cutoff.getUTCFullYear();
  const upTo = (d) => new Date(d).getTime() <= cutMs;
  const series = {};
  for (const [k, s] of Object.entries(rest.series)) {
    const ys = Object.keys(s.series).map(Number).filter((y) => y <= cutYear);
    series[k] = { ...s, lastYear: ys.length ? Math.max(...ys) : s.firstYear };
  }
  let indexByCountry = rest.indexByCountry;
  if (indexByCountry) {
    indexByCountry = Object.fromEntries(
      Object.entries(indexByCountry).map(([k, pack]) => {
        const idx = pack.indexSeries;
        const ys = Object.keys(idx.series).map(Number).filter((y) => y <= cutYear);
        const lastYear = ys.length ? Math.max(...ys) : idx.firstYear;
        return [k, { ...pack, indexSeries: { ...idx, lastYear, series: Object.fromEntries(Object.entries(idx.series).filter(([y]) => Number(y) <= cutYear)) } }];
      }),
    );
  }
  let official = rest.officialByYear;
  if (official) {
    official = Object.fromEntries(Object.entries(official).filter(([y]) => Number(y) <= cutYear));
  }
  return computeLeistung({
    ...rest,
    series,
    indexByCountry,
    officialByYear: official,
    asOf: cutoff,
    withTimeline: false,
    events: events.filter((e) => upTo(`${e.date}T12:00:00Z`)),
    contributions: contributions.filter((c) => upTo(`${c.date}T12:00:00Z`)),
  });
}

export function computeLeistung({
  events,
  contributions,
  mandates,
  legislatureMeta,
  asOf,
  cfg,
  series,
  officialByYear,
  realWage = null,
  realWageByCountry = null,
  indexByCountry = null,
  withTimeline = true,
}) {
  const idxFor = (key) => (indexByCountry && indexByCountry[key]?.indexSeries) || null;
  const rwFor = (key) => (realWageByCountry && realWageByCountry[key]) || realWage;
  const ml = mindestlohnAt(cfg, asOf);
  const B = ml.monthlyEur;
  const asOfYear = asOf.getUTCFullYear();
  const deIndex = idxFor('DE');
  const rule = deIndex
    ? basisRuleForYear(asOfYear, deIndex, officialByYear, B, cfg)
    : realWageRuleForYear(asOfYear, realWage, officialByYear, B);
  // Basis des Stichtagsjahres nach der Reallohn-Regel. Die Boni bleiben Anteile des Mindestlohns B.
  const base = rule.base;
  const w = cfg.weights;
  const delta = cfg.longTerm.deferredShare;
  const matYears = cfg.longTerm.maturityYears;
  const asOfMs = asOf.getTime();

  const fractions = yearFractions(mandates, legislatureMeta, asOf);
  const years = [...fractions.keys()].sort((a, b) => a - b);
  const entryYear = years.length ? years[0] : asOf.getUTCFullYear();
  const intervals = officeIntervals(mandates, legislatureMeta, asOf);

  const outcome = outcomeForMember(events, fractions, cfg);
  const contrib = contributionPoints(contributions, cfg);

  // Normierung des Beitrags: wird außen gesetzt (reference), hier Anteil
  const contribution = {
    ...contrib,
    share: contributionShare(contrib.points, cfg),
  };

  const income = series.DE;
  const wealth = deIndex ? indexGrowth(deIndex, entryYear) : wealthGrowth(income, entryYear);

  const L = B * w.outcomeLaws * outcome.lawFactor;
  const T = B * w.outcomeTaxes * outcome.taxScore;
  const C = B * w.contribution * contribution.share;

  // Langzeitprämie: Anteil delta von Ergebnis- und Beitragsteil, je Ereignis reifend.
  // Ergebnis-Ereignisse: beschlossene Gesetze im Amtszeitraum (zeitanteilig), Beiträge: eigene Initiativen.
  const deferredFor = (inc, idxSeries = inc === income ? deIndex : null) => {
    let matured = 0;
    let locked = 0;
    const add = (dateIso, share) => {
      if (share === 0) return;
      const m = Math.min(1, yearsBetween(new Date(dateIso).getTime(), asOfMs) / matYears);
      const factor = idxSeries
        ? indexRevaluationFactor(idxSeries, Number(dateIso.slice(0, 4)))
        : revaluationFactor(inc, Number(dateIso.slice(0, 4)));
      matured += delta * share * m * factor;
      locked += delta * share * (1 - m);
    };
    const ref = outcome.lawsPerYear * (cfg.outcome?.referenceYears ?? 4);
    // Jedes Gesetz wird mit dem Amtsanteil seines Kalenderjahres gewichtet, genau wie im Sofortteil,
    // damit Sofort- und Langzeitteil zusammen exakt Gesetze L und Steuern T ergeben.
    for (const e of events) {
      const y = Number(e.date.slice(0, 4));
      const f = fractions.get(y) ?? 0;
      if (f === 0) continue;
      if (ref > 0) add(e.date, (B * w.outcomeLaws * f) / ref);
      if (e.taxDirection && outcome.taxExposure > 0) {
        add(e.date, (B * w.outcomeTaxes * e.taxDirection * f) / outcome.taxExposure);
      }
    }
    if (contribution.points > 0) {
      const tw = cfg.contribution.typeWeights;
      for (const it of contributions) {
        let p = tw[it.type] ?? 1;
        if (it.adopted) p *= cfg.contribution.adoptedMultiplier;
        if (it.adopted && it.opposition) p *= cfg.contribution.oppositionAdoptedMultiplier / cfg.contribution.adoptedMultiplier;
        // Anteil der Initiative an C, proportional zu ihren Punkten
        add(it.date, (B * w.contribution * contribution.share * p) / contribution.points);
      }
    }
    return { matured, locked };
  };

  // Rente: jährlicher Erwerb
  const { ratePerYear, maxRate } = cfg.pension;
  const totalFraction = [...fractions.values()].reduce((s, v) => s + v, 0);
  const capScale =
    totalFraction * ratePerYear > maxRate ? maxRate / (totalFraction * ratePerYear) : 1;

  const pensionFor = (inc, rw = realWage, idxSeries = deIndex) => {
    const rows = [];
    let flat = 0;
    let revalued = 0;
    const oByYear = new Map(outcome.rows.map((r) => [r.year, r]));
    const cByYear = new Map();
    const tw = cfg.contribution.typeWeights;
    for (const it of contributions) {
      const y = Number(it.date.slice(0, 4));
      let p = tw[it.type] ?? 1;
      if (it.adopted) p *= cfg.contribution.adoptedMultiplier;
      if (it.adopted && it.opposition) p *= cfg.contribution.oppositionAdoptedMultiplier / cfg.contribution.adoptedMultiplier;
      cByYear.set(y, (cByYear.get(y) ?? 0) + p);
    }
    // Gleiche Referenz wie beim Gehalt: Gesetzesfaktor = Gesetze ÷ (Gesetze je Jahr × 4 Bezugsjahre).
    // Für ein einzelnes Jahr wird das Jahr vier Jahre lang fortgeschrieben gedacht (4 × Gesetze des Jahres
    // ÷ (Gesetze je Jahr × 4)), das ergibt Gesetze des Jahres ÷ Gesetze je Jahr. Der Jahresfaktor ist
    // damit die Gehaltsformel auf ein Vier-Jahres-Fenster aus lauter gleichen Jahren angewendet.
    const refYears = cfg.outcome?.referenceYears ?? 4;
    const refWindow = outcome.lawsPerYear * refYears;
    for (const y of years) {
      const f = fractions.get(y);
      const o = oByYear.get(y);
      const lawY = o && refWindow > 0 ? (o.laws * refYears) / refWindow : 0;
      const taxY = o && o.taxN > 0 ? o.taxSum / o.taxN : 0;
      // Jahreswert wie ein Fenster aus lauter gleichen Jahren: Punkte des Jahres × Jahre des Referenzfensters
      const cY = contributionShare((cByYear.get(y) ?? 0) * (cfg.contribution.windowYears ?? 1), cfg);
      // Reallohn-Regel je Jahr: in Jahren mit steigendem Reallohn ist die Basis des Kerns die echte Entschädigung
      const ruleY = idxSeries
        ? basisRuleForYear(y, idxSeries, officialByYear, B, cfg)
        : realWageRuleForYear(y, rw, officialByYear, B);
      const core = ruleY.base + B * (w.outcomeLaws * lawY + w.outcomeTaxes * taxY + w.contribution * cY);
      const accrual = ratePerYear * f * core * capScale;
      const factor = idxSeries ? indexRevaluationFactor(idxSeries, y) : revaluationFactor(inc, y);
      flat += accrual;
      revalued += accrual * factor;
      rows.push({
        year: y,
        fraction: f,
        lawsInYear: o?.laws ?? 0,
        lawFactor: lawY,
        taxN: o?.taxN ?? 0,
        taxScore: taxY,
        contributionPoints: cByYear.get(y) ?? 0,
        core,
        base: ruleY.base,
        realWageStatus: ruleY.status,
        realPct: ruleY.realPct ?? ruleY.score,
        yearScore: ruleY.score ?? null,
        bonusLaws: B * w.outcomeLaws * lawY,
        bonusTaxes: B * w.outcomeTaxes * taxY,
        bonusContribution: B * w.contribution * cY,
        accrual,
        factor,
        revalued: accrual * factor,
      });
    }
    return { rows, flat, revalued };
  };

  const deferred = deferredFor(income);
  const pension = pensionFor(income);
  const W = B * cfg.wealth.participation * wealth.growth;
  const immediate = base + (1 - delta) * (L + T + C) + W;

  // Vergleichsländer: gleiche Basis, gleiche Gesetzes-, Steuer- und Beitragsteile, anderer Wohlstand und Fortschreibung
  const comparison = {};
  for (const key of ['DE', 'USA', 'CN']) {
    const inc = series[`${key}_cmp`] ?? series[key];
    if (!inc) continue;
    const idxC = idxFor(key);
    const wg = idxC ? indexGrowth(idxC, entryYear) : wealthGrowth(inc, entryYear);
    const dfr = deferredFor(inc, idxC);
    const rwC = rwFor(key);
    const ruleC = idxC
      ? basisRuleForYear(asOfYear, idxC, officialByYear, B, cfg)
      : realWageRuleForYear(asOfYear, rwC, officialByYear, B);
    const pen = pensionFor(inc, rwC, idxC);
    const Wc = B * cfg.wealth.participation * wg.growth;
    const imm = ruleC.base + (1 - delta) * (L + T + C) + Wc;
    comparison[key] = {
      baseMonthly: ruleC.base,
      realWageRule: ruleC,
      wealthGrowth: wg.growth,
      wealthFromYear: wg.fromYear,
      wealthToYear: wg.toYear,
      wealthBonus: Wc,
      immediateMonthly: imm,
      deferredMatured: dfr.matured,
      deferredLocked: dfr.locked,
      totalMonthly: imm + dfr.matured,
      pensionRevaluedMonthly: pen.revalued,
    };
  }

  const timeline = withTimeline ? buildTimeline({
    events,
    contributions,
    mandates,
    legislatureMeta,
    asOf,
    cfg,
    series,
    officialByYear,
    realWage,
    realWageByCountry,
    indexByCountry,
  })
    : [];



  return {
    timeline,
    minimumWage: ml,
    baseMonthly: base,
    mindestlohnMonthly: B,
    realWageRule: rule,
    entryYear,
    wealth,
    outcome,
    contribution,
    bonusLaws: L,
    bonusTaxes: T,
    bonusContribution: C,
    wealthBonus: W,
    immediateMonthly: immediate,
    deferredMatured: deferred.matured,
    deferredLocked: deferred.locked,
    totalMonthly: immediate + deferred.matured,
    pension: {
      yearsInOffice: totalFraction,
      rate: Math.min(totalFraction * ratePerYear, maxRate),
      flatMonthly: pension.flat,
      revaluedMonthly: pension.revalued,
      rows: pension.rows,
    },
    comparison,
  };
}

/**
 * Durchschnittliche echte Entschädigung je Kalenderjahr aus einer Stufenliste
 * [{ validFrom: 'JJJJ-MM-TT', eur }], zeitgewichtet nach Tagen. Jahre vor der ersten Stufe: null.
 */
export function officialPayByYear(steps, fromYear, toYear) {
  const sorted = [...steps].sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  const out = {};
  for (let y = fromYear; y <= toYear; y++) {
    const ys = Date.UTC(y, 0, 1);
    const ye = Date.UTC(y + 1, 0, 1);
    let sum = 0;
    let covered = 0;
    sorted.forEach((st, i) => {
      const a = Math.max(ys, new Date(`${st.validFrom}T00:00:00Z`).getTime());
      const next = sorted[i + 1];
      const b = Math.min(ye, next ? new Date(`${next.validFrom}T00:00:00Z`).getTime() : ye);
      if (b > a) {
        sum += st.eur * (b - a);
        covered += b - a;
      }
    });
    out[y] = covered > 0 ? sum / covered : null;
  }
  return out;
}

/**
 * Jahresreihe eines Mitglieds (Monatswerte). Für jedes Kalenderjahr vom Eintrittsjahr bis zum Stichtagsjahr
 * wird das Leistungsgehalt rückblickend zum Jahresende berechnet (zum Stichtag im letzten Jahr):
 *  - Leistungsgehalt gesamt = sofort + gereifte Langzeitprämie, für Deutschland (Hauptreihe Eurostat)
 *    und die Vergleichsländer Deutschland (Weltbank), USA und China,
 *  - seine Bausteine (Basis, sofort angerechnete Gesetze, Steuern und Beitrag, Wohlstand, gereifte Langzeitprämie),
 *  - die Leistungsrente und die echte Altersentschädigung (Schätzung nach § 20 AbgG),
 *  - die echte Entschädigung des Jahres (Jahresdurchschnitt).
 * In Jahren ohne Mandat sind Gehaltswerte leer, Rentenwerte laufen weiter. Basis ist der heutige Mindestlohn
 * für alle Jahre, die echte Entschädigung ist nominal.
 */
export function buildTimeline(args) {
  const { mandates, legislatureMeta, asOf, cfg, officialByYear } = args;
  const fractions = yearFractions(mandates, legislatureMeta, asOf);
  const years = [...fractions.keys()].sort((a, b) => a - b);
  if (!years.length) return [];
  const entryYear = years[0];
  const asOfYear = asOf.getUTCFullYear();
  const out = [];
  for (let y = entryYear; y <= asOfYear; y++) {
    // Stichtag des Jahres ist der 31. Dezember (Jahresende), im Stichtagsjahr der Datenstand
    const cutoff = y === asOfYear ? asOf : new Date(`${y}-12-31T23:59:59Z`);
    const r = computeLeistungAt({ ...args, cutoff });
    const inOffice = (fractions.get(y) ?? 0) > 0;
    const keep = 1 - cfg.longTerm.deferredShare;
    const off = officialByYear ? officialByYear[y] ?? null : null;
    const total = {
      main: r.totalMonthly,
      DE: r.comparison.DE?.totalMonthly ?? null,
      USA: r.comparison.USA?.totalMonthly ?? null,
      CN: r.comparison.CN?.totalMonthly ?? null,
    };
    out.push({
      year: y,
      fraction: fractions.get(y) ?? 0,
      official: off,
      base: inOffice ? r.baseMonthly : null,
      laws: inOffice ? keep * r.bonusLaws : null,
      taxes: inOffice ? keep * r.bonusTaxes : null,
      contribution: inOffice ? keep * r.bonusContribution : null,
      wealth: inOffice ? r.wealthBonus : null,
      deferred: inOffice ? r.totalMonthly - r.immediateMonthly : null,
      pensionClaim: r.pension.revaluedMonthly,
      pensionReal: off == null ? null : r.pension.rate * off,
      totals: inOffice ? total : null,
      realWage: {
        status: inOffice ? r.realWageRule.status : 'gap-office',
        realPct: r.realWageRule.score ?? r.realWageRule.realPct,
        yearScore: r.realWageRule.yearScore ?? null,
        basisScoreYear: r.realWageRule.basisScoreYear ?? null,
        scoreYearGap: r.realWageRule.scoreYearGap === true,
        provisional: r.realWageRule.provisional === true,
        quarters: r.realWageRule.quarters ?? null,
        nominalPct: r.realWageRule.nominalPct,
        cpiPct: r.realWageRule.cpiPct,
      },
      mindestlohn: r.mindestlohnMonthly,
      countries: inOffice
        ? Object.fromEntries(
            ['USA', 'CN'].map((k) => {
              const rc = r.comparison[k]?.realWageRule;
              return [
                k,
                rc ? { status: rc.status, score: rc.score ?? null, provisional: rc.provisional === true, base: rc.base } : null,
              ];
            }),
          )
        : null,
    });
  }
  return out;
}
