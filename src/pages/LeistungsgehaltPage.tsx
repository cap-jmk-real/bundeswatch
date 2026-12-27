import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OverviewCharts } from '../components/LeistungCharts';
import { KaufkraftSection } from '../components/KaufkraftSection';
import { Disclosure } from '../components/Disclosure';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { Stat } from '../components/Stat';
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

const PAGE = 25;

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name',
  faction: 'Fraktion',
  lawFactor: 'Ergebnis Gesetze',
  contributionShare: 'Eigener Beitrag',
  immediateMonthly: 'Sofort',
  deferredMatured: 'Langzeitprämie',
  totalMonthly: 'Gesamt',
  cmpUsa: 'Mit USA-Wohlstand',
  cmpCn: 'Mit China-Wohlstand',
  pensionRevaluedMonthly: 'Leistungsrente',
};

export function LeistungsgehaltPage() {
  const { siteData, loading } = usePeriod();
  const [search, setSearch] = useState('');
  const [faction, setFaction] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('totalMonthly');
  const [sortAsc, setSortAsc] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  usePageMeta(
    'Leistungsgehalt | Bundeswatch',
    `${SATIRE_TEXT} Wie hoch wäre das Gehalt von Bundestagsabgeordneten, wenn die Jahresbasis vom Mindestlohn oder der vollen Entschädigung nach Jahresscore kommt und dazu Gesetze, Steuern, Beitrag und Leistungsindex I der Bürger zählen?`,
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

  useEffect(() => {
    setLimit(PAGE);
  }, [search, faction, sortKey, sortAsc, members]);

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
  function th(key: SortKey, className?: string) {
    const active = sortKey === key;
    return (
      <th scope="col" className={className} aria-sort={active ? (sortAsc ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => toggle(key)}>
          {SORT_LABELS[key]}
          <span aria-hidden="true">{active ? (sortAsc ? '↑' : '↓') : ''}</span>
        </button>
      </th>
    );
  }

  const ml = meta.minimumWage;
  const shown = rows.slice(0, limit);

  return (
    <>
      <section className="section">
        <SatireBanner />
        <div className="toolbar">
          <PeriodSwitcher />
        </div>
        <div className="section-head">
          <h2>Leistungsgehalt: Was wäre, wenn das Gehalt davon abhängt, wie es dem Land geht?</h2>
          <p>
            Die Jahresbasis ist die volle Entschädigung, wenn der Jahresscore über 0 liegt, sonst der Vollzeit-Mindestlohn.
            Dazu kommen Gesetze, Steuerbilanz, eigener Beitrag und Leistungsindex I der Bürger.{' '}
            <Link to="/leistungsgehalt/methodik#die-formel">Formel</Link>
            {' · '}
            <Link to="/leistungsgehalt/methodik">Methodik</Link>
          </p>
        </div>
        <div className="stats">
          <Stat
            size="hero"
            label="Ø Leistungsgehalt gesamt"
            value={formatEur(meta.avgTotalMonthly)}
            unit="/ Monat"
            sub={`Mittel der ${members.length} Mitglieder dieser Liste`}
          />
          <Stat
            size="quarter"
            label="Untergrenze: Mindestlohn"
            value={formatEur(ml.monthlyEur)}
            unit="/ Monat"
            sub={`${ml.hourlyEur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € je Stunde, Vollzeit`}
          />
          <Stat
            size="quarter"
            label="Echte Entschädigung"
            value={formatEur(meta.officialPay.monthlyEur)}
            unit="/ Monat"
            sub={`§ 11 AbgG, seit ${formatDateDE(meta.officialPay.validFrom)}`}
          />
        </div>
        <Disclosure label="Grundlagen, Zeitraum und Quellen">
          <p>
            Die Jahresbasis ist die volle Abgeordnetenentschädigung, wenn der Jahresscore über 0 liegt, sonst der
            Vollzeit-Mindestlohn ({ml.hoursPerMonth.toLocaleString('de-DE', { maximumFractionDigits: 2 })}{' '}
            Stunden je Monat, seit {formatDateDE(ml.validFrom)}
            {ml.next && (
              <>
                , ab {formatDateDE(ml.next.validFrom)}: {ml.next.eur.toLocaleString('de-DE', { minimumFractionDigits: 2 })}{' '}
                € je Stunde, {formatEur(ml.next.monthlyEur)} je Monat
              </>
            )}
            ). Fehlt ein gültiger Score, folgt die Basis dem letzten Jahr mit gültigem Score. Darauf kommen Gesetze und
            Steuerbilanz im eigenen Amtszeitraum, eigener Beitrag aus mitinitiierten Vorschlägen
            (Regierung und Opposition gleich) und der Leistungsindex I der Bürger seit dem ersten Einzug. Die Hälfte von L,
            T und C wird sofort angerechnet, die andere Hälfte reift als Langzeitprämie D. Die Leistungsrente folgt ebenfalls I.
          </p>
          <p>
            Der Leistungsindex I startet {meta.leistungsindex?.baseYear ?? 2013} bei 100 und folgt dem Jahresscore aus sechs
            Indikatoren, Datenstand {formatDateDE(siteData.meta.fetchDate)}.
          </p>
          <p>
            Die Liste zeigt die Mitglieder der gewählten Wahlperiode. Gerechnet wird mit allen erfassten Gesetzen und
            Initiativen der 20. und 21. Wahlperiode.
          </p>
        </Disclosure>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            Fraktionen im Vergleich <SatireTag short />
          </h2>
          <p>Mittelwerte je Fraktion, Beträge pro Monat.</p>
        </div>
        <div className="table-wrap">
          <table className="data-table stack">
            <thead>
              <tr>
                <th scope="col">Fraktion</th>
                <th scope="col" className="num">Ø gesamt</th>
                <th scope="col" className="num">Ø Gesetze (Faktor)</th>
                <th scope="col" className="num">Ø Beitrag (Anteil)</th>
                <th scope="col" className="num">Ø mit USA</th>
                <th scope="col" className="num">Ø mit China</th>
              </tr>
            </thead>
            <tbody>
              {meta.factionStats.map((f) => (
                <tr key={f.faction}>
                  <td className="cell-name">
                    <span className="row-name">{f.faction}</span>
                    <span className="sub">{f.count} Mitglieder</span>
                  </td>
                  <td className="num key" data-label="Ø gesamt">
                    {formatEur(f.avgTotalMonthly)}
                  </td>
                  <td className="num" data-label="Ø Gesetze (Faktor)">
                    {f.avgLawFactor.toFixed(2)}
                  </td>
                  <td className="num" data-label="Ø Beitrag (Anteil)">
                    {f.avgContributionShare.toFixed(2)}
                  </td>
                  <td className="num" data-label="Ø mit USA">
                    {formatEur(f.avgComparisonUsa)}
                  </td>
                  <td className="num" data-label="Ø mit China">
                    {formatEur(f.avgComparisonCn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Disclosure label="Was zählt?">
          <p>
            Gezählt wird der Zeitraum, in dem ein Mitglied im Bundestag saß, nicht sein Stimmverhalten. Beschlossene
            Gesetze und Steuerbilanz in diesem Zeitraum zählen für alle, die damals im
            Bundestag saßen, anteilig nach Monaten im Amt. Dazu kommt ein eigener Beitrag aus Gesetzentwürfen,
            Änderungsanträgen und Anträgen, die das Mitglied mitunterzeichnet hat. Der gilt für Regierungs- und
            Oppositionsfraktionen gleich, mit Zusatzgewicht, wenn ein Oppositionsvorschlag angenommen wurde.
          </p>
        </Disclosure>
      </section>

      <KaufkraftSection data={meta.kaufkraft} />

      <OverviewCharts meta={meta} members={members} />

      <section className="section" aria-labelledby="lg-members">
        <div className="section-head">
          <h2 id="lg-members">
            Abgeordnete <SatireTag short />
          </h2>
          <p>Alle Beträge pro Monat, brutto, hypothetisch.</p>
        </div>
        <div className="filters">
          <label className="grow">
            Suche
            <input
              type="search"
              placeholder="Name oder Partei"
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
          <label className="sort-mobile">
            Sortieren nach
            <select
              value={`${sortKey}:${sortAsc ? 'asc' : 'desc'}`}
              onChange={(e) => {
                const [k, d] = e.target.value.split(':');
                setSortKey(k as SortKey);
                setSortAsc(d === 'asc');
              }}
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).flatMap((k) => [
                <option key={`${k}-asc`} value={`${k}:asc`}>
                  {SORT_LABELS[k]} aufsteigend
                </option>,
                <option key={`${k}-desc`} value={`${k}:desc`}>
                  {SORT_LABELS[k]} absteigend
                </option>,
              ])}
            </select>
          </label>
        </div>
        <p className="result-count" aria-live="polite">
          {shown.length} von {rows.length} Einträgen
        </p>
        <div className="table-wrap">
          <table className="data-table stack">
            <thead>
              <tr>
                {th('name')}
                {th('totalMonthly', 'num')}
                {th('immediateMonthly', 'num')}
                {th('deferredMatured', 'num')}
                {th('cmpUsa', 'num')}
                {th('cmpCn', 'num')}
                {th('pensionRevaluedMonthly', 'num')}
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => {
                const l = m.leistung!;
                return (
                  <tr key={m.mandateId}>
                    <td className="cell-name">
                      <Link className="row-name" to={`/mdb/${m.slug}#leistungsgehalt`}>
                        {m.name}
                      </Link>
                      <span className="sub">{m.faction}</span>
                    </td>
                    <td className="num key" data-label="Gesamt">
                      {formatEur(l.totalMonthly)}
                    </td>
                    <td className="num" data-label="Sofort">
                      {formatEur(l.immediateMonthly)}
                    </td>
                    <td className={`num${l.deferredMatured < 0 ? ' neg' : ''}`} data-label="Langzeitprämie">
                      {formatEur(l.deferredMatured)}
                    </td>
                    <td className="num" data-label="Mit USA-Wohlstand">
                      {formatEur(l.comparison.USA?.totalMonthly ?? 0)}
                    </td>
                    <td className="num" data-label="Mit China-Wohlstand">
                      {formatEur(l.comparison.CN?.totalMonthly ?? 0)}
                    </td>
                    <td className="num" data-label="Leistungsrente">
                      {formatEur(l.pensionRevaluedMonthly)}
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={7}>Keine Treffer. Suche oder Filter anpassen.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > shown.length && (
          <div className="load-more">
            <button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>
              {Math.min(PAGE, rows.length - shown.length)} weitere anzeigen
            </button>
          </div>
        )}
      </section>

      <p className="muted">
        {SATIRE_TEXT} Daten: abgeordnetenwatch.de (CC0), Bundestag DIP, OECD, ILOSTAT, Weltbank, Nationales Statistikamt Chinas, Mindestlohn nach MiLoV5. Stand der
        Daten: {formatDateDE(siteData.meta.fetchDate)}.
      </p>
    </>
  );
}
