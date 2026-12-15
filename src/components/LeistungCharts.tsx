import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  COMPONENT_COLORS,
  COMPONENT_KEYS,
  COMPONENT_LABELS,
  factionComponentAverages,
  factionCompareRows,
  pensionBarRows,
  salaryBarRows,
  shortFaction,
  timelinePoints,
} from '../lib/leistungCharts';
import { formatEur } from '../lib/format';
import type { LeistungDetail, LeistungMeta, Member } from '../types';
import { Disclosure } from './Disclosure';
import { SatireTag } from './Satire';

/**
 * Diagramme zum Leistungsgehalt. Alle Werte kommen aus den berechneten Daten (Rechenkern und Pipeline),
 * keine Beispieldaten. Die Animationen sind abgeschaltet, damit kein Text über einer Bewegung liegt.
 * Achsen und Gitter nutzen die CSS-Variablen der Seite, damit ein Farbschema sie mitnimmt.
 */

const AXIS = { fill: 'var(--ink-muted)', fontSize: 11 };
const GRID = 'var(--border)';
const OFFICIAL = COMPONENT_COLORS.official;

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

/** Achsenbeschriftung, die lange Namen auf mehrere Zeilen umbricht. */
function WrapTick(props: { x?: number; y?: number; payload?: { value: string }; maxChars?: number; anchor?: 'end' | 'middle' }) {
  const { x = 0, y = 0, payload, maxChars = 16, anchor = 'end' } = props;
  const words = String(payload?.value ?? '').replace(/-(?=\S)/g, '- ').split(' ');
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    const joined = last === undefined ? w : last.endsWith('-') ? `${last}${w}` : `${last} ${w}`;
    if (last !== undefined && joined.length <= maxChars) lines[lines.length - 1] = joined;
    else lines.push(w);
  }
  const dy0 = -((lines.length - 1) * 6.5);
  return (
    <text x={x} y={y} textAnchor={anchor} fill="var(--ink-muted)" fontSize={11}>
      {lines.map((ln, i) => (
        <tspan key={i} x={x} dy={i === 0 ? dy0 + 4 : 13}>
          {ln}
        </tspan>
      ))}
    </text>
  );
}

