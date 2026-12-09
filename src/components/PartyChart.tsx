import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { SiteData } from '../types';

type Props = {
  partyStats: SiteData['partyStats'];
};

const pctLabel = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

export function PartyChart({ partyStats }: Props) {
  const data = partyStats.map((p) => ({
    name: p.faction,
    anteil: Math.round(p.avgAttendance * 1000) / 10,
    count: p.count,
  }));

  return (
    <section className="section">
      <div className="section-head">
        <h2>Teilnahme nach Fraktion</h2>
        <p>Durchschnitt der Mitglieder je Fraktion.</p>
      </div>
      <div className="card">
        <div className="chart-box" style={{ height: Math.max(220, data.length * 44 + 24) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis
                type="category"
                dataKey="name"
                width={116}
                tick={{ fill: 'var(--ink)', fontSize: 13 }}
                tickLine={false}
                axisLine={false}
                interval={0}
              />
              <Tooltip
                formatter={(value: number) => [pctLabel(value), 'Ø Teilnahme']}
                labelFormatter={(label, payload) => `${label} (${payload?.[0]?.payload?.count ?? 0} Mitglieder)`}
              />
              <Bar dataKey="anteil" fill="#b81935" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false}>
                <LabelList
                  dataKey="anteil"
                  position="right"
                  formatter={pctLabel}
                  style={{ fill: 'var(--ink)', fontSize: 13, fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
