import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadLeistungDetail } from '../data/loadSiteData';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';
import type { LeistungDetail, LeistungMeta, Member } from '../types';
import { MemberCharts } from './LeistungCharts';
import { Disclosure } from './Disclosure';
import { SatireTag } from './Satire';
import { Stat } from './Stat';
import { FormulaBlock } from './FormulaBlock';
import { explainCurrent, realWageYearRows, STATUS_LABEL } from '../lib/realWageRule';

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
    <section className="section" id="leistungsgehalt">
      <div className="section-head">
        <h2>
          Leistungsgehalt <SatireTag />
        </h2>
        <p>
          Gedankenspiel: In Jahren mit steigenden Reallöhnen der Bürger ist die Basis die volle Entschädigung, sonst der
          Mindestlohn. Dazu kommen Gesetze und Steuerbilanz im Amtszeitraum, eigener Beitrag und und Steuerbilanz im Amtszeitraum, eigener Beitrag und
          das reale Einkommen der Bürger seit {l.entryYear}.{' '}
          <Link to="/leistungsgehalt/methodik">Formel und Quellen</Link>
        </p>
      </div>

      <div className="stats">
        <Stat
          size="hero"
          label="Leistungsgehalt gesamt"
          value={formatEur(l.totalMonthly)}
          unit="/ Monat"
          sub={
            <>
              sofort {formatEur(l.immediateMonthly)} plus gereifte Langzeitprämie {formatEur(l.deferredMatured)}
              <br />
              Heute: <strong>{formatEur(member.actualMonthlyPay)}</strong> (Unterschied {signedEur(diff)})
            </>
          }
        />
        <Stat
          size="quarter"
          label="Leistungsrente"
          value={formatEur(l.pensionRevaluedMonthly)}
          unit="/ Monat"
          sub={`${l.pensionYears.toFixed(1)} Amtsjahre, Satz ${formatPercent(l.pensionRate)}, ohne Fortschreibung ${formatEur(l.pensionFlatMonthly)}`}
        />
        <Stat
          size="quarter"
          label="Langzeitprämie gesperrt"
          value={formatEur(l.deferredLocked)}
          sub={`Reift über ${meta.longTerm.maturityYears} Jahre`}
        />
      </div>

      <MemberCharts member={member} meta={meta} detail={detail} />

      {explainCurrent(member.name, l) && (
        <p className="rule-explain" data-testid="rule-explain">
          <strong>Warum dieser Betrag?</strong> {explainCurrent(member.name, l)}
        </p>
      )}

      <h3>Die Formel</h3>
      <FormulaBlock meta={meta} member={l} name={member.name} />

      <h3>Zusammensetzung pro Monat</h3>
      <div className="table-wrap">
        <table className="data-table table-prose">
          <thead>
            <tr>
              <th scope="col">Baustein</th>
              <th scope="col" className="num">Betrag</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                {l.realWageRule?.full ? 'Basis: volle Abgeordnetenentschädigung' : 'Basis Mindestlohn'}
                {l.realWageRule?.full && (
                  <details className="cell-more">
                    <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                    <p>
                      Reallohn-Regel: In Jahren mit steigenden Reallöhnen ist die Basis die echte Entschädigung des Jahres
                      im Jahresdurchschnitt{l.realWageRule.provisional ? ', vorläufig (Q1 bis Q3 2026, Destatis)' : ''}.
                    </p>
                  </details>
                )}
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    {meta.minimumWage.hourlyEur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} € ×{' '}
                {meta.minimumWage.hoursPerMonth.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Stunden
                  </p>
                </details>
              </td>
              <td className="num">{formatEur(l.baseMonthly)}</td>
            </tr>
            <tr>
              <td>
                Ergebnis: beschlossene Gesetze im Zeitraum
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    {l.lawPoints.toFixed(1)} Gesetze zeitanteilig im eigenen Amtszeitraum, Faktor{' '}
                {l.lawFactor.toFixed(2)} × {formatPercent(meta.weights.outcomeLaws)} der Basis, davon sofort{' '}
                {formatPercent(1 - meta.longTerm.deferredShare)}
                  </p>
                </details>
              </td>
              <td className="num">
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusLaws)}
              </td>
            </tr>
            <tr>
              <td>
                Ergebnis: Steuerbilanz im Zeitraum
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    Bilanz {l.taxScore.toFixed(2)} der Steuergesetze im eigenen Amtszeitraum ×{' '}
                {formatPercent(meta.weights.outcomeTaxes)} der Basis, davon sofort{' '}
                {formatPercent(1 - meta.longTerm.deferredShare)}
                  </p>
                </details>
              </td>
              <td className={`num${l.bonusTaxes < 0 ? ' neg' : ''}`}>
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusTaxes)}
              </td>
            </tr>
            <tr>
              <td>
                Eigener Beitrag
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    {l.contributionN} mitunterzeichnete Initiativen ({l.contributionCounts['Gesetzentwurf'] ?? 0}{' '}
                Gesetzentwürfe, {l.contributionCounts['Änderungsantrag'] ?? 0} Änderungsanträge,{' '}
                {l.contributionCounts['Antrag'] ?? 0} Anträge), davon {l.contributionAdopted} angenommen,{' '}
                {l.contributionOppositionAdopted} davon aus der Opposition. Anteil am Median{' '}
                {l.contributionShare.toFixed(2)} × {formatPercent(meta.weights.contribution)} der Basis, davon
                sofort {formatPercent(1 - meta.longTerm.deferredShare)}
                  </p>
                </details>
              </td>
              <td className="num">
                {signedEur((1 - meta.longTerm.deferredShare) * l.bonusContribution)}
              </td>
            </tr>
            <tr>
              <td>
                Wohlstand der Bürger
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    Reales Einkommen {l.wealthFromYear} bis {l.wealthToYear}: {formatPercent(l.wealthGrowth)}
                {l.wealthClamped && ' (Reihe beginnt 2005, früherer Eintritt wird auf 2005 gesetzt)'}
                  </p>
                </details>
              </td>
              <td className={`num${l.wealthBonus < 0 ? ' neg' : ''}`}>{signedEur(l.wealthBonus)}</td>
            </tr>
            <tr>
              <td>
                <strong>Leistungsgehalt sofort</strong>
              </td>
              <td className="num">
                <strong>{formatEur(l.immediateMonthly)}</strong>
              </td>
            </tr>
            <tr>
              <td>Langzeitprämie, gereift
                <details className="cell-more">
                  <summary><span className="cell-more-ico" aria-hidden="true" />Rechnung</summary>
                  <p>
                    {formatPercent(meta.longTerm.deferredShare)} von Gesetzes-, Steuer- und Beitragsteil, je Ereignis über{' '}
                {meta.longTerm.maturityYears} Jahre gereift und mit dem realen Einkommen fortgeschrieben
                  </p>
                </details>
              </td>
              <td className={`num${l.deferredMatured < 0 ? ' neg' : ''}`}>{signedEur(l.deferredMatured)}</td>
            </tr>
            <tr>
              <td>
                <strong>Gesamt</strong>
              </td>
              <td className="num">
                <strong>{formatEur(l.totalMonthly)}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Disclosure label="Rentenerwerb Jahr für Jahr" wide>
        <p>
        Jedes Amtsjahr erwirbt {formatPercent(meta.pension.ratePerYear)} des Leistungsgehalt-Kerns
        dieses Jahres (Mindestlohn mit Gesetzes-, Steuer- und Beitragsaufschlag des Jahres, Gesetzesfaktor
        mit derselben Bezugsgröße wie beim Gehalt). Der Anspruch wird danach jedes Jahr mit dem realen Einkommen der Bürger fortgeschrieben, während und nach
        der Amtszeit, nach oben und nach unten. Jahre ohne erfasste Daten (vor 2021) rechnen nur mit der Basis.
      </p>
      <p className="scroll-hint">Zum Lesen aller Spalten seitlich wischen.</p>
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
                <strong>Summe Leistungsrente</strong>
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
      </Disclosure>

      {detail && (
        <Disclosure wide label="Reallohn-Regel Jahr für Jahr">
          <p>
            In jedem Jahr, in dem die Reallöhne der Bürger steigen (Destatis-Reallohnindex über 0 %), ist die Basis die
            volle Abgeordnetenentschädigung dieses Jahres, dazu kommen die Boni. In Jahren ohne Reallohnsteigerung gilt das
            bisherige Modell mit dem Mindestlohn. Vor 2008 gibt es keinen Destatis-Wert, diese Jahre bleiben beim
            bisherigen Modell und sind als Datenlücke markiert. 2026 ist vorläufig (Q1 bis Q3 2026, Destatis).
          </p>
          <p className="scroll-hint">Zum Lesen aller Spalten seitlich wischen.</p>
          <div className="table-wrap">
            <table className="data-table compact" data-testid="rule-years">
              <thead>
                <tr>
                  <th scope="col">Jahr</th>
                  <th scope="col">Reallohnindex</th>
                  <th scope="col">Regel</th>
                  <th scope="col" className="num">Basis</th>
                  <th scope="col" className="num">Leistungsgehalt</th>
                </tr>
              </thead>
              <tbody>
                {realWageYearRows(member.name, detail)
                  .filter((r) => r.status !== 'gap-office')
                  .map((r) => (
                    <tr key={r.year}>
                      <td>{r.year}</td>
                      <td className="num">
                        {r.provisional && r.quarters
                          ? `${r.quarters.map((q) => q.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })).join(' / ')} % vorläufig`
                          : r.realPct == null
                            ? 'keine Daten'
                            : `${r.realPct.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })} %`}
                      </td>
                      <td>{STATUS_LABEL[r.status]}</td>
                      <td className="num">{r.base == null ? '' : formatEur(r.base)}</td>
                      <td className="num">{r.total == null ? '' : formatEur(r.total)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <ul className="rule-explanations" data-testid="rule-explanations">
            {realWageYearRows(member.name, detail)
              .filter((r) => r.status !== 'gap-office')
              .map((r) => (
                <li key={r.year}>{r.explanation}</li>
              ))}
          </ul>
        </Disclosure>
      )}

      <h3>Mit dem Wohlstand der USA oder Chinas</h3>
      <div className="table-wrap">
        <table className="data-table stack">
          <thead>
            <tr>
              <th scope="col">Land der Wohlstandsreihe</th>
              <th scope="col" className="num">Leistungsgehalt gesamt</th>
              <th scope="col" className="num">Wohlstandszuwachs seit Eintritt</th>
              <th scope="col" className="num">Leistungsrente</th>
            </tr>
          </thead>
          <tbody>
            {(['DE', 'USA', 'CN'] as const).map((k) => {
              const c = l.comparison[k];
              if (!c) return null;
              return (
                <tr key={k}>
                  <td className="cell-name">
                    <span className="row-name">{k === 'DE' ? 'Deutschland' : k === 'USA' ? 'USA' : 'China'}</span>
                  </td>
                  <td className="num key" data-label="Leistungsgehalt gesamt">
                    {formatEur(c.totalMonthly)}
                  </td>
                  <td className="num" data-label="Wohlstandszuwachs seit Eintritt">
                    {formatPercent(c.wealthGrowth)} ({c.wealthFromYear} bis {c.wealthToYear})
                  </td>
                  <td className="num" data-label="Leistungsrente">
                    {formatEur(c.pensionRevaluedMonthly)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Disclosure label="Wie gerechnet?">
        <p>
        Gleiche Gesetzes-, Steuer- und Beitragsanteile. Die Basis folgt der Reallohn-Regel des jeweiligen Landes:
        USA mit dem realen Stundenverdienst des BLS, China mit der realen Lohnentwicklung nach NBS. Dazu kommen der
        Wohlstandsanteil und die
        Fortschreibung der Langzeitprämie und der Rente folgen dem gefühlten Reallohn des jeweiligen Landes,
        jeweils nach derselben Rechnung. Für Deutschland gilt dieselbe Reihe wie bei der Hauptzahl.
      </p>
      </Disclosure>

      <Disclosure wide label={`Eigene Initiativen (${detail?.contributions?.length ?? l.contributionN})`}>
        <p>
        Gesetzentwürfe, Änderungsanträge und Anträge, die dieses Mitglied laut DIP mitunterzeichnet hat.
        Quelle: DIP-Aktivitäten des Bundestags.
      </p>
      <div className="table-wrap">
        <table className="data-table stack">
          <thead>
            <tr>
              <th scope="col">Datum und Drucksache</th>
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
                  <td className="cell-name">
                    <span className="row-name">{formatDateDE(c[1])}</span>{' · '}
                    <a
                      href={`https://dserver.bundestag.de/btd/${c[0].split('/')[0]}/${c[0].split('/')[1].padStart(3, '0').slice(0, 3)}/${c[0].split('/')[0]}${c[0].split('/')[1].padStart(5, '0')}.pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {c[0]}
                    </a>
                    <span className="sub">{c[2]}</span>
                  </td>
                  <td data-label="Angenommen">{c[3] ? 'ja' : 'nein oder offen'}</td>
                  <td data-label="Opposition">{c[4] ? 'ja' : 'nein'}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      </Disclosure>
    </section>
  );
}
