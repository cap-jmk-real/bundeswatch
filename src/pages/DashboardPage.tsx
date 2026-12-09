import { useMemo } from 'react';
import { Disclaimer } from '../components/Disclaimer';
import { DistributionSection } from '../components/DistributionSection';
import { MemberTable } from '../components/MemberTable';
import { PartyChart } from '../components/PartyChart';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { usePeriod } from '../data/PeriodContext';
import { formatEur, formatPercent } from '../lib/format';

function KpiGrid() {
  const { siteData } = usePeriod();
  if (!siteData) return null;
  const { overview, compensation, meta } = siteData;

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
  const { siteData, loading, activePeriodLabel, catalog } = usePeriod();

  const factions = useMemo(
    () =>
      [...new Set((siteData?.members ?? []).map((m) => m.faction))].sort(
        (a, b) => a.localeCompare(b, 'de'),
      ),
    [siteData],
  );
  const states = useMemo(
    () =>
      [...new Set((siteData?.members ?? []).map((m) => m.state))].sort(
        (a, b) => a.localeCompare(b, 'de'),
      ),
    [siteData],
  );

  if (loading) return <p>Lade Daten…</p>;
  if (!siteData || siteData.members.length === 0) {
    return (
      <p>
        Keine Daten für diese Wahlperiode — bitte{' '}
        <code>npm run fetch:data</code> und <code>npm run build:data</code>.
      </p>
    );
  }

  const { compensation, meta } = siteData;
  const coverage = catalog?.coverage.find(
    (c) => c.periodId === meta.parliamentPeriodId,
  );

  return (
    <>
      <div className="panel" style={{ marginBottom: '1rem' }}>
        <PeriodSwitcher />
        <p style={{ margin: '0.75rem 0 0', fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
          Aktive Auswertung: <strong>{activePeriodLabel}</strong>
          {coverage && (
            <>
              {' '}
              · {coverage.polls} namentliche Abstimmungen in der API (
              {coverage.votes.toLocaleString('de-DE')} Vote-Einträge)
            </>
          )}
        </p>
      </div>
      <Disclaimer fetchDate={meta.fetchDate} />
      <KpiGrid />
      <PartyChart partyStats={siteData.partyStats} />
      <section className="panel">
        <h2>Kostenpauschale (nicht in der Hypothese enthalten)</h2>
        <p>
          Zusätzlich zur Abgeordnetenentschädigung erhalten MdB eine monatliche
          Kostenpauschale für die Amtsausstattung von{' '}
          <strong>{formatEur(compensation.kostenpauschaleMonthlyEur)}</strong>{' '}
          (Stand {compensation.validFrom}). {compensation.kostenpauschaleNote}
        </p>
        {compensation.pension.pensionPayNote && (
          <p style={{ marginTop: '0.75rem', fontSize: '0.92rem' }}>
            {compensation.pension.pensionPayNote}
          </p>
        )}
      </section>
      {siteData.leistung && (
        <DistributionSection
          members={siteData.members}
          periodId={meta.parliamentPeriodId}
          periodLabel={meta.wahlperiodeLabel}
          official={compensation.abgeordnetenentschaedigungMonthlyEur}
        />
      )}
      <MemberTable
        members={siteData.members}
        factions={factions}
        states={states}
        wahlperiodeLabel={meta.wahlperiodeLabel}
      />
    </>
  );
}