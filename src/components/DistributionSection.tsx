import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { loadLeistungDetail } from '../data/loadSiteData';
import {
  DIST_COLORS,
  DIST_COUNTRIES,
  DIST_LABELS,
  currentValues,
  distributionStats,
  histogram,
  yearlyDistribution,
  type DistMember,
} from '../lib/distribution';
import { formatEur, formatPercent } from '../lib/format';
import type { LeistungDetail } from '../types';
import { SatireBanner, SatireTag } from './Satire';

const AXIS = { fill: 'var(--ink-muted)', fontSize: 11 };
const GRID = 'var(--border)';
const OFFICIAL = '#1a1d21';

function useNarrow(limit = 640) {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(`(max-width: ${limit}px)`).matches : false,
  );
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(`(max-width: ${limit}px)`);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [limit]);
  return narrow;
}

const eurTick = (v: number) => `${Math.round(v).toLocaleString('de-DE')}`;

function Legend({ items }: { items: { key: string; label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="chart-legend">
      {items.map((i) => (
        <li key={i.key}>
          <span
            className="chart-swatch"
            style={i.dashed ? { background: 'transparent', borderTop: `2px dashed ${i.color}`, borderRadius: 0, height: 0 } : { background: i.color }}
            aria-hidden="true"
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

type Props = {
  members: DistMember[];
  periodId: number;
  periodLabel: string;
  official: number;
};

export function DistributionSection({ members, periodId, periodLabel, official }: Props) {
  const narrow = useNarrow();
  const [detail, setDetail] = useState<Record<string, LeistungDetail> | null>(null);

  useEffect(() => {
    let alive = true;
    loadLeistungDetail(periodId).then((d) => {
      if (alive) setDetail(d);
    });
    return () => {
      alive = false;
    };
  }, [periodId]);

  const values = useMemo(
    () => ({
      main: currentValues(members, 'main'),
      USA: currentValues(members, 'USA'),
      CN: currentValues(members, 'CN'),
    }),
    [members],
  );
  const stats = useMemo(
    () => ({
      main: distributionStats(values.main, official),
      USA: distributionStats(values.USA, official),
      CN: distributionStats(values.CN, official),
    }),
    [values, official],
  );
  const bins = useMemo(() => histogram(values, narrow ? 1000 : 500, [official]), [values, official]);
  const officialBin = bins.find((b) => official >= b.from && official < b.to)?.from;
  const slugs = useMemo(() => members.filter((m) => m.leistung).map((m) => m.slug), [members]);
  const series = useMemo(() => (detail ? yearlyDistribution(detail, slugs) : []), [detail, slugs]);

  // Auf dem Handy nur wenige kurze Beschriftungen (alle 2.000 €, z. B. "4k"), sonst jede zweite Klasse
  const axisTicks = bins
    .map((b) => b.from)
    .filter((f) => (narrow ? f % 2000 === 0 : f % 1000 === 0));
  const kTick = (v: number) => `${(v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}k`;

  if (!values.main.length) return null;

  return (
    <section className="panel dist-section">
      <SatireBanner />
      <h2>
        Verteilung des hypothetischen Leistungsgehalts <SatireTag short />
      </h2>
      <p className="muted">
        Wie verteilt sich das hypothetische Leistungsgehalt über die Mitglieder des Bundestags ({periodLabel}) und wie
        sähe es mit dem Wohlstand der USA oder Chinas aus? Zuerst der heutige Stand, darunter die Entwicklung über die
        Jahre. Alle Werte sind Monatswerte aus der offenen Formel.{' '}
        <Link to="/leistungsgehalt/methodik">Formel, Quellen und Grenzen</Link>
      </p>

      <h3>
        Ist-Zustand <SatireTag short />
      </h3>
      <div className="chart-box" style={{ height: narrow ? 300 : 340 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bins} margin={{ top: 8, right: 12, left: 0, bottom: narrow ? 60 : 50 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="from"
              tick={AXIS}
              tickFormatter={narrow ? kTick : eurTick}
              angle={narrow ? 0 : -35}
              textAnchor={narrow ? 'middle' : 'end'}
              interval={0}
              ticks={axisTicks}
              height={narrow ? 30 : 50}
            />
            <YAxis tick={AXIS} allowDecimals={false} width={narrow ? 36 : 44} />
            <Tooltip
              labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
              formatter={(v: number, n: string) => [`${v} Mitglieder`, n]}
            />
            {DIST_COUNTRIES.map((c) => (
              <Bar key={c} dataKey={c} name={DIST_LABELS[c]} fill={DIST_COLORS[c]} isAnimationActive={false} />
            ))}
            <ReferenceLine
              x={officialBin}
              stroke={OFFICIAL}
              strokeDasharray="4 3"
              strokeWidth={2}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Legend
        items={[
          ...DIST_COUNTRIES.map((c) => ({ key: c, label: `Anzahl Mitglieder (${DIST_LABELS[c]})`, color: DIST_COLORS[c] })),
          { key: 'official', label: `Echte Entschädigung ${formatEur(official)} (gestrichelte Linie am Anfang ihrer Klasse)`, color: OFFICIAL, dashed: true },
        ]}
      />
      <p className="muted chart-axis-note">Waagerecht: Leistungsgehalt in Euro je Monat in Klassen von {narrow ? '1.000' : '500'} €. Senkrecht: Anzahl der Mitglieder.</p>
      <p className="muted chart-axis-note">
        Der Hauptteil der Mitglieder liegt zwischen 2.500 € und 6.500 €. Die echte Entschädigung liegt weit rechts,
        einzelne China-Werte reichen bis etwa 13.200 €.
      </p>

      <div className="dist-stats">
        {DIST_COUNTRIES.map((c) => {
          const st = stats[c];
          if (!st) return null;
          return (
            <article className="kpi-card" key={c}>
              <p className="kpi-label">{DIST_LABELS[c]}</p>
              <dl className="dist-dl">
                <dt>Mitglieder</dt>
                <dd>{st.n}</dd>
                <dt>Median</dt>
                <dd>{formatEur(st.median)}</dd>
                <dt>Kleinster Wert</dt>
                <dd>{formatEur(st.min)}</dd>
                <dt>Größter Wert</dt>
                <dd>{formatEur(st.max)}</dd>
                <dt>Unter der echten Entschädigung</dt>
                <dd>
                  {st.below} ({formatPercent(st.shareBelow)})
                </dd>
                <dt>Über der echten Entschädigung</dt>
                <dd>
                  {st.above} ({formatPercent(st.shareAbove)})
                </dd>
              </dl>
              <SatireTag short />
            </article>
          );
        })}
      </div>

      <h3>
        Zeitreihe: Median und mittlere 80 Prozent (P10 bis P90) <SatireTag short />
      </h3>
      <p className="muted">
        Je Kalenderjahr das rückblickend zum Jahresende berechnete Leistungsgehalt aller Mitglieder, die in diesem Jahr im
        Amt waren. Die Linie ist der Median, das Band reicht vom 10. bis zum 90. Perzentil. Die schwarze gestrichelte Linie
        ist die echte Entschädigung im Jahresdurchschnitt (nominal, vor 2001 keine Werte).
      </p>
      {series.length > 0 ? (
        <>
          <div className="chart-box" style={{ height: narrow ? 320 : 380 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                <XAxis dataKey="year" tick={AXIS} interval="preserveStartEnd" minTickGap={narrow ? 18 : 10} />
                <YAxis tick={AXIS} tickFormatter={eurTick} width={narrow ? 48 : 60} />
                <Tooltip
                  labelFormatter={(y) => `Jahr ${y}`}
                  formatter={(v: number | [number, number], name: string) =>
                    Array.isArray(v) ? [`${formatEur(v[0])} bis ${formatEur(v[1])}`, name] : [formatEur(v), name]
                  }
                />
                {DIST_COUNTRIES.map((c) => (
                  <Area
                    key={`${c}-band`}
                    dataKey={`${c}_band`}
                    name={`P10 bis P90 ${DIST_LABELS[c]}`}
                    stroke="none"
                    fill={DIST_COLORS[c]}
                    fillOpacity={0.13}
                    isAnimationActive={false}
                    legendType="none"
                  />
                ))}
                {DIST_COUNTRIES.map((c) => (
                  <Line
                    key={`${c}-median`}
                    dataKey={`${c}_median`}
                    name={`Median ${DIST_LABELS[c]}`}
                    type="monotone"
                    stroke={DIST_COLORS[c]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
                <Line
                  dataKey="official"
                  name="Echte Entschädigung"
                  type="stepAfter"
                  stroke={OFFICIAL}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <Legend
            items={[
              ...DIST_COUNTRIES.map((c) => ({ key: c, label: `Median ${DIST_LABELS[c]} (Band P10 bis P90)`, color: DIST_COLORS[c] })),
              { key: 'official', label: 'Echte Entschädigung (gestrichelt)', color: OFFICIAL, dashed: true },
            ]}
          />
        </>
      ) : (
        <p className="muted">Zeitreihe wird geladen…</p>
      )}

      <h3>Hinweise</h3>
      <ul className="muted">
        <li>
          Die Deutschland-Werte nutzen die Eurostat-Reihe (reales verfügbares Einkommen der Haushalte je Einwohner). Für
          USA und China und für die Deutschland-Spalte im Vergleich gilt die Weltbank-Reihe (BIP je Einwohner). Die
          Startseite zeigt für Deutschland die Eurostat-Reihe.
        </li>
        <li>
          Basis ist der heutige Mindestlohn für alle Jahre. Die echte Entschädigung ist nominal, die Reihen sind daher
          nicht inflationsbereinigt gegeneinander gestellt.
        </li>
        <li>
          Beschlossene Gesetze und Initiativen gibt es erst ab der 20. Wahlperiode (2021). Frühere Jahre rechnen nur mit
          Basis und Wohlstand.
        </li>
        <li>
          Satire und Gedankenspiel, keine Bewertung realer Leistung. Gewichte und Multiplikatoren sind freie Setzungen.
        </li>
      </ul>
    </section>
  );
}
