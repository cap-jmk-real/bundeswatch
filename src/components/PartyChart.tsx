import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SiteData } from '../types';

type Props = {
  partyStats: SiteData['partyStats'];
};

export function PartyChart({ partyStats }: Props) {
  const data = partyStats.map((p) => ({
    name: p.faction.length > 22 ? `${p.faction.slice(0, 20)}…` : p.faction,
    fullName: p.faction,
    anteil: Math.round(p.avgAttendance * 1000) / 10,
    count: p.count,
  }));

  return (
    <section className="panel">
      <h2>Durchschnittliche Teilnahme nach Fraktion</h2>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 64 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8e2d8" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11 }}
              angle={-35}
              textAnchor="end"
              interval={0}
              height={70}
            />
            <YAxis
              unit="%"
              domain={[0, 100]}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              formatter={(value: number) => [`${value} %`, 'Ø Teilnahme']}
              labelFormatter={(_, payload) =>
                payload?.[0]?.payload?.fullName ?? ''
              }
            />
            <Bar dataKey="anteil" fill="#c41e3a" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}