/**
 * Setzt die Rohdaten (OECD, ILOSTAT, Weltbank, Handübernahme NBS) zu den Kaufkraft-Reihen für Deutschland,
 * USA und China zusammen. Reine Funktion über bereits gelesene JSON-Objekte.
 */
import { buildCountry, chainFromYoy } from './kaufkraft-lib.mjs';

const GROUPS = ['food', 'housing', 'transport'];

function numMap(obj) {
  return Object.fromEntries(Object.entries(obj ?? {}).map(([y, v]) => [y, typeof v === 'object' && v ? v.value : v]));
}

/** Gewichte: jüngstes Jahr, in dem alle drei Gruppen vorliegen. */
function latestWeights(w) {
  const years = Object.keys(w.food ?? {}).filter((y) => GROUPS.every((g) => typeof w[g]?.[y] === 'number'));
  const y = Math.max(...years.map(Number));
  return { year: y, values: Object.fromEntries(GROUPS.map((g) => [g, w[g][String(y)]])) };
}

export function buildKaufkraft({ raw, cn, cfg }) {
  const kc = cfg.kaufkraft;
  const { baseYear, endYear } = kc;
  const out = {};

  for (const key of ['DE', 'USA']) {
    const code = kc.countries[key].code;
    const prices = Object.fromEntries(
      ['total', ...GROUPS].map((k) => [k, numMap(raw.cpi.values[code][k])]),
    );
    const w = latestWeights(raw.weights.values[code]);
    const c = buildCountry({
      wage: numMap(raw.wages.values[code]),
      prices,
      weights: w.values,
      ppp: numMap(raw.ppp.values[code]),
      baseYear,
      endYear,
    });
    out[key] = { ...c, name: kc.countries[key].name, code, weightsYear: w.year, currency: raw.wages.unit[code], wageNote: raw.wages.title };
  }

  // China: Vorjahresraten aus dem Jahrbuch zu Niveaus ketten
  const lastCn = Math.max(...Object.keys(cn.cpiTotalYoY.values).map(Number));
  const chain = (m) => chainFromYoy(numMap(m), baseYear, lastCn);
  const cnPrices = {
    total: chain(cn.cpiTotalYoY.values),
    food: chain(cn.cpiGroupsYoY.food),
    housing: chain(cn.cpiGroupsYoY.housing),
    transport: chain(cn.cpiGroupsYoY.transport),
  };
  const cnC = buildCountry({
    wage: numMap(cn.wage.values),
    prices: cnPrices,
    weights: Object.fromEntries(GROUPS.map((g) => [g, cn.weights[g]])),
    ppp: numMap(raw.ppp.values.CHN),
    baseYear,
    endYear,
  });
  out.CN = { ...cnC, name: kc.countries.CN.name, code: 'CHN', weightsYear: cn.weights.year, currency: 'CNY', wageNote: cn.wage.title };
  return out;
}