function Legend({ items }: { items: { key: string; label: string; color: string }[] }) {
  return (
    <ul className="chart-legend">
      {items.map((i) => (
        <li key={i.key}>
          <span className="chart-swatch" style={{ background: i.color }} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function Frame({
  title,
  note,
  height,
  children,
  legend,
}: {
  title: string;
  note?: string;
  height: number;
  children: React.ReactNode;
  legend?: { key: string; label: string; color: string }[];
}) {
  return (
    <figure className="chart-figure">
      <figcaption>
        <h3>{title}</h3>
      </figcaption>
      <div className="chart-box" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {children as React.ReactElement}
        </ResponsiveContainer>
      </div>
      {legend && <Legend items={legend} />}
      {note && (
        <Disclosure label="Erläuterung">
          <p>{note}</p>
        </Disclosure>
      )}
    </figure>
  );
}

const componentLegend = COMPONENT_KEYS.map((k) => ({ key: k, label: COMPONENT_LABELS[k], color: COMPONENT_COLORS[k] }));
const eurTooltip = (v: number, name: string) => [formatEur(v), name] as [string, string];

type MemberProps = { member: Member; meta: LeistungMeta; detail: LeistungDetail | null };

export function MemberCharts({ member, meta, detail }: MemberProps) {
  const l = member.leistung;
  const narrow = useNarrow();
  if (!l) return null;

  const bars = salaryBarRows(l, meta, member.actualMonthlyPay);
  const pensions = pensionBarRows(l, member);
  const points = detail ? timelinePoints(detail.timeline) : [];
  const hasTimeline = points.some((p) => p.inOffice);
  const yAxisWidth = narrow ? 92 : 150;

  return (
    <div className="chart-grid">
      <Frame
        title="Bausteine des Leistungsgehalts neben der echten Entschädigung"
        note="Monatsbeträge. Jeder Balken ist ein Land der Wohlstandsreihe, die letzte Zeile ist die echte Entschädigung. Basis, Gesetze, Steuern und Beitrag sind gleich, nur Wohlstand und Langzeitprämie ändern sich mit dem Land."
        height={narrow ? 340 : 320}
        legend={[...componentLegend, { key: 'official', label: 'Echte Entschädigung', color: OFFICIAL }]}
      >
        <BarChart data={bars} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={AXIS} tickFormatter={eurTick} />
          <YAxis
            type="category"
            dataKey="label"
            width={yAxisWidth}
            tick={<WrapTick maxChars={narrow ? 12 : 22} />}
            interval={0}
          />
          <Tooltip formatter={eurTooltip} />
          {COMPONENT_KEYS.map((k) => (
            <Bar key={k} dataKey={k} name={COMPONENT_LABELS[k]} stackId="s" fill={COMPONENT_COLORS[k]} isAnimationActive={false} />
          ))}
          <Bar dataKey="official" name="Echte Entschädigung" stackId="s" fill={OFFICIAL} isAnimationActive={false} />
        </BarChart>
      </Frame>

      <Frame
        title="Rente: Leistungsrente gegen echte Altersentschädigung"
        note="Monatsbeträge. Die Leistungsrente ist mit dem realen Einkommen des jeweiligen Landes fortgeschrieben. Die echte Altersentschädigung ist die Schätzung nach § 20 AbgG, die Anwesenheits-Variante stammt von der Dashboard-Seite."
        height={narrow ? 340 : 300}
      >
        <BarChart data={pensions} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tick={AXIS} tickFormatter={eurTick} />
          <YAxis type="category" dataKey="label" width={yAxisWidth + 20} tick={<WrapTick maxChars={narrow ? 13 : 26} />} interval={0} />
          <Tooltip formatter={(v: number) => [formatEur(v), 'Monatlich']} />
          <Bar dataKey="value" isAnimationActive={false}>
            {pensions.map((r) => (
              <Cell key={r.label} fill={r.kind === 'leistung' ? COMPONENT_COLORS.deferred : r.kind === 'real' ? OFFICIAL : '#9ca3af'} />
            ))}
          </Bar>
        </BarChart>
      </Frame>

      {hasTimeline && (
        <Disclosure label="Verlauf über die Jahre" wide>
          <Frame
            title="Leistungsgehalt über die Jahre neben der echten Entschädigung"
            note="Monatsbeträge je Kalenderjahr, nur Jahre im Amt. Gerechnet mit dem Kern des jeweiligen Jahres, der Basis nach der Reallohn-Regel (volle Entschädigung in Jahren mit steigenden Reallöhnen, sonst Mindestlohn) und dem Bürgereinkommen bis zu diesem Jahr. Jedes Jahr wird das Leistungsgehalt rückblickend zum Jahresende berechnet, die Langzeitprämie ist der bis dahin gereifte Teil. Die Linie ist die echte Entschädigung nominal im Jahresdurchschnitt, sie fehlt vor 2001."
            height={narrow ? 320 : 360}
            legend={[...componentLegend.slice(0, 5), { key: 'deferred', label: 'Langzeitprämie (gereift)', color: COMPONENT_COLORS.deferred }, { key: 'official', label: 'Echte Entschädigung (Linie)', color: OFFICIAL }]}
          >
            <ComposedChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={AXIS} interval="preserveStartEnd" minTickGap={narrow ? 18 : 10} />
              <YAxis tick={AXIS} tickFormatter={eurTick} width={narrow ? 48 : 60} />
              <Tooltip formatter={eurTooltip} labelFormatter={(y) => `Jahr ${y}`} />
              {COMPONENT_KEYS.map((k) => (
                <Bar key={k} dataKey={k} name={k === 'deferred' ? 'Langzeitprämie (gereift)' : COMPONENT_LABELS[k]} stackId="t" fill={COMPONENT_COLORS[k]} isAnimationActive={false} />
              ))}
              <Line dataKey="official" name="Echte Entschädigung" type="stepAfter" stroke={OFFICIAL} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            </ComposedChart>
          </Frame>

          <Frame
            title="Rente über die Jahre: Anspruch zum Jahresende"
            note="Monatsbeträge. Die Leistungsrente ist der bis dahin erworbene Anspruch, mit dem realen Einkommen fortgeschrieben, auch nach dem Ausscheiden. Die echte Altersentschädigung ist die Schätzung nach § 20 AbgG mit der Entschädigung des Jahres."
            height={narrow ? 280 : 300}
            legend={[
              { key: 'claim', label: 'Leistungsrente (Anspruch)', color: COMPONENT_COLORS.deferred },
              { key: 'real', label: 'Echte Altersentschädigung (Schätzung)', color: OFFICIAL },
            ]}
          >
            <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
              <XAxis dataKey="year" tick={AXIS} interval="preserveStartEnd" minTickGap={narrow ? 18 : 10} />
              <YAxis tick={AXIS} tickFormatter={eurTick} width={narrow ? 48 : 60} />
              <Tooltip formatter={eurTooltip} labelFormatter={(y) => `Jahr ${y}`} />
              <Line dataKey="pensionClaim" name="Leistungsrente (Anspruch)" type="monotone" stroke={COMPONENT_COLORS.deferred} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line dataKey="pensionReal" name="Echte Altersentschädigung (Schätzung)" type="monotone" stroke={OFFICIAL} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </Frame>
        </Disclosure>
      )}
    </div>
  );
}

export function OverviewCharts({ meta, members }: { meta: LeistungMeta; members: Member[] }) {
  const narrow = useNarrow();
  const comps = factionComponentAverages(members, meta).map((r) => ({ ...r, name: shortFaction(r.faction) }));
  const compare = factionCompareRows(meta).map((r) => ({ ...r, name: shortFaction(r.faction) }));
  const official = meta.officialPay.monthlyEur;
  const h = Math.max(260, comps.length * (narrow ? 52 : 46) + 60);
  const yw = narrow ? 84 : 120;

  return (
    <section className="section">
      <div className="section-head">
        <h2>
          Woraus sich das Gehalt zusammensetzt <SatireTag short />
        </h2>
      </div>
      <div className="chart-grid card">
        <Frame
          title="Bausteine im Fraktionsmittel"
          note={`Mittel der sofort angerechneten Bausteine und der gereiften Langzeitprämie je Fraktion, Monatsbeträge. Die senkrechte Linie ist die echte Entschädigung (${formatEur(official)}).`}
          height={h}
          legend={componentLegend}
        >
          <BarChart data={comps} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tick={AXIS} tickFormatter={eurTick} domain={[0, (max: number) => Math.max(max, official) * 1.02]} />
            <YAxis type="category" dataKey="name" width={yw} tick={<WrapTick maxChars={narrow ? 11 : 17} />} interval={0} />
            <Tooltip formatter={eurTooltip} />
            <ReferenceLine x={official} stroke={OFFICIAL} strokeDasharray="4 3" strokeWidth={2} />
            {COMPONENT_KEYS.map((k) => (
              <Bar key={k} dataKey={k} name={COMPONENT_LABELS[k]} stackId="s" fill={COMPONENT_COLORS[k]} isAnimationActive={false} />
            ))}
          </BarChart>
        </Frame>

        <Disclosure label="Ländervergleich je Fraktion als Diagramm" wide>
        <Frame
          title="Deutschland, USA und China je Fraktion"
          note={`Mittleres Leistungsgehalt gesamt je Fraktion mit dem Wohlstand des jeweiligen Landes (gefühlter Reallohn für alle drei). Die senkrechte Linie ist die echte Entschädigung (${formatEur(official)}).`}
          height={h + 60}
          legend={[
            { key: 'DE', label: 'Deutschland', color: '#6b7280' },
            { key: 'USA', label: 'USA', color: '#2563eb' },
            { key: 'CN', label: 'China', color: '#c41e3a' },
          ]}
        >
          <BarChart data={compare.map((r) => ({ ...r, name: shortFaction(r.faction) }))} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tick={AXIS} tickFormatter={eurTick} domain={[0, (max: number) => Math.max(max, official) * 1.02]} />
            <YAxis type="category" dataKey="name" width={yw} tick={<WrapTick maxChars={narrow ? 11 : 17} />} interval={0} />
            <Tooltip formatter={(v: number, n: string) => [formatEur(v), n]} />
            <ReferenceLine x={official} stroke={OFFICIAL} strokeDasharray="4 3" strokeWidth={2} />
            <Bar dataKey="DE" name="Deutschland" fill="#6b7280" isAnimationActive={false} />
            <Bar dataKey="USA" name="USA" fill="#2563eb" isAnimationActive={false} />
            <Bar dataKey="CN" name="China" fill="#c41e3a" isAnimationActive={false} />
          </BarChart>
        </Frame>
        </Disclosure>
      </div>
    </section>
  );
}
