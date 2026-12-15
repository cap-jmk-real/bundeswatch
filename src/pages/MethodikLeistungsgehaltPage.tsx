import { Link } from 'react-router-dom';
import { SatireBanner, SatireTag, usePageMeta, SATIRE_TEXT } from '../components/Satire';
import { usePeriod } from '../data/PeriodContext';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';
import { FormulaBlock } from '../components/FormulaBlock';

export function MethodikLeistungsgehaltPage() {
  const { siteData, loading } = usePeriod();
  usePageMeta(
    'Methodik Leistungsgehalt | Bundeswatch',
    `${SATIRE_TEXT} Offene Formel, Quellen und Grenzen des Leistungsgehalt-Gedankenspiels.`,
  );
  if (loading) return <p>Lade…</p>;
  const m = siteData?.leistung;
  if (!m) return <SatireBanner />;
  const ml = m.minimumWage;
  const d = m.longTerm.deferredShare;
  const k = m.kaufkraft;

  return (
    <>
      <SatireBanner />
      <Link className="back" to="/leistungsgehalt">
        ← Leistungsgehalt
      </Link>
      <section className="prose">
        <h2>
          Methodik: Leistungsgehalt <SatireTag />
        </h2>
        <p>
          Die ausführliche Fassung steht im Repository unter{' '}
          <a
            href="https://github.com/cap-jmk-real/bundeswatch/blob/main/docs/METHODIK-LEISTUNGSGEHALT.md"
            target="_blank"
            rel="noopener noreferrer"
          >
            docs/METHODIK-LEISTUNGSGEHALT.md
          </a>
          . Alle Gewichte stehen in <code>config/leistungsgehalt.json</code> und sind freie Setzungen
          dieses Projekts, keine Messwerte.
        </p>

        <h3>Die Formel</h3>
        <FormulaBlock meta={m} />
        <div className="formula">
          Basis B = Mindestlohn je Stunde × 40 Wochenstunden × 52 ÷ 12
          <br />
          Gesetze L = B × {m.weights.outcomeLaws} × Gesetzesfaktor (beschlossene Gesetze im eigenen Amtszeitraum, nach
          Monaten im Amt anteilig, geteilt durch Gesetze je Jahr × {m.outcome.referenceYears} Bezugsjahre)
          <br />
          Steuern T = B × {m.weights.outcomeTaxes} × Steuerbilanz (Entlastungen minus Erhöhungen, geteilt durch die
          Zahl der erfassten Steuergesetze im Amtszeitraum)
          <br />
          Beitrag C = B × {m.weights.contribution} × Beitragsanteil (ln(1 + eigene Punkte) ÷ ln(1 + Median {m.contribution.referencePoints.toLocaleString('de-DE')} Punkte))
          <br />
          Wohlstand W = B × {m.wealthParticipation} × (gefühlter Reallohn {m.income.lastYear} ÷ gefühlter Reallohn im
          Eintrittsjahr − 1)
          <br />
          Sofort = B + {formatPercent(1 - d)} × (L + T + C) + W
          <br />
          Langzeitprämie D = {formatPercent(d)} × (L + T + C), je Ereignis über {m.longTerm.maturityYears} Jahre reifend und
          mit dem gefühlten Reallohn der Bürger seit dem Ereignis fortgeschrieben
          <br />
          Gesamt = Sofort + D (gereift). Noch gesperrt: Rest der Reife.
        </div>
        <p>
          Die Summe der Gewichte ist {(m.weights.outcomeLaws + m.weights.outcomeTaxes + m.weights.contribution).toLocaleString('de-DE')}.
          Die drei Teile sind frei gesetzt und stehen in <code>config/leistungsgehalt.json</code>.
        </p>

        <h3>Reallohn-Regel: volle Entschädigung in Jahren mit steigenden Reallöhnen</h3>
        <p>
          Seit dem 15.12.2026 gilt eine Regel je Kalenderjahr. Steigen die Reallöhne der Bürger in einem Jahr, das heißt,
          der Destatis-Reallohnindex liegt gegenüber dem Vorjahr über 0 %, dann ist die Basis die volle
          Abgeordnetenentschädigung dieses Jahres (Jahresdurchschnitt). Dazu kommen die Boni unverändert: Gesetze,
          Steuerbilanz, eigener Beitrag, Wohlstand der Bürger und die gereifte Langzeitprämie. Die Boni bleiben Anteile des
          Mindestlohns. In Jahren ohne Reallohnsteigerung, auch bei genau 0 %, gilt das bisherige Modell mit dem
          Mindestlohn als Basis.
        </p>
        <div className="formula">
          Basis(Jahr) = echte Entschädigung(Jahr), wenn Reallohnindex(Jahr) &gt; 0, sonst Mindestlohn B
          <br />
          Leistungsgehalt(Jahr) = Basis(Jahr) + Boni(Jahr)
        </div>
        <p>
          Die Regel gilt für jedes Jahr deiner Amtszeit einzeln. Die Leistungsrente übernimmt für jedes Jahr dieselbe
          Basis im Kern dieses Jahres. Der Ländervergleich mit den USA und China nutzt dieselbe Regel, aber mit der
          eigenen realen Lohnveränderung des jeweiligen Landes. Wohlstand und Fortschreibung folgen wie bisher dem
          jeweiligen Land. Vor 2008 veröffentlicht Destatis keine Veränderung des
          Reallohnindex, diese Jahre sind eine Datenlücke und bleiben beim bisherigen Modell. Für 2026 gibt es noch
          keinen Jahreswert. Vorläufig gelten die Quartale Q1 bis Q3 2026 mit +1,8 %, +1,5 % und +1,3 %, alle über
          0 %, deshalb greift die Regel 2026, gekennzeichnet als vorläufig (Q1 bis Q3 2026, Destatis).
        </p>
        {m.realWage && (
          <>
            <div className="table-wrap">
              <table className="data-table compact">
                <thead>
                  <tr>
                    <th scope="col">Jahr</th>
                    <th scope="col" className="num">Reallohnindex</th>
                    <th scope="col" className="num">Nominallohnindex</th>
                    <th scope="col" className="num">Verbraucherpreise</th>
                    <th scope="col">Basis</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(m.realWage.years).map(([y, v]) => (
                    <tr key={y}>
                      <td>{y}{v.provisional ? ' (vorläufig)' : ''}</td>
                      <td className="num">
                        {v.provisional && v.quarters
                          ? `Quartale ${v.quarters.map((q) => q.realPct.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })).join(' / ')} %`
                          : v.realPct == null
                            ? ''
                            : `${v.realPct.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })} %`}
                      </td>
                      <td className="num">{v.nominalPct == null ? '' : `${v.nominalPct.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })} %`}</td>
                      <td className="num">{v.cpiPct == null ? '' : `${v.cpiPct.toLocaleString('de-DE', { minimumFractionDigits: 1, signDisplay: 'exceptZero' })} %`}</td>
                      <td>
                        {v.provisional
                          ? v.quarters && v.quarters.every((q) => q.realPct > 0)
                            ? 'volle Entschädigung, vorläufig'
                            : 'Mindestlohn, vorläufig'
                          : (v.realPct ?? 0) > 0
                            ? 'volle Entschädigung'
                            : 'Mindestlohn'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted">{m.realWage.note}</p>
            <ul>
              {m.realWage.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title}
                  </a>
                </li>
              ))}
              {(m.officialHistory?.sources ?? []).map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    Abgeordnetenentschädigung je Jahr: {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3>Ländervergleich: eigene Reallohn-Regel für USA und China</h3>
        <p>
          Für die Vergleichsspalten USA und China gilt die Reallohn-Regel mit den Daten des jeweiligen Landes. Ist die
          reale Lohnveränderung dort in einem Jahr größer als 0 %, ist die Basis die volle Entschädigung plus Boni, sonst
          gilt das Mindestlohn-Modell. Die volle Entschädigung ist auch im Vergleich die deutsche
          Abgeordnetenentschädigung, weil es um das Gedankenspiel für den Bundestag geht.
        </p>
        <ul>
          <li>
            USA: realer durchschnittlicher Stundenverdienst aller Beschäftigten (BLS, CES0500000013), schon mit dem CPI-U
            preisbereinigt. Jahreswert ist der Mittelwert der Monatswerte. Für 2025 fehlt der Oktoberwert wegen der
            Haushaltssperre, dieses Jahr ist eine Datenlücke. 2026 ist vorläufig (Januar bis November 2026 ohne Oktober,
            BLS).
          </li>
          <li>
            China: reale Veränderung des Durchschnittslohns in städtischen nicht privaten Einheiten (NBS). Wo das NBS den
            realen Wert selbst veröffentlicht, gilt dieser. Sonst wird er aus amtlichem Nominallohn und amtlichem VPI
            berechnet und so gekennzeichnet. Vor 2014 und für 2026 gibt es keinen Wert, diese Jahre sind Datenlücken.
          </li>
        </ul>
        {m.realWageCountries && (
          <ul>
            {(['USA', 'CN'] as const).flatMap((k) =>
              (m.realWageCountries?.[k]?.sources ?? []).map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {k === 'USA' ? 'USA' : 'China'}: {s.title}
                  </a>
                </li>
              )),
            )}
          </ul>
        )}

        <h3>Mindestlohn als Basis im bisherigen Modell</h3>
        <p>
          Gesetzlicher Mindestlohn zum Stand {formatDateDE(m.asOf)}: {ml.hourlyEur.toLocaleString('de-DE', { minimumFractionDigits: 2 })}{' '}
          € je Stunde seit {formatDateDE(ml.validFrom)}, also {formatEur(ml.monthlyEur)} im Monat bei Vollzeit.
          {ml.next && (
            <>
              {' '}
              Ab {formatDateDE(ml.next.validFrom)} gelten {ml.next.eur.toLocaleString('de-DE', { minimumFractionDigits: 2 })} €
              je Stunde und {formatEur(ml.next.monthlyEur)} im Monat, der Wechsel passiert beim nächsten
              Datenaufbau automatisch.
            </>
          )}{' '}
          {m.mindestlohnNote} Quellen:
        </p>
        <ul>
          {m.mindestlohnSources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
            </li>
          ))}
        </ul>

        <h3>Ergebnis im Zeitraum: Gesetze</h3>
        <p>
          Es geht immer um den Zeitraum. Der Ergebnis-Teil hängt nicht vom Stimmverhalten ab und gilt für alle, die im
          selben Zeitraum im Bundestag saßen, anteilig nach Monaten im Amt. Das gilt für Regierung und Opposition
          gleich, denn auch die Opposition kann Gesetze regulieren, etwa durch Anträge, Änderungsanträge, die Arbeit
          und in Ausschüssen. Gezählt werden die vom Bundestag beschlossenen Gesetze, die
          abgeordnetenwatch.de als namentliche Abstimmung führt (20. und 21. Wahlperiode). Die Einordnung kommt aus
          dem DIP-API des Bundestags: verlinkte Drucksache vom Typ Gesetzentwurf, Vorgangstyp Gesetzgebung und ein
          Beratungsstand wie verkündet oder verabschiedet. Anträge, Änderungs- und Entschließungsanträge, Einzelpläne,
          Bundeswehrmandate und abgelehnte Entwürfe zählen nicht. Aktuell zählen {m.polls.lawsCounted} beschlossene
          Gesetze. Der Gesetzesfaktor ist die anteilige Zahl beschlossener Gesetze im eigenen Amtszeitraum geteilt durch
          die durchschnittliche Zahl je Jahr mal {m.outcome.referenceYears} Bezugsjahre. Ein Mitglied mit vollen vier Jahren
          bei durchschnittlicher Gesetzgebung erreicht etwa den Faktor 1. Manuelle Korrekturen stehen offen in{' '}
          <code>config/poll-overrides.json</code>.
        </p>

        <h3>Ergebnis im Zeitraum: Steuern</h3>
        <p>
          Ein beschlossenes Gesetz gilt als Steuergesetz, wenn der Gesetzentwurf im Abschnitt D der Drucksache
          Steuermehr- oder Steuermindereinnahmen ausweist. Mindereinnahmen bedeuten Entlastung (+1), Mehreinnahmen
          bedeuten Erhöhung (−1). Die Bilanz ist der Durchschnitt im Amtszeitraum, ebenfalls anteilig nach Monaten im Amt
          und unabhängig vom Stimmverhalten. Die Höhe der Wirkung wird angezeigt, aber nicht gewichtet. Aktuell sind{' '}
          {m.polls.taxCounted} Gesetze eingeordnet, alle sind Entlastungen. Es gibt in den erfassten Gesetzen kein
          beschlossenes mit Steuererhöhung, die Regel bleibt aber symmetrisch. Abgaben, Umlagen und CO2-Preise zählen
          nicht als Steuern. Die Zuordnung mit Drucksache und Quelle steht in{' '}
          <code>config/tax-classification.json</code>.
        </p>

        <h3>Eigener Beitrag</h3>
        <p>
          Der persönliche Teil zählt Initiativen, die das Mitglied laut DIP selbst mitinitiiert hat, ohne Unterschied
          zwischen Regierungs- und Oppositionsfraktion: Gesetzentwürfe ({m.contribution.typeWeights['Gesetzentwurf']} Punkte),
          Änderungsanträge ({m.contribution.typeWeights['Änderungsantrag']}) und Anträge ({m.contribution.typeWeights['Antrag']}).
          Wurde die Initiative angenommen (Gesetzentwurf im Vorgang Gesetzgebung oder Antrag im Vorgang Antrag mit Status verkündet, verabschiedet oder angenommen), zählen die Punkte ×{m.contribution.adoptedMultiplier}. Ein Änderungsantrag zählt nie als angenommen, weil der Status am geänderten Gesetz hängt. Stammt sie von einer
          Oppositionsfraktion und wurde dennoch angenommen, zählen sie ×{m.contribution.oppositionAdoptedMultiplier}. Der Beitragsanteil ist der
          Logarithmus der Punkte geteilt durch den Logarithmus des Medians aller Mitglieder mit Beitrag ({m.contribution.referencePoints.toLocaleString('de-DE')} Punkte),
          also mit abnehmendem Grenzertrag. Grund: Das DIP führt bei Oppositionsanträgen die Unterzeichner einzeln, bei
          Anträgen der Regierungsfraktionen meist nur die Fraktion. Linear gerechnet würde die Opposition durch
          Massenanträge ein Vielfaches erreichen. Regierungsfraktionen sind je Wahlperiode in <code>config/leistungsgehalt.json</code> festgelegt (20. WP:
          SPD, Grüne, FDP, 21. WP: CDU/CSU, SPD), alle anderen gelten als Opposition. Gewichte und Multiplikatoren sind
          freie Setzungen. {m.contribution.note}
        </p>

        <h3>Wohlstand der Bürger: gefühlter Reallohn</h3>
        <p>
          Der Wohlstandsanteil folgt dem Reallohn nach Alltagspreisen. Gemessen wird, was ein Durchschnittslohn kauft:
          Lohn geteilt durch einen Preisindex. Der amtliche Reallohn nutzt den Gesamtindex der Verbraucherpreise. Der
          gefühlte Reallohn nutzt einen Alltagsindex aus {k.groups.food}, {k.groups.housing} und {k.groups.transport}.
          Die Gewichte sind die amtlichen Warenkorbanteile des Landes, auf diese drei Gruppen hochgerechnet. Beide Reihen
          haben das Basisjahr {k.baseYear} gleich 100 und enden {k.endYear}, dem letzten Jahr, das für alle drei Länder
          vorliegt. Der Zuwachs läuft vom Jahr des ersten Einzugs in den Bundestag (Jahre vor {k.baseYear} werden auf{' '}
          {k.baseYear} gesetzt) bis {m.income.lastYear}. Alle Mitglieder mit gleichem Eintrittsjahr bekommen denselben
          Wert. Das ist ein gemeinsamer Ergebnisfaktor und keine persönliche Leistung. Für die Hauptzahl und die
          Vergleichsspalte Deutschland gilt dieselbe Reihe.
        </p>
        <p>
          Formel: Gefühlter Reallohn(t) = Lohnindex(t) ÷ Alltagspreisindex(t) × 100, mit Alltagspreisindex(t) = Σ g
          × Preisindex der Gruppe(t) ÷ Preisindex der Gruppe im Basisjahr. Für Deutschland {m.income.baseYear} bis{' '}
          {m.income.lastYear} liegt der Wert bei {m.income.lastIndex.toLocaleString('de-DE', { maximumFractionDigits: 1 })}.
        </p>

        <h3>Quellen und Abdeckung</h3>
        <ul>
          {(['wages', 'cpi', 'weights', 'ppp'] as const).map((key) => (
            <li key={key}>
              {k.sources[key].title}: {k.sources[key].source}, Jahre {k.baseYear} bis {k.endYear}
              {k.sources[key].licence ? `, Lizenz ${k.sources[key].licence}` : ''}.{' '}
              <a href={k.sources[key].sourceUrl} target="_blank" rel="noopener noreferrer">
                Quelle
              </a>
            </li>
          ))}
          <li>
            Kaufkraftparität (Weltbank PA.NUS.PRVT.PP) rechnet den Lohn in internationale Dollar um. Sie dient nur der
            Anzeige im Ländervergleich, die Leistungsgehalt-Rechnung nutzt Indizes.
          </li>
          <li>
            Abgerufen am {formatDateDE(k.fetchDate)}. Deutschland und USA: OECD und ILOSTAT. Die USA enden bei den Preisen 2024,
            deshalb endet die gemeinsame Reihe 2024.
          </li>
        </ul>

        <h3>China</h3>
        <p>
          Für China liefern die internationalen Datenbanken nur den Gesamtindex und Lebensmittel. Die Werte stammen darum
          aus dem Statistischen Jahrbuch Chinas ({k.sources.china.source},{' '}
          <a href={k.sources.china.sourceUrl} target="_blank" rel="noopener noreferrer">
            Jahrbuch
          </a>
          ), von Hand aus den Tabellen übernommen (
          {k.sources.china.tables.join(', ')}). Jeder Wert trägt Ausgabe, Tabelle, Adresse und Abrufdatum in{' '}
          <code>data/manual/cn-nbs.json</code>. Abgerufen am {formatDateDE(k.sources.china.retrieved)}. Es gibt für
          {' '}{k.baseYear} bis {k.endYear} keine Lücke, und es wurde nichts interpoliert.
        </p>
        <ul>
          <li>
            Lohnbegriff: {k.sources.china.wageTitle}. {k.sources.china.wageNote} Deutschland und USA nutzen den
            Durchschnittslohn der OECD (Vollzeitäquivalent, brutto). Die Lohnbegriffe sind nicht gleich, deshalb sind
            Wachstumsraten vergleichbarer als Niveaus.
          </li>
          <li>Gliederungsbruch: {k.sources.china.note}</li>
          <li>
            Ersatzgewichte: {k.sources.china.weightsNote}
          </li>
        </ul>

        <h3>Lücken füllen</h3>
        <p>
          {k.interpolationNote} Aktuell wurde kein Wert interpoliert.
        </p>

        <h3>Langfristige Belohnung</h3>
        <p>
          {formatPercent(d)} von Gesetzes-, Steuer- und Beitragsteil werden nicht sofort angerechnet. Jedes Ereignis
          (beschlossenes Gesetz im Amtszeitraum, eigene Initiative) reift linear über {m.longTerm.maturityYears} Jahre. Der
          gereifte Teil wird mit dem realen Einkommen der Bürger seit dem Ereignis fortgeschrieben (nach oben und nach
          unten), der Rest bleibt gesperrt und wird getrennt ausgewiesen.
        </p>

        <h3>Rente</h3>
        <p>
          Die hypothetische Leistungsrente folgt dem Aufbau von § 20 AbgG ({m.pension.legalReference}). Jedes Amtsjahr
          erwirbt {formatPercent(m.pension.ratePerYear)} des Leistungsgehalt-Kerns dieses Jahres mal dem Amtsanteil des Jahres.
          Der Kern ist die Basis mit Gesetzes-, Steuer- und Beitragsaufschlag des Jahres. Der Gesetzesfaktor des Jahres nutzt
          dieselbe Bezugsgröße wie das Gehalt: Gesetze des Jahres geteilt durch Gesetze je Jahr, das entspricht der
          Gehaltsformel für ein Vier-Jahres-Fenster aus lauter gleichen Jahren. Das gilt auch während der Amtszeit, nicht
          erst danach. Der erworbene Anspruch jedes Jahres wird mit dem gefühlten Reallohn der Bürger vom Erwerbsjahr bis{' '}
          {m.income.lastYear} fortgeschrieben, nach oben und nach unten, während und nach der Amtszeit. Der
          Einkommenszuwachs steckt hier nur in der Fortschreibung, damit er nicht doppelt zählt. Gedeckelt bei{' '}
          {formatPercent(m.pension.maxRate)}. Zum Vergleich zeigt die Detailseite die echte Altersentschädigung (Schätzung
          nach § 20 AbgG) und die Anwesenheits-Variante.
        </p>

        <h3>Echte Entschädigung zum Vergleich</h3>
        <p>
          {formatEur(m.officialPay.monthlyEur)} je Monat nach § 11 AbgG. Die für den 1. Juli 2026 vorgesehene Erhöhung
          wurde per Gesetz ausgesetzt, seit 1. September 2026 gilt wieder dieser Betrag.
        </p>
        <ul>
          {m.officialPay.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
              {s.note && <span className="muted"> {s.note}</span>}
            </li>
          ))}
        </ul>

        <h3>Diagramme</h3>
        <p>
          Die Balken-, Torten- und Zeitreihendiagramme zeigen nur berechnete Werte aus diesen Daten. In der Zeitreihe
          wird für jedes Jahr im Amt das Leistungsgehalt rückblickend zum Jahresende berechnet, mit der Basis nach der Reallohn-Regel dieses Jahres und dem Bürgereinkommen bis zu diesem Jahr. Nur Gesetze und Initiativen bis zu diesem
          Zeitpunkt zählen. Die Linie der echten Entschädigung ist nominal und der
          Jahresdurchschnitt der jeweils gültigen Stufen, vor 2001 fehlt sie. Beide Größen sind deshalb nicht
          inflationsbereinigt gegeneinander gestellt. Quellen der Entschädigungsstufen:
        </p>
        <ul>
          {(m.officialHistory?.sources ?? []).map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.title}
              </a>
            </li>
          ))}
        </ul>

        <h3>Verteilung auf der Startseite</h3>
        <p>
          Die Startseite zeigt die Verteilung des hypothetischen Leistungsgehalts über alle Mitglieder der gewählten
          Wahlperiode. Der Ist-Zustand ist ein Histogramm in Euro-Klassen für Deutschland, USA und China nebeneinander,
          mit der echten Entschädigung als gestrichelter Linie. Dazu kommen je Land Median, kleinster und größter Wert
          und der Anteil unter und über der echten Entschädigung. Die Zeitreihe zeigt je Kalenderjahr den Median und das
          Band vom 10. bis zum 90. Perzentil für die drei Länder, gezählt werden nur Mitglieder, die in diesem Jahr im Amt
          waren. Die Jahreswerte sind rückblickend zum Jahresende berechnet.
        </p>

        <h3>Grenzen und Vorbehalte</h3>
        <ul>
          <li>
            Gedankenspiel, keine wissenschaftliche Methode und keine Bewertung realer Arbeit.
          </li>
          <li>
            Regierungsentwürfe haben im DIP keine persönlichen Unterzeichner. Wer als Teil der Regierungsfraktionen
            Gesetze mitträgt, ohne persönlich als Initiator geführt zu werden, bekommt dafür keine Beitragspunkte. Das
            benachteiligt Mitglieder der Regierungsfraktionen beim Beitrag und ist bewusst offen ausgewiesen. Der
            Ergebnis-Teil gleicht das nur teilweise aus.
          </li>
          <li>
            Ob ein angenommener Änderungsantrag ein Gesetz geprägt hat, weist das DIP nicht zuverlässig aus. Gezählt wird
            nur der Vorgangsstatus. Ausschussarbeit, Wahlkreisarbeit und Verhandlungen fehlen.
          </li>
          <li>
            Die Zuordnung der DIP-Aktivitäten zu Personen läuft über den Namen, weil die Aktivitäten keine
            abgeordnetenwatch-Kennung tragen. Namen mit abweichender Schreibung bleiben unzugeordnet, die Liste steht in{' '}
            <code>data/raw/dip/contributions-unmatched.json</code>.
          </li>
          <li>
            Stimmen vor der 20. Wahlperiode fehlen, die Kaufkraft-Reihe beginnt {k.baseYear} und das letzte Datenjahr ist{' '}
            {m.income.lastYear}.
          </li>
          <li>
            Das reale Einkommen der Bürger hängt von vielem ab, nicht von einzelnen Abgeordneten. Der Wohlstandsanteil
            ist ein Gemeinschaftsergebnis. Die Vergleichsreihe für USA und China ist eine andere Größe als die
            Hauptreihe für Deutschland, siehe oben.
          </li>
          <li>
            Die Gewichte ({m.weights.outcomeLaws} Gesetze, {m.weights.outcomeTaxes} Steuern, {m.weights.contribution} Beitrag,
            Faktor ×{m.contribution.adoptedMultiplier} und ×{m.contribution.oppositionAdoptedMultiplier} für angenommene
            Initiativen, {formatPercent(d)} Aufschub, {m.longTerm.maturityYears} Jahre Reife) sind frei gesetzt. Andere
            Gewichte ergeben andere Zahlen.
          </li>
          <li>Die Höhe der Steuerwirkung wird nicht gewichtet, jedes Steuergesetz zählt gleich.</li>
          <li>
            Mandatsdaten (Beginn und Ende) stammen von abgeordnetenwatch.de und können von amtlichen Daten abweichen.
          </li>
        </ul>
      </section>
    </>
  );
}
