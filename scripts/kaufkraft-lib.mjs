/**
 * Rechenkern des Kaufkraft-Index. Reine Funktionen, keine Dateizugriffe.
 *
 * Idee: Der Durchschnittslohn eines Landes wird zweimal deflationiert.
 *  1. mit dem amtlichen Gesamtpreisindex (amtlicher Reallohn)
 *  2. mit einem Alltagspreisindex aus Lebensmitteln, Wohnen samt Energie und Verkehr (gefühlter Reallohn)
 * Die Gewichte des Alltagsindex sind die amtlichen Warenkorbanteile des Landes, auf 100 Prozent hochgerechnet.
 *
 * Lücken im Inneren einer Reihe werden mit konstanter Jahresrate zwischen dem letzten früheren und dem nächsten
 * späteren echten Wert gefüllt (geometrische Interpolation) und als interpoliert markiert. Lücken am Anfang oder
 * Ende bleiben leer, es gibt keine Extrapolation.
 */

/**
 * Füllt innere Lücken einer Jahresreihe geometrisch.
 * values: { [jahr]: Zahl | null }
 * Rückgabe: { series: { [jahr]: { value, interpolated?: { method, fromYear, toYear, fromValue, toValue } } }, interpolated: [...] }
 */
export function fillGaps(values) {
  const real = Object.entries(values)
    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
    .map(([y, v]) => [Number(y), v])
    .sort((a, b) => a[0] - b[0]);
  const series = {};
  const interpolated = [];
  for (const [y, v] of real) series[String(y)] = { value: v };
  for (let i = 0; i + 1 < real.length; i++) {
    const [y0, v0] = real[i];
    const [y1, v1] = real[i + 1];
    const n = y1 - y0;
    if (n <= 1) continue;
    if (!(v0 > 0 && v1 > 0)) continue; // geometrische Rate nur für positive Werte
    const rate = Math.pow(v1 / v0, 1 / n);
    for (let y = y0 + 1; y < y1; y++) {
      const value = v0 * Math.pow(rate, y - y0);
      const flag = { method: 'geometrisch', fromYear: y0, toYear: y1, fromValue: v0, toValue: v1, annualRate: rate - 1 };
      series[String(y)] = { value, interpolated: flag };
      interpolated.push({ year: y, value, ...flag });
    }
  }
  return { series, interpolated };
}

/**
 * Ketten aus Vorjahresraten (Vorjahr = 100) zu einem Niveau mit Basisjahr = 100.
 * Fehlt eine Rate, bleibt die Kette ab dort leer (keine Interpolation von Raten).
 */
export function chainFromYoy(yoy, baseYear, lastYear) {
  const out = { [baseYear]: 100 };
  for (let y = baseYear + 1; y <= lastYear; y++) {
    const r = yoy[y] ?? yoy[String(y)];
    if (typeof r !== 'number') break;
    out[y] = out[y - 1] * (r / 100);
  }
  return out;
}

/**
 * Baut die Kaufkraft-Reihen eines Landes.
 * wage: { jahr: Lohn nominal } (Landeswährung je Jahr)
 * prices: { total, food, housing, transport } je { jahr: Indexniveau } (beliebige Basis)
 * weights: { food, housing, transport } positive Zahlen (Anteile oder Beträge)
 * ppp: { jahr: Landeswährung je internationalem Dollar } oder null
 * Rückgabe: Zeilen von firstYear bis lastYear, alle Indizes mit Basisjahr = 100.
 */
export function buildCountry({ wage, prices, weights, ppp = null, baseYear, endYear }) {
  const groups = ['food', 'housing', 'transport'];
  const filled = {
    wage: fillGaps(wage),
    total: fillGaps(prices.total),
    food: fillGaps(prices.food),
    housing: fillGaps(prices.housing),
    transport: fillGaps(prices.transport),
  };
  const need = ['wage', 'total', ...groups];
  const wsum = groups.reduce((s, g) => s + weights[g], 0);
  const g = Object.fromEntries(groups.map((k) => [k, weights[k] / wsum]));
  const has = (k, y) => filled[k].series[String(y)] !== undefined;
  const val = (k, y) => filled[k].series[String(y)].value;
  const years = [];
  for (let y = baseYear; y <= endYear; y++) {
    if (need.every((k) => has(k, y))) years.push(y);
    else break; // zusammenhängender Bereich ab Basisjahr
  }
  if (years.length === 0 || years[0] !== baseYear) {
    throw new Error(`Keine Daten im Basisjahr ${baseYear}`);
  }
  const rows = years.map((y) => {
    const wageIndex = (val('wage', y) / val('wage', baseYear)) * 100;
    const priceOfficial = (val('total', y) / val('total', baseYear)) * 100;
    const priceFelt = groups.reduce((s, k) => s + g[k] * (val(k, y) / val(k, baseYear)), 0) * 100;
    const realOfficial = (wageIndex / priceOfficial) * 100;
    const realFelt = (wageIndex / priceFelt) * 100;
    const flags = need.filter((k) => filled[k].series[String(y)].interpolated);
    const pppRate = ppp && typeof ppp[String(y)] === 'number' ? ppp[String(y)] : null;
    return {
      year: y,
      wage: val('wage', y),
      wageIndex,
      priceOfficial,
      priceFelt,
      realOfficial,
      realFelt,
      gapPoints: realOfficial - realFelt,
      wagePpp: pppRate ? val('wage', y) / pppRate : null,
      interpolated: flags,
    };
  });
  return {
    baseYear,
    firstYear: years[0],
    lastYear: years[years.length - 1],
    weights: g,
    rows,
    interpolated: Object.fromEntries(need.map((k) => [k, filled[k].interpolated]).filter(([, v]) => v.length)),
  };
}

/** Einkommensreihe im Format des Leistungsgehalt-Kerns ({ firstYear, lastYear, series: { jahr: { value } } }). */
export function toIncomeSeries(country, key = 'realFelt') {
  return {
    firstYear: country.firstYear,
    lastYear: country.lastYear,
    series: Object.fromEntries(country.rows.map((r) => [String(r.year), { value: r[key] }])),
  };
}
