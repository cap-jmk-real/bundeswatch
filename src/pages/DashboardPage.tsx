import { useMemo } from 'react';
import { Disclaimer } from '../components/Disclaimer';
import { Disclosure } from '../components/Disclosure';
import { DistributionSection } from '../components/DistributionSection';
import { MemberTable } from '../components/MemberTable';
import { PartyChart } from '../components/PartyChart';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { Stat } from '../components/Stat';
import { usePeriod } from '../data/PeriodContext';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';

function KpiGrid() {
  const { siteData } = usePeriod();
  if (!siteData) return null;
  const { overview, compensation, meta } = siteData;

  return (
    <div className="stats">
      <Stat
        size="hero"
        label="Ø Teilnahme (Proxy)"
        value={formatPercent(overview.avgAttendance)}
        sub={`${meta.pollCount} namentliche Abstimmungen, ${meta.memberCount} Abgeordnete`}
      />
      <Stat
        size="quarter"
        label="Entschädigung heute"
        value={formatEur(compensation.abgeordnetenentschaedigungMonthlyEur)}
        unit="/ Monat"
        sub="§ 11 AbgG"
      />
      <Stat
        size="quarter"
        label="Hypothetische „Ersparnis“"
        value={formatEur(overview.totalHypotheticalMonthlySavings)}
        unit="/ Monat"
        sub="Summe über alle Mitglieder"
      />
    </div>
  );
}

export function DashboardPage() {
  const { siteData, loading } = usePeriod();

  const factions = useMemo(
    () => [...new Set((siteData?.members ?? []).map((m) => m.faction))].sort((a, b) => a.localeCompare(b, 'de')),
    [siteData],
  );
  const states = useMemo(
    () => [...new Set((siteData?.members ?? []).map((m) => m.state))].sort((a, b) => a.localeCompare(b, 'de')),
    [siteData],
  );

  if (loading) return <p>Lade Daten…</p>;
  if (!siteData || siteData.members.length === 0) {
    return (
      <p>
        Keine Daten für diese Wahlperiode. Bitte <code>npm run fetch:data</code> und <code>npm run build:data</code>{' '}
        ausführen.
      </p>
    );
  }

  const { compensation, meta } = siteData;

  return (
    <>
      <section className="section">
        <div className="toolbar">
          <PeriodSwitcher />
        </div>
        <Disclaimer fetchDate={meta.fetchDate} />
        <KpiGrid />
        <Disclosure label={`Kostenpauschale ${formatEur(compensation.kostenpauschaleMonthlyEur)} (nicht in der Hypothese)`}>
          <p>
            Zusätzlich zur Abgeordnetenentschädigung erhalten MdB eine monatliche Kostenpauschale für die
            Amtsausstattung (Stand {formatDateDE(compensation.validFrom)}). {compensation.kostenpauschaleNote}
          </p>
          {compensation.pension.pensionPayNote && <p>{compensation.pension.pensionPayNote}</p>}
        </Disclosure>
      </section>
      <PartyChart partyStats={siteData.partyStats} />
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
