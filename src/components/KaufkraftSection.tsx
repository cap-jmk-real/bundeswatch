import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import type { Kaufkraft, KaufkraftCountry, KaufkraftRow } from '../types';
import { Disclosure } from './Disclosure';
import { Stat } from './Stat';

/**
 * Kaufkraft: amtlicher gegen gefühlten Reallohn je Land, dazu der Lohn in Kaufkraftparität.
 * Alle Werte stammen aus der Datenpipeline (Methodik: docs/KAUFKRAFT-METHODIK.md). Gefüllte Lücken
 * (geometrische Interpolation) sind als hohler Punkt, als kursiver Tabellenwert mit Kreis und im Tooltip markiert.
 * Die Animationen sind abgeschaltet, kein Text liegt über dem Diagramm.
 */

const KEYS = ['DE', 'USA', 'CN'] as const;
type Key = (typeof KEYS)[number];
const COLORS: Record<Key, string> = { DE: '#6b7280', USA: '#2563eb', CN: '#c41e3a' };
const AXIS = { fill: 'var(--ink-muted)', fontSize: 11 };
const GRID = 'var(--border)';
const OFFICIAL = '#1a1d21';

const f1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${f1.format(Math.abs(v))} %`;

const interpText = (c: KaufkraftCountry, row: KaufkraftRow) => {
  const parts: string[] = [];
  for (const [series, list] of Object.entries(c.interpolated)) {
    const hit = list.find((x) => x.year === row.year);
    if (hit) {
      parts.push(
        `${series}: geometrisch zwischen ${hit.fromYear} (${f1.format(hit.fromValue)}) und ${hit.toYear} (${f1.format(hit.toValue)})`,
      );
    }
  }
  return parts.join(', ');
};

type PointProps = { cx?: number; cy?: number; payload?: { flagged?: boolean }; stroke?: string };

function makeDot(color: string, filled: boolean) {
  return function Dot({ cx, cy, payload }: PointProps) {
    if (cx === undefined || cy === undefined || !payload?.flagged) return <g />;
    return <circle cx={cx} cy={cy} r={4.5} fill={filled ? 'var(--bg-elevated)' : 'none'} stroke={color} strokeWidth={2} />;
  };
}

export function KaufkraftSection({ data }: { data: Kaufkraft }) {
  const [sel, setSel] = useState<Key>('DE');
  const c = data.countries[sel];
  const base = data.baseYear;
  const last = (k: Key) => data.countries[k].rows[data.countries[k].rows.length - 1];
  const hasInterp = KEYS.some((k) => Object.keys(data.countries[k].interpolated).length > 0);

  const chartRows = c.rows.map((r) => ({
    year: r.year,
    amtlich: r.realOfficial,
    gefuehlt: r.realFelt,
    flagged: r.interpolated.length > 0,
  }));
  const ppp = KEYS.map((k) => ({
    key: k,
    name: data.countries[k].name,
    value: (last(k).wagePpp ?? 0) / 12,
  }));
  const lastYear = last(sel).year;
  const yMin = Math.floor(Math.min(...chartRows.flatMap((r) => [r.amtlich, r.gefuehlt])) / 5) * 5 - 5;
  const yMax = Math.ceil(Math.max(...chartRows.flatMap((r) => [r.amtlich, r.gefuehlt])) / 5) * 5 + 5;
  const span = yMax - yMin;
  const step = span > 80 ? 20 : span > 40 ? 10 : 5;
  const yTicks: number[] = [];
  for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) yTicks.push(v);

  return (
    <section className="section" id="kaufkraft" aria-labelledby="kk-title">
      <div className="section-head">
        <h2 id="kk-title">Kaufkraft: was ein Lohn wirklich kauft</h2>
        <p>
          Durchschnittslohn geteilt durch Preise, Index {base} gleich 100. Amtlich mit dem Gesamtindex, gefühlt mit
          Lebensmitteln, Wohnen samt Energie und Verkehr.
        </p>
      </div>

      <div className="stats">
        {KEYS.map((k) => {
          const r = last(k);
          return (
            <Stat
              key={k}
              size="third"
              label={`${data.countries[k].name} ${base} bis ${r.year}`}
              value={signed(r.realFelt - 100)}
              sub={
                <>
                  gefühlter Reallohn, amtlich {signed(r.realOfficial - 100)}, Lücke {f1.format(r.realOfficial - r.realFelt)}{' '}
                  Punkte
                </>
              }
            />
          );
        })}
      </div>

      <div className="card kk-card">
        <div className="chart-toggle" role="group" aria-label="Land wählen">
          {KEYS.map((k) => (
            <button key={k} type="button" className={k === sel ? 'is-active' : ''} onClick={() => setSel(k)} aria-pressed={k === sel}>
              {data.countries[k].name}
            </button>
          ))}
        </div>
        <figure className="chart-figure">
          <figcaption>
            <h3>
              {c.name}: Reallohn amtlich und gefühlt, {base} bis {lastYear}
            </h3>
          </figcaption>
          <div className="chart-box" style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" tick={AXIS} />
                <YAxis tick={AXIS} domain={[yMin, yMax]} ticks={yTicks} width={44} />
                <Tooltip
                  labelFormatter={(y: number) => {
                    const row = c.rows.find((r) => r.year === y);
                    return row && row.interpolated.length > 0 ? `${y} (interpoliert)` : String(y);
                  }}
                  formatter={(v: number, n: string) => [f1.format(v), n]}
                />
                <Line type="monotone" dataKey="amtlich" name="Reallohn amtlich" stroke={OFFICIAL} strokeWidth={2} strokeDasharray="5 4" dot={makeDot(OFFICIAL, true)} isAnimationActive={false} />
                <Line type="monotone" dataKey="gefuehlt" name="Reallohn gefühlt" stroke={COLORS[sel]} strokeWidth={2.5} dot={makeDot(COLORS[sel], true)} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <ul className="chart-legend">
            <li>
              <span className="chart-swatch" style={{ background: OFFICIAL }} aria-hidden="true" />
              Reallohn amtlich
            </li>
            <li>
              <span className="chart-swatch" style={{ background: COLORS[sel] }} aria-hidden="true" />
              Reallohn gefühlt
            </li>
            <li>
              <span className="kk-interp" aria-hidden="true">
                ○
              </span>
              interpolierter Wert{hasInterp ? '' : ' (aktuell keiner)'}
            </li>
          </ul>
        </figure>
      </div>

      <figure className="chart-figure card">
        <figcaption>
          <h3>Lohn in Kaufkraftparität, {last('DE').year}</h3>
          <p className="muted">Internationale Dollar je Monat, umgerechnet mit der Parität für private Konsumausgaben.</p>
        </figcaption>
        <div className="chart-box" style={{ height: 180 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ppp} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={AXIS} tickFormatter={(v: number) => f0.format(v)} />
              <YAxis type="category" dataKey="name" width={70} tick={AXIS} interval={0} />
              <Tooltip formatter={(v: number) => [`${f0.format(v)} Int.-$ je Monat`, 'Lohn']} />
              <Bar dataKey="value" name="Lohn" isAnimationActive={false}>
                {ppp.map((p) => (
                  <Cell key={p.key} fill={COLORS[p.key]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="muted kk-foot">
          Die Lohnbegriffe unterscheiden sich: Deutschland und USA nach OECD, China städtische nicht private Einheiten.
        </p>
      </figure>

      <Disclosure label="Jahreswerte, Quellen und Grenzen">
        <div className="table-wrap">
          <table className="data-table">
            <caption className="muted">
              {c.name}, Index {base} gleich 100. Ein Kreis markiert einen interpolierten Wert, der Tooltip nennt die Anker.
            </caption>
            <thead>
              <tr>
                <th scope="col">Jahr</th>
                <th scope="col">Lohn</th>
                <th scope="col">Preise amtlich</th>
                <th scope="col">Preise Alltag</th>
                <th scope="col">Reallohn amtlich</th>
                <th scope="col">Reallohn gefühlt</th>
              </tr>
            </thead>
            <tbody>
              {c.rows.map((r) => {
                const flagged = r.interpolated.length > 0;
                const tip = flagged ? `Interpoliert: ${interpText(c, r)}` : undefined;
                return (
                  <tr key={r.year} className={flagged ? 'kk-row--interp' : undefined} title={tip}>
                    <td>
                      {r.year}
                      {flagged && (
                        <span className="kk-interp" aria-label="interpoliert">
                          {' '}
                          ○
                        </span>
                      )}
                    </td>
                    <td className="num">{f1.format(r.wageIndex)}</td>
                    <td className="num">{f1.format(r.priceOfficial)}</td>
                    <td className="num">{f1.format(r.priceFelt)}</td>
                    <td className="num">{f1.format(r.realOfficial)}</td>
                    <td className="num">{f1.format(r.realFelt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p>
          Gewichte des Alltagsindex ({c.name}, {c.weightsYear}): {data.groups.food} {f1.format(c.weights.food * 100)} %,{' '}
          {data.groups.housing} {f1.format(c.weights.housing * 100)} %, {data.groups.transport}{' '}
          {f1.format(c.weights.transport * 100)} %.
        </p>
        <p>
          Quellen: OECD (Löhne und Preise), ILOSTAT (Gewichte), Weltbank (Kaufkraftparität), für China das Statistische
          Jahrbuch des Nationalen Statistikamts. Alle Details, Lücken und Grenzen stehen in der{' '}
          <Link to="/leistungsgehalt/methodik">Methodik</Link>.
        </p>
      </Disclosure>
    </section>
  );
}
