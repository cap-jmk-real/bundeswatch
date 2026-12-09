/**
 * Rechenkern des Satire-Moduls "Leistungsgehalt". Reine Funktionen, keine Dateizugriffe.
 * Formel und Parameter: docs/METHODIK-LEISTUNGSGEHALT.md und config/leistungsgehalt.json.
 * Alles hypothetisch, Satire, keine Bewertung realer Leistung.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const ADOPTED_STATES = new Set([
  'Verkündet',
  'Verabschiedet',
  'Im Vermittlungsverfahren',
  'Bundesrat hat Zustimmung versagt',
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
  return income.series[String(y)].index2008;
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

export function lawCredit(vote) {
  return vote === 'yes' ? 1 : 0;
}

/** direction: +1 Steuerentlastung, -1 Steuererhöhung. Ja = +1, Nein = -1, sonst 0. */
export function taxCredit(direction, vote) {
  const v = vote === 'yes' ? 1 : vote === 'no' ? -1 : 0;
  return direction * v;
}

/**
 * Berechnet das Leistungsgehalt eines Mitglieds.
 * records: [{ pollId, date: 'YYYY-MM-DD', vote }] aus allen ausgewerteten Wahlperioden
 * pollMeta: Map pollId -> { counted: bool (beschlossenes Gesetz), taxDirection: +1|-1|null }
 */
export function computeLeistung({
  records,
  pollMeta,
  mandates,
  legislatureMeta,
  asOf,
  cfg,
  income,
}) {
  const ml = mindestlohnAt(cfg, asOf);
  const B = ml.monthlyEur;
  const { laws: aL, taxes: aT } = cfg.weights;
  const delta = cfg.longTerm.deferredShare;
  const matYears = cfg.longTerm.maturityYears;
  const asOfMs = asOf.getTime();

  const lawRecs = [];
  const taxRecs = [];
  for (const r of records) {
    const meta = pollMeta.get(r.pollId);
    if (!meta?.counted) continue;
    lawRecs.push({ ...r, year: Number(r.date.slice(0, 4)) });
    if (meta.taxDirection) taxRecs.push({ ...r, year: Number(r.date.slice(0, 4)), dir: meta.taxDirection });
  }

  const nLaw = lawRecs.length;
  const nTax = taxRecs.length;
  const lawYes = lawRecs.reduce((s, r) => s + lawCredit(r.vote), 0);
  const taxSum = taxRecs.reduce((s, r) => s + taxCredit(r.dir, r.vote), 0);
  const lawShare = nLaw > 0 ? lawYes / nLaw : 0;
  const taxScore = nTax > 0 ? taxSum / nTax : 0;

  const L = B * aL * lawShare;
  const T = B * aT * taxScore;

  // Bürgerwohlstand seit Mandatsbeginn
  const fractions = yearFractions(mandates, legislatureMeta, asOf);
  const years = [...fractions.keys()].sort((a, b) => a - b);
  const entryYear = years.length ? years[0] : asOf.getUTCFullYear();
  const wg = wealthGrowth(income, entryYear);
  const W = B * cfg.wealth.participation * wg.growth;

  // Langzeitprämie: Anteil delta von Gesetzes- und Steuerbonus, je Abstimmung reifend
  let deferredMatured = 0;
  let deferredLocked = 0;
  const perPoll = [];
  for (const r of lawRecs) {
    const share = (B * aL * lawCredit(r.vote)) / nLaw;
    perPoll.push({ r, share, kind: 'law' });
  }
  for (const r of taxRecs) {
    const share = (B * aT * taxCredit(r.dir, r.vote)) / nTax;
    perPoll.push({ r, share, kind: 'tax' });
  }
  for (const { r, share } of perPoll) {
    if (share === 0) continue;
    const m = Math.min(
      1,
      yearsBetween(new Date(r.date).getTime(), asOfMs) / matYears,
    );
    const reval = revaluationFactor(income, r.year);
    deferredMatured += delta * share * m * reval;
    deferredLocked += delta * share * (1 - m);
  }

  const immediate = B + (1 - delta) * (L + T) + W;
  const total = immediate + deferredMatured;

  // Rente: jährlicher Erwerb während der Amtszeit, jährliche Fortschreibung
  const byYear = new Map();
  for (const r of lawRecs) {
    const e = byYear.get(r.year) ?? { nL: 0, yes: 0, nT: 0, tsum: 0 };
    e.nL += 1;
    e.yes += lawCredit(r.vote);
    byYear.set(r.year, e);
  }
  for (const r of taxRecs) {
    const e = byYear.get(r.year) ?? { nL: 0, yes: 0, nT: 0, tsum: 0 };
    e.nT += 1;
    e.tsum += taxCredit(r.dir, r.vote);
    byYear.set(r.year, e);
  }
  const { ratePerYear, maxRate } = cfg.pension;
  const totalFraction = [...fractions.values()].reduce((s, v) => s + v, 0);
  const capScale =
    totalFraction * ratePerYear > maxRate
      ? maxRate / (totalFraction * ratePerYear)
      : 1;
  const rows = [];
  let pensionFlat = 0;
  let pensionRevalued = 0;
  for (const y of years) {
    const f = fractions.get(y);
    const e = byYear.get(y);
    const sL = e && e.nL > 0 ? e.yes / e.nL : 0;
    const tY = e && e.nT > 0 ? e.tsum / e.nT : 0;
    const core = B * (1 + aL * sL + aT * tY);
    const accrual = ratePerYear * f * core * capScale;
    const factor = revaluationFactor(income, y);
    const revalued = accrual * factor;
    pensionFlat += accrual;
    pensionRevalued += revalued;
    rows.push({
      year: y,
      fraction: f,
      lawN: e?.nL ?? 0,
      lawShare: sL,
      taxN: e?.nT ?? 0,
      taxScore: tY,
      hasVoteData: Boolean(e && (e.nL > 0 || e.nT > 0)),
      core,
      accrual,
      factor,
      revalued,
    });
  }

  return {
    minimumWage: ml,
    baseMonthly: B,
    entryYear,
    wealth: wg,
    lawN: nLaw,
    lawYes,
    lawShare,
    taxN: nTax,
    taxScore,
    bonusLaws: L,
    bonusTaxes: T,
    wealthBonus: W,
    immediateMonthly: immediate,
    deferredMatured,
    deferredLocked,
    totalMonthly: total,
    pension: {
      yearsInOffice: totalFraction,
      rate: Math.min(totalFraction * ratePerYear, maxRate),
      flatMonthly: pensionFlat,
      revaluedMonthly: pensionRevalued,
      rows,
    },
  };
}
