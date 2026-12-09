import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Disclaimer } from '../components/Disclaimer';
import { LeistungSection } from '../components/LeistungSection';
import { Disclosure } from '../components/Disclosure';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { Stat } from '../components/Stat';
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
        Abgeordnete:r nicht gefunden. <Link to="/">Zurück zur Übersicht</Link>
      </p>
    );
  }

  const samePartyAsFaction = member.party === member.faction;

  return (
    <>
      <section className="section">
        <div className="toolbar">
          <Link className="back" to="/">
            ← Übersicht
          </Link>
          <PeriodSwitcher />
        </div>
        <div className="page-head">
          <h2>{member.name}</h2>
          <p>
            {member.faction}
            {!samePartyAsFaction && ` (${member.party})`} · {member.state}
            {member.profileUrl && (
              <>
                {' · '}
                <a href={member.profileUrl} target="_blank" rel="noopener noreferrer">
                  abgeordnetenwatch.de
                </a>
              </>
            )}
          </p>
        </div>
        <Disclaimer fetchDate={siteData.meta.fetchDate} />
        <div className="stats">
          <Stat
            size="hero"
            label="Teilnahme (Proxy)"
            value={formatPercent(member.attendanceRate)}
            sub={`${member.votesPresent} von ${member.votesTotal} Abstimmungen`}
          />
          <Stat
            size="quarter"
            label="Hypothetische Entschädigung"
            value={formatEur(member.hypotheticalMonthlyPay)}
            unit="/ Monat"
            sub={
              <>
                Heute: <strong>{formatEur(member.actualMonthlyPay)}</strong>
              </>
            }
          />
          <Stat
            size="quarter"
            label="Hypothetische Altersentschädigung"
            value={formatEur(member.hypotheticalPensionMonthly)}
            unit="/ Monat"
            sub={
              <>
                Heute (geschätzt): <strong>{formatEur(member.actualPensionMonthly)}</strong>
              </>
            }
          />
        </div>
        <Disclosure label="Mitgliedschaft und Rechenweg">
          <p>
            Mitgliedschaft laut Mandatsdaten: {member.membershipYears.toFixed(2)} Jahre, davon{' '}
            {member.membershipYearsInViewedPeriod.toFixed(2)} in dieser Wahlperiode. Für die Hypothese effektiv
            gewichtet: {member.effectiveMembershipYears.toFixed(2)} Jahre.
          </p>
          <p>
            Entschädigung = {formatEur(siteData.compensation.abgeordnetenentschaedigungMonthlyEur)} × Teilnahmequote. Altersentschädigung nach § 20 AbgG: 2,5 % der monatlichen
            Entschädigung je Mitgliedsjahr, höchstens 65 %.
          </p>
        </Disclosure>
      </section>
      {siteData.leistung && member.leistung && (
        <LeistungSection member={member} meta={siteData.leistung} periodId={periodId} />
      )}
      <section className="section">
        <div className="section-head">
          <h2>Teilnahme über die Zeit</h2>
          <p>Kumulierte Teilnahme an namentlichen Abstimmungen.</p>
        </div>
        <div className="card">
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                  tickFormatter={(d) => formatDateDE(d)}
                  minTickGap={48}
                />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} width={48} />
                <Tooltip
                  labelFormatter={(d) => formatDateDE(String(d))}
                  formatter={(val: number) => [`${val} %`, 'Ø Teilnahme']}
                />
                <Line
                  type="monotone"
                  dataKey="rate"
                  name="Kumulierte Teilnahme"
                  stroke="#b81935"
                  dot={false}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <h2>Einzelne Abstimmungen</h2>
          <p>{(timeline ?? []).length} namentliche Abstimmungen.</p>
        </div>
        <Disclosure label="Alle Abstimmungen anzeigen" wide>
          <div className="table-wrap">
            <table className="data-table table-prose stack">
              <thead>
                <tr>
                  <th scope="col">Datum und Abstimmung</th>
                  <th scope="col">Stimme</th>
                </tr>
              </thead>
              <tbody>
                {(timeline ?? []).map((v) => (
                  <tr key={`${v.pollId}-${v.date}`}>
                    <td className="cell-name">
                      <span className="sub">{formatDateDE(v.date)}</span>
                      {v.label}
                    </td>
                    <td data-label="Stimme">{v.vote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      </section>
    </>
  );
}
