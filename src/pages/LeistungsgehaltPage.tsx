import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OverviewCharts } from '../components/LeistungCharts';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { SatireBanner, SatireTag, usePageMeta, SATIRE_TEXT } from '../components/Satire';
import { usePeriod } from '../data/PeriodContext';
import { formatDateDE, formatEur } from '../lib/format';
import type { Member } from '../types';

type SortKey =
  | 'name'
  | 'faction'
  | 'lawFactor'
  | 'contributionShare'
  | 'cmpUsa'
  | 'cmpCn'
  | 'immediateMonthly'
  | 'deferredMatured'
  | 'totalMonthly'
  | 'pensionRevaluedMonthly';

function sortValue(m: Member, key: SortKey): number | string {
  if (key === 'name') return m.name;
  if (key === 'faction') return m.faction;
  if (!m.leistung) return 0;
  if (key === 'cmpUsa') return m.leistung.comparison.USA?.totalMonthly ?? 0;
  if (key === 'cmpCn') return m.leistung.comparison.CN?.totalMonthly ?? 0;
  return m.leistung[key];
}

export function LeistungsgehaltPage() {
  const { siteData, loading } = usePeriod();
  const [search, setSearch] = useState('');
  const [faction, setFaction] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('totalMonthly');
  const [sortAsc, setSortAsc] = useState(false);

  usePageMeta(
    'Leistungsgehalt (Satire) | Bundeswatch',
    `${SATIRE_TEXT} Wie hoch wäre das Gehalt von Bundestagsabgeordneten, wenn es beim Mindestlohn beginnt und nach beschlossenen Gesetzen, Steuern und dem realen Einkommen der Bürger wächst?`,
  );

  const members = useMemo(
    () => (siteData?.members ?? []).filter((m) => m.leistung),
    [siteData],
  );
  const factions = useMemo(
    () => [...new Set(members.map((m) => m.faction))].sort((a, b) => a.localeCompare(b, 'de')),
    [members],
  );
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = members.filter(
      (m) =>
        (!faction || m.faction === faction) &&
        (!q || m.name.toLowerCase().includes(q) || m.party.toLowerCase().includes(q)),
    );
    return [...filtered].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc
        ? String(av).localeCompare(String(bv), 'de')
        : String(bv).localeCompare(String(av), 'de');
    });
  }, [members, search, faction, sortKey, sortAsc]);

  if (loading) return <p>Lade Daten…</p>;
  const meta = siteData?.leistung;
  if (!siteData || !meta) {
    return (
      <>
        <SatireBanner />
        <p>Keine Leistungsgehalt-Daten vorhanden. Bitte die Datenpipeline ausführen.</p>
      </>
    );
  }

  function toggle(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'name' || key === 'faction');
    }
  }
  function th(key: SortKey, label: string) {
    const arrow = sortKey === key ? (sortAsc ? ' ↑' : ' ↓') : '';
    return (
      <th scope="col" onClick={() => toggle(key)}>
        {label}
        {arrow}
      </th>
    );
  }

  const ml = meta.minimumWage;

  return (
    <>
      <SatireBanner />
      <div className="panel" style={{ marginBottom: '1rem' }}>
        <PeriodSwitcher />
        <p className="muted" style={{ margin: '0.75rem 0 0' }}>
          Die Liste zeigt die Mitglieder der gewählten Wahlperiode. Gerechnet wird mit allen
          erfassten Gesetzen und Initiativen der 20. und 21. Wahlperiode.
        </p>
      </div>

      <section className="panel">
        <h2>Leistungsgehalt: Was wäre, wenn das Gehalt beim Mindestlohn beginnt?</h2>
        <p>
          Jede und jeder Abgeordnete startet bei einem Vollzeit-Mindestlohn. Darauf kommen ein
          Ergebnis-Teil aus den beschlossenen Gesetzen und der Steuerbilanz im eigenen Amtszeitraum,
          ein eigener Beitrag aus mitinitiierten Vorschlägen (Regierung und Opposition gleich) und ein
          Anteil am realen Einkommenszuwachs der Bürger seit dem ersten Einzug in den Bundestag. Ein
          Teil davon wird erst über Jahre fällig, damit spätere Wirkungen auch zählen. Die Rente wächst
          Jahr für Jahr mit und wird mit dem realen Einkommen der Bürger fortgeschrieben. Neben jeder
          Zahl steht, was bei gleicher Leistung mit dem Wohlstand der USA oder Chinas herausgekommen wäre.
        </p>
        <p>
          <Link to="/leistungsgehalt/methodik">Formel und Quellen im Detail</Link>
        </p>
        <div className="kpi-grid">
          <article className="kpi-card">
            <p className="kpi-label">Basis: Mindestlohn je Monat (Vollzeit)</p>
            <p className="kpi-value">{formatEur(ml.monthlyEur)}</p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              {ml.hourlyEur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € je Stunde ×{' '}
              {ml.hoursPerMonth.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Stunden, seit{' '}
              {formatDateDE(ml.validFrom)}
              {ml.next && (
                <>
                  . Ab {formatDateDE(ml.next.validFrom)}:{' '}
                  {ml.next.eur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € je Stunde,{' '}
                  {formatEur(ml.next.monthlyEur)} je Monat
                </>
              )}
            </p>
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Echte Abgeordnetenentschädigung (§ 11 AbgG)</p>
            <p className="kpi-value">{formatEur(meta.officialPay.monthlyEur)}</p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              Betrag seit {formatDateDE(meta.officialPay.validFrom)}. Die Erhöhung zum 01.07.2026 wurde
              ausgesetzt, Quellen in der Methodik
            </p>
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Durchschnitt Leistungsgehalt gesamt (Mitglieder dieser Liste)</p>
            <p className="kpi-value">{formatEur(meta.avgTotalMonthly)}</p>
            <SatireTag />
          </article>
          <article className="kpi-card">
            <p className="kpi-label">Reales Bürgereinkommen seit Mandatsbeginn</p>
            <p className="kpi-value">
              {meta.income.firstYear} bis {meta.income.lastYear}
            </p>
            <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
              Reales verfügbares Einkommen der Haushalte je Einwohner (Index 2008 gleich 100), Eurostat
              tepsr_wc310, abgerufen am {formatDateDE(meta.income.fetchDate)}
            </p>
          </article>
        </div>
      </section>

      <section className="panel">
        <h2>Warum die Zahlen so aussehen: Fraktionsvergleich</h2>
        <p className="muted">
          Gezählt wird der Zeitraum, in dem ein Mitglied im Bundestag saß, nicht sein Stimmverhalten.
          Beschlossene Gesetze, Steuerbilanz und das reale Einkommen der Bürger in diesem Zeitraum
          zählen für alle, die damals im Bundestag saßen, anteilig nach Monaten im Amt. Dazu kommt ein
          eigener Beitrag aus Gesetzentwürfen, Änderungsanträgen und Anträgen, die das Mitglied
          mitunterzeichnet hat. Der gilt für Regierungs- und Oppositionsfraktionen gleich, mit
          Zusatzgewicht, wenn ein Oppositionsvorschlag angenommen wurde.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Fraktion</th>
                <th scope="col">Mitglieder</th>
                <th scope="col">Ø Ergebnis-Faktor Gesetze</th>
                <th scope="col">Ø eigener Beitrag (Anteil)</th>
                <th scope="col">Ø Leistungsgehalt gesamt</th>
                <th scope="col">Ø mit USA-Wohlstand</th>
                <th scope="col">Ø mit China-Wohlstand</th>
              </tr>
            </thead>
            <tbody>
              {meta.factionStats.map((f) => (
                <tr key={f.faction}>
                  <td>{f.faction}</td>
                  <td className="num">{f.count}</td>
                  <td className="num">{f.avgLawFactor.toFixed(2)}</td>
                  <td className="num">{f.avgContributionShare.toFixed(2)}</td>
                  <td className="num">
                    {formatEur(f.avgTotalMonthly)} <SatireTag short />
                  </td>
                  <td className="num">{formatEur(f.avgComparisonUsa)}</td>
                  <td className="num">{formatEur(f.avgComparisonCn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <OverviewCharts meta={meta} members={members} />

      <section className="panel">
        <h2>Alle Abgeordneten (Satire)</h2>
        <div className="filters">
          <label>
            Suche
            <input
              type="search"
              placeholder="Name, Partei…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label>
            Fraktion
            <select value={faction} onChange={(e) => setFaction(e.target.value)}>
              <option value="">Alle</option>
              {factions.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted">
          {rows.length} von {members.length} Einträgen. Alle Beträge pro Monat, brutto, hypothetisch.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {th('name', 'Name')}
                {th('faction', 'Fraktion')}
                {th('lawFactor', 'Ergebnis Gesetze')}
                {th('contributionShare', 'Eigener Beitrag')}
                {th('immediateMonthly', 'Leistungsgehalt sofort')}
                {th('deferredMatured', 'Langzeitprämie (gereift)')}
                {th('totalMonthly', 'Gesamt')}
                <th scope="col">Echte Entschädigung</th>
                {th('cmpUsa', 'Mit USA-Wohlstand')}
                {th('cmpCn', 'Mit China-Wohlstand')}
                {th('pensionRevaluedMonthly', 'Leistungsrente')}
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const l = m.leistung!;
                return (
                  <tr key={m.mandateId}>
                    <td>
                      <Link to={`/mdb/${m.slug}#leistungsgehalt`}>{m.name}</Link>
                      <br />
                      <SatireTag short />
                    </td>
                    <td>{m.faction}</td>
                    <td className="num">
                      {l.lawFactor.toFixed(2)}
                      <br />
                      <span className="muted">{l.lawPoints.toFixed(1)} Gesetze zeitanteilig</span>
                    </td>
                    <td className="num">
                      {l.contributionShare.toFixed(2)}
                      <br />
                      <span className="muted">{l.contributionN} Initiativen</span>
                    </td>
                    <td className="num">{formatEur(l.immediateMonthly)}</td>
                    <td className={`num${l.deferredMatured < 0 ? ' neg' : ''}`}>
                      {formatEur(l.deferredMatured)}
                    </td>
                    <td className="num">
                      <strong>{formatEur(l.totalMonthly)}</strong>
                    </td>
                    <td className="num">{formatEur(m.actualMonthlyPay)}</td>
                    <td className="num">{formatEur(l.comparison.USA?.totalMonthly ?? 0)}</td>
                    <td className="num">{formatEur(l.comparison.CN?.totalMonthly ?? 0)}</td>
                    <td className="num">{formatEur(l.pensionRevaluedMonthly)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="muted">
        {SATIRE_TEXT} Daten: abgeordnetenwatch.de (CC0), Bundestag DIP, Eurostat, Mindestlohn nach
        MiLoV5. Stand der Daten: {siteData.meta.fetchDate}.
      </p>
    </>
  );
}
