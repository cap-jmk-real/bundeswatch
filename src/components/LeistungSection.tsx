import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadLeistungDetail } from '../data/loadSiteData';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';
import type { LeistungDetail, LeistungMeta, Member } from '../types';
import { MemberCharts } from './LeistungCharts';
import { SatireBanner, SatireTag } from './Satire';

type Props = {
  member: Member;
  meta: LeistungMeta;
  periodId: number;
};

function signedEur(v: number) {
  return `${v >= 0 ? '+' : '−'}${formatEur(Math.abs(v))}`;
}

export function LeistungSection({ member, meta, periodId }: Props) {
  const l = member.leistung;
  const [detail, setDetail] = useState<LeistungDetail | null>(null);

  useEffect(() => {
    loadLeistungDetail(periodId).then((all) => setDetail(all[member.slug] ?? null));
  }, [periodId, member.slug]);

  useEffect(() => {
    if (window.location.hash === '#leistungsgehalt') {
      document.getElementById('leistungsgehalt')?.scrollIntoView();
    }
  }, [member.slug]);

  if (!l) return null;
  const diff = l.totalMonthly - member.actualMonthlyPay;

  return (
    <section className="panel" id="leistungsgehalt">
      <SatireBanner />
      <h2>
        Leistungsgehalt <SatireTag />
      </h2>
      <p className="muted">
        Gedankenspiel: Mindestlohn als Basis, dazu beschlossene Gesetze und Steuerbilanz im eigenen Amtszeitraum,
        der eigene Beitrag (Initiativen) und das reale Einkommen der Bürger seit dem ersten Einzug in den
        Bundestag ({l.entryYear}).{' '}
        <Link to="/leistungsgehalt/methodik">Formel und Quellen</Link>
      </p>

      <div className="kpi-grid">
        <article className="kpi-card">
          <p className="kpi-label">Leistungsgehalt gesamt pro Monat</p>
          <p className="kpi-value">{formatEur(l.totalMonthly)}</p>
          <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
            sofort {formatEur(l.immediateMonthly)} plus gereifte Langzeitprämie{' '}
            {formatEur(l.deferredMatured)}
          </p>
          <p className="kpi-label">
            Echte Entschädigung: {formatEur(member.actualMonthlyPay)} (Unterschied {signedEur(diff)})
          </p>
          <p className="kpi-label">
            Gleiche Leistung mit USA-Wohlstand: <strong>{l.comparison.USA ? formatEur(l.comparison.USA.totalMonthly) : 'k. A.'}</strong>
            , mit China-Wohlstand: <strong>{l.comparison.CN ? formatEur(l.comparison.CN.totalMonthly) : 'k. A.'}</strong>
            {' '}(Deutschland, Weltbank-Reihe: {l.comparison.DE ? formatEur(l.comparison.DE.totalMonthly) : 'k. A.'})
          </p>
          <SatireTag />
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Langzeitprämie noch gesperrt</p>
          <p className="kpi-value">{formatEur(l.deferredLocked)}</p>
          <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
            reift je Ereignis über {meta.longTerm.maturityYears} Jahre und wird mit dem realen Einkommen
            der Bürger fortgeschrieben
          </p>
          <SatireTag />
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Hypothetische Leistungsrente pro Monat</p>
          <p className="kpi-value">{formatEur(l.pensionRevaluedMonthly)}</p>
          <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
            {l.pensionYears.toFixed(1)} Amtsjahre, Satz {formatPercent(l.pensionRate)}. Ohne
            Fortschreibung: {formatEur(l.pensionFlatMonthly)}
          </p>
          <p className="kpi-label">
            Mit USA-Wohlstand: <strong>{l.comparison.USA ? formatEur(l.comparison.USA.pensionRevaluedMonthly) : 'k. A.'}</strong>
            , mit China-Wohlstand: <strong>{l.comparison.CN ? formatEur(l.comparison.CN.pensionRevaluedMonthly) : 'k. A.'}</strong>
          </p>
          <SatireTag />
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Zum Vergleich: Altersentschädigung</p>
          <p className="kpi-value">{formatEur(member.actualPensionMonthly)}</p>
          <p className="kpi-label" style={{ marginTop: '0.35rem' }}>
            Ist, geschätzt nach § 20 AbgG (2,5 % je Jahr, höchstens 65 %, von{' '}
            {formatEur(meta.officialPay.monthlyEur)}). Anwesenheits-Variante:{' '}
            {formatEur(member.hypotheticalPensionMonthly)}
          </p>
          <SatireTag />
        </article>
      </div>

      <MemberCharts member={member} meta={meta} detail={detail} />

      <h3>Zusammensetzung pro Monat <SatireTag short /></h3>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Baustein</th>
              <th scope="col">Rechnung</th>
              <th scope="col">Betrag</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Basis Mindestlohn</td>
              <td>
                {meta.minimumWage.hourlyEur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € ×{' '}
                {meta.minimumWage.hoursPerMonth.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Stunden
              </td>
              <td className="num">{formatEur(l.baseMonthly)}</td>
            </tr>
            <tr>
              <td>Ergebnis: beschlossene Gesetze im Zeitraum</td>
              <td>
                {l.lawPoints.toFixed(1)} Gesetze zeitanteilig im eigenen Amtszeitraum, Faktor{' '}
                {l.lawFactor.toFixed(2)} × {formatPercent(meta.weights.outcomeLaws)} der Basis, davon sofort{' '}
                {formatPercent(1 - meta.longTerm.deferredShare)}
              </td>
              <td className="num">
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusLaws)}
              </td>
            </tr>
            <tr>
              <td>Ergebnis: Steuerbilanz im Zeitraum</td>
              <td>
                Bilanz {l.taxScore.toFixed(2)} der Steuergesetze im eigenen Amtszeitraum ×{' '}
                {formatPercent(meta.weights.outcomeTaxes)} der Basis, davon sofort{' '}
                {formatPercent(1 - meta.longTerm.deferredShare)}
              </td>
              <td className={`num${l.bonusTaxes < 0 ? ' neg' : ''}`}>
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusTaxes)}
              </td>
            </tr>
            <tr>
              <td>Eigener Beitrag</td>
              <td>
                {l.contributionN} mitunterzeichnete Initiativen ({l.contributionCounts['Gesetzentwurf'] ?? 0}{' '}
                Gesetzentwürfe, {l.contributionCounts['Änderungsantrag'] ?? 0} Änderungsanträge,{' '}
                {l.contributionCounts['Antrag'] ?? 0} Anträge), davon {l.contributionAdopted} angenommen,{' '}
                {l.contributionOppositionAdopted} davon aus der Opposition. Anteil am Median{' '}
                {l.contributionShare.toFixed(2)} × {formatPercent(meta.weights.contribution)} der Basis, davon
                sofort {formatPercent(1 - meta.longTerm.deferredShare)}
              </td>
              <td className="num">
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusContribution)}
              </td>
            </tr>
            <tr>
              <td>Wohlstand der Bürger</td>
              <td>
                Reales Einkommen {l.wealthFromYear} bis {l.wealthToYear}: {formatPercent(l.wealthGrowth)}
                {l.wealthClamped && ' (Reihe beginnt 2005, früherer Eintritt wird auf 2005 gesetzt)'}
              </td>
              <td className={`num${l.wealthBonus < 0 ? ' neg' : ''}`}>{signedEur(l.wealthBonus)}</td>
            </tr>
            <tr>
              <td>
                <strong>Leistungsgehalt sofort</strong>
              </td>
              <td />
              <td className="num">
                <strong>{formatEur(l.immediateMonthly)}</strong>
              </td>
            </tr>
            <tr>
              <td>Langzeitprämie, gereift</td>
              <td>
                {formatPercent(meta.longTerm.deferredShare)} von Gesetzes-, Steuer- und Beitragsteil, je Ereignis über{' '}
                {meta.longTerm.maturityYears} Jahre gereift und mit dem realen Einkommen fortgeschrieben
              </td>
              <td className={`num${l.deferredMatured < 0 ? ' neg' : ''}`}>{signedEur(l.deferredMatured)}</td>
            </tr>
            <tr>
              <td>
                <strong>Gesamt</strong>
              </td>
              <td />
              <td className="num">
                <strong>{formatEur(l.totalMonthly)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Rentenerwerb Jahr für Jahr <SatireTag short /></h3>
      <p className="muted">
        Jedes Amtsjahr erwirbt {formatPercent(meta.pension.ratePerYear)} des Leistungsgehalt-Kerns
        dieses Jahres (Mindestlohn mit Gesetzes-, Steuer- und Beitragsaufschlag des Jahres, Gesetzesfaktor
        mit derselben Bezugsgröße wie beim Gehalt). Der Anspruch wird danach jedes Jahr mit dem realen Einkommen der Bürger fortgeschrieben, während und nach
        der Amtszeit, nach oben und nach unten. Jahre ohne erfasste Daten (vor 2021) rechnen nur mit der Basis.
      </p>
      <div className="table-wrap">
        <table className="data-table compact">
          <thead>
            <tr>
              <th scope="col">Jahr</th>
              <th scope="col">Im Amt</th>
              <th scope="col">Gesetze im Jahr (Faktor)</th>
              <th scope="col">Steuerbilanz</th>
              <th scope="col">Punkte</th>
              <th scope="col">Kern</th>
              <th scope="col">Erwerb</th>
              <th scope="col">Faktor bis {meta.income.lastYear}</th>
              <th scope="col">Anspruch heute</th>
            </tr>
          </thead>
          <tbody>
            {(detail?.rows ?? []).map((r) => (
              <tr key={r[0]}>
                <td>{r[0]}</td>
                <td className="num">{formatPercent(r[1])}</td>
                <td className="num">
                  {r[2] > 0 ? `${r[3].toFixed(2)} (${r[2]})` : 'keine Daten'}
                </td>
                <td className="num">{r[4] > 0 ? `${r[5].toFixed(2)} (${r[4]})` : 'keine Daten'}</td>
                <td className="num">{r[10].toLocaleString('de-DE', { maximumFractionDigits: 1 })}</td>
                <td className="num">{formatEur(r[6])}</td>
                <td className="num">{formatEur(r[7])}</td>
                <td className="num">× {r[8].toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</td>
                <td className="num">{formatEur(r[9])}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={6}>
                <strong>Summe Leistungsrente</strong> <SatireTag short />
              </td>
              <td className="num">
                <strong>{formatEur(l.pensionFlatMonthly)}</strong>
              </td>
              <td />
              <td className="num">
                <strong>{formatEur(l.pensionRevaluedMonthly)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Vergleich: Was wäre mit dem Wohlstand in den USA oder in China gewesen? <SatireTag short /></h3>
      <p className="muted">
        Gleiche Basis, gleiche Gesetzes-, Steuer- und Beitragsanteile. Nur der Wohlstandsanteil und die
        Fortschreibung der Langzeitprämie und der Rente folgen der Entwicklung des realen Einkommens je
        Einwohner im jeweiligen Land, gemessen mit derselben Weltbank-Reihe (BIP je Einwohner, konstante
        Preise) für Deutschland, USA und China. Die Spalte Deutschland hier nutzt diese Weltbank-Reihe,
        die Hauptzahl oben die Eurostat-Reihe. Deshalb weichen beide Deutschland-Werte leicht ab.
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Land der Wohlstandsreihe</th>
              <th scope="col">Wohlstandszuwachs seit Eintritt</th>
              <th scope="col">Leistungsgehalt gesamt</th>
              <th scope="col">Leistungsrente</th>
            </tr>
          </thead>
          <tbody>
            {(['DE', 'USA', 'CN'] as const).map((k) => {
              const c = l.comparison[k];
              if (!c) return null;
              return (
                <tr key={k}>
                  <td>{k === 'DE' ? 'Deutschland' : k === 'USA' ? 'USA' : 'China'}</td>
                  <td className="num">
                    {formatPercent(c.wealthGrowth)} ({c.wealthFromYear} bis {c.wealthToYear})
                  </td>
                  <td className="num">
                    <strong>{formatEur(c.totalMonthly)}</strong> <SatireTag short />
                  </td>
                  <td className="num">{formatEur(c.pensionRevaluedMonthly)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Eigene Initiativen (DIP) <SatireTag short /></h3>
      <p className="muted">
        Gesetzentwürfe, Änderungsanträge und Anträge, die dieses Mitglied laut DIP mitunterzeichnet hat.
        Quelle: DIP-Aktivitäten des Bundestags.
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Datum</th>
              <th scope="col">Drucksache</th>
              <th scope="col">Art</th>
              <th scope="col">Angenommen</th>
              <th scope="col">Opposition</th>
            </tr>
          </thead>
          <tbody>
            {(detail?.contributions ?? [])
              .slice()
              .sort((a, b) => b[1].localeCompare(a[1]))
              .map((c) => (
                <tr key={`${c[0]}-${c[2]}`}>
                  <td>{formatDateDE(c[1])}</td>
                  <td>
                    <a
                      href={`https://dserver.bundestag.de/btd/${c[0].split('/')[0]}/${c[0].split('/')[1].padStart(3, '0').slice(0, 3)}/${c[0].split('/')[0]}${c[0].split('/')[1].padStart(5, '0')}.pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {c[0]}
                    </a>
                  </td>
                  <td>{c[2]}</td>
                  <td>{c[3] ? 'ja' : 'nein oder offen'}</td>
                  <td>{c[4] ? 'ja' : 'nein'}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
