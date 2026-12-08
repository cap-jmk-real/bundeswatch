import { useEffect, useMemo, useState } from 'react';
import { Disclaimer } from '../components/Disclaimer';
import { MemberTable } from '../components/MemberTable';
import { PartyChart } from '../components/PartyChart';
import { loadSiteData } from '../data/loadSiteData';
import { formatEur, formatPercent } from '../lib/format';
import type { SiteData } from '../types';

function KpiGrid({
  overview,
  compensation,
  meta,
}: {
  overview: SiteData['overview'];
  compensation: SiteData['compensation'];
  meta: SiteData['meta'];
}) {
  return (
    <div className="kpi-grid">
      <article className="kpi-card">
        <p className="kpi-label">Ø Teilnahme (Proxy)</p>
        <p className="kpi-value">{formatPercent(overview.avgAttendance)}</p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Namentliche Abstimmungen</p>
        <p className="kpi-value">{meta.pollCount}</p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Abgeordnete erfasst</p>
        <p className="kpi-value">{meta.memberCount}</p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Summe hypothet. „Ersparnis“ / Monat</p>
        <p className="kpi-value">
          {formatEur(overview.totalHypotheticalMonthlySavings)}
        </p>
      </article>
      <article className="kpi-card">
        <p className="kpi-label">Entschädigung (Ist, § 11 AbgG)</p>
        <p className="kpi-value">
          {formatEur(compensation.abgeordnetenentschaedigungMonthlyEur)}
        </p>
        <p className="kpi-label" style={{ marginTop: '0.5rem' }}>
          ab {compensation.validFrom}
        </p>
      </article>
    </div>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<SiteData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSiteData()
      .then(setData)
      .catch((e) => setError(String(e)));
  }, []);

  const factions = useMemo(
    () =>
      [...new Set((data?.members ?? []).map((m) => m.faction))].sort((a, b) =>
        a.localeCompare(b, 'de'),
      ),
    [data],
  );
  const states = useMemo(
    () =>
      [...new Set((data?.members ?? []).map((m) => m.state))].sort((a, b) =>
        a.localeCompare(b, 'de'),
      ),
    [data],
  );

  if (error) {
    return <p role="alert">Daten konnten nicht geladen werden: {error}</p>;
  }
  if (!data || data.members.length === 0) {
    return (
      <p>
        Noch keine Daten — bitte <code>npm run fetch:data</code> und{' '}
        <code>npm run build:data</code> ausführen.
      </p>
    );
  }

  const { overview, compensation, meta } = data;

  return (
    <>
      <Disclaimer fetchDate={meta.fetchDate} />
      <KpiGrid overview={overview} compensation={compensation} meta={meta} />
      <PartyChart partyStats={data.partyStats} />
      <section className="panel">
        <h2>Kostenpauschale (nicht in der Hypothese enthalten)</h2>
        <p>
          Zusätzlich zur Abgeordnetenentschädigung erhalten MdB eine monatliche
          Kostenpauschale für die Amtsausstattung von{' '}
          <strong>{formatEur(compensation.kostenpauschaleMonthlyEur)}</strong>{' '}
          (Stand {compensation.validFrom}). {compensation.kostenpauschaleNote}
        </p>
      </section>
      <MemberTable
        members={data.members}
        factions={factions}
        states={states}
      />
    </>
  );
}