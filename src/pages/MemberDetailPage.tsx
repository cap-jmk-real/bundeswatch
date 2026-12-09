import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Disclaimer } from '../components/Disclaimer';
import { LeistungSection } from '../components/LeistungSection';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { usePeriod } from '../data/PeriodContext';
import { loadTimelines } from '../data/loadSiteData';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';
import type { VoteTimelineEntry } from '../types';

export function MemberDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { siteData, periodId, loading } = usePeriod();
  const [timeline, setTimeline] = useState<VoteTimelineEntry[] | null>(null);

  const member = useMemo(
    () => siteData?.members.find((m) => m.slug === slug),
    [siteData, slug],
  );

  useEffect(() => {
    if (!slug) return;
    loadTimelines(periodId).then((all) => setTimeline(all[slug] ?? []));
  }, [slug, periodId]);

  const chartData = useMemo(() => {
    if (!member || !timeline) return [];
    let running = 0;
    let n = 0;
    return timeline.map((v) => {
      n += 1;
      if (v.present) running += 1;
      return {
        date: v.date,
        label: v.label.length > 40 ? `${v.label.slice(0, 38)}…` : v.label,
        rate: Math.round((running / n) * 1000) / 10,
        vote: v.vote,
      };
    });
  }, [member, timeline]);

  if (loading) return <p>Lade…</p>;
  if (!siteData) return <p>Keine Daten.</p>;
  if (!member) {
    return (
      <p>
        Abgeordnete:r nicht gefunden.{' '}
        <Link to="/">Zurück zum Dashboard</Link>
      </p>
    );
  }

  return (
    <>
      <div className="panel" style={{ marginBottom: '1rem' }}>
        <PeriodSwitcher />
      </div>
      <Disclaimer fetchDate={siteData.meta.fetchDate} />
      <p>
        <Link to="/">← Dashboard</Link>
      </p>
      <section className="panel">
        <h2>{member.name}</h2>
        <p>
          {member.faction} · {member.state} · Partei: {member.party}
        </p>
        {member.profileUrl && (
          <p>
            <a href={member.profileUrl} target="_blank" rel="noopener noreferrer">
              Profil auf abgeordnetenwatch.de
            </a>
          </p>
        )}
        <div className="kpi-grid">
          <article className="kpi-card">
            <p className="kpi-label">Teilnahme (Proxy)</p>
            <p className="kpi-value">{formatPercent(member.attendanceRate)}</p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              {member.votesPresent} von {member.votesTotal} Abstimmungen
            </p>
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Hypothetische Entschädigung</p>
            <p className="kpi-value">
              {formatEur(member.hypotheticalMonthlyPay)}
            </p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              Ist: {formatEur(member.actualMonthlyPay)}
            </p>
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Hypothetische Altersentschädigung</p>
            <p className="kpi-value">
              {formatEur(member.hypotheticalPensionMonthly)}/Monat
            </p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              Ist (geschätzt): {formatEur(member.actualPensionMonthly)}
            </p>
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Mitgliedschaft (Jahre, Mandatsdaten)</p>
            <p className="kpi-value">{member.membershipYears.toFixed(2)}</p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              Davon in dieser WP: {member.membershipYearsInViewedPeriod.toFixed(2)}{' '}
              · effektiv gewichtet:{' '}
              {member.effectiveMembershipYears.toFixed(2)}
            </p>
          </article>
        </div>
      </section>
      {siteData.leistung && member.leistung && (
        <LeistungSection member={member} meta={siteData.leistung} periodId={periodId} />
      )}
      <section className="panel">
        <h2>Teilnahme über die Zeit (kumuliert)</h2>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e2d8" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10 }}
                tickFormatter={(d) => formatDateDE(d)}
              />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
              <Tooltip
                labelFormatter={(d) => formatDateDE(String(d))}
                formatter={(val: number) => [`${val} %`, 'Ø Teilnahme']}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="rate"
                name="Kumulierte Teilnahme"
                stroke="#c41e3a"
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="panel">
        <h2>Einzelne Abstimmungen</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Datum</th>
                <th>Abstimmung</th>
                <th>Stimme</th>
              </tr>
            </thead>
            <tbody>
              {(timeline ?? []).map((v) => (
                <tr key={`${v.pollId}-${v.date}`}>
                  <td>{formatDateDE(v.date)}</td>
                  <td>{v.label}</td>
                  <td>{v.vote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}