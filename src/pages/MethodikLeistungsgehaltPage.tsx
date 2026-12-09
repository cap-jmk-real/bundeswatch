import { Link } from 'react-router-dom';
import { SatireBanner, SatireTag, usePageMeta, SATIRE_TEXT } from '../components/Satire';
import { usePeriod } from '../data/PeriodContext';
import { formatDateDE, formatEur, formatPercent } from '../lib/format';

export function MethodikLeistungsgehaltPage() {
  const { siteData, loading } = usePeriod();
  usePageMeta(
    'Methodik Leistungsgehalt (Satire) | Bundeswatch',
    `${SATIRE_TEXT} Offene Formel, Quellen und Grenzen des Leistungsgehalt-Gedankenspiels.`,
  );
  if (loading) return <p>Lade…</p>;
  const m = siteData?.leistung;
  if (!m) return <SatireBanner />;
  const ml = m.minimumWage;
  const d = m.longTerm.deferredShare;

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
          Wohlstand W = B × {m.wealthParticipation} × (reales Einkommen {m.income.lastYear} ÷ reales Einkommen im
          Eintrittsjahr − 1)
          <br />
          Sofort = B + {formatPercent(1 - d)} × (L + T + C) + W
          <br />
          Langzeitprämie D = {formatPercent(d)} × (L + T + C), je Ereignis über {m.longTerm.maturityYears} Jahre reifend und
          mit dem Einkommen der Bürger seit dem Ereignis fortgeschrieben
          <br />
          Gesamt = Sofort + D (gereift). Noch gesperrt: Rest der Reife.
        </div>
        <p>
          Die Summe der Gewichte ist {(m.weights.outcomeLaws + m.weights.outcomeTaxes + m.weights.contribution).toLocaleString('de-DE')}.
          Die drei Teile sind frei gesetzt und stehen in <code>config/leistungsgehalt.json</code>.
        </p>

        <h3>Basis: Mindestlohn</h3>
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

        <h3>Wohlstand der Bürger</h3>
        <p>
          Reihe: {m.income.title}, Eurostat (Quelle der Zahlen sind die Sektorkonten, in Deutschland vom
          Statistischen Bundesamt geliefert). Index 2008 gleich 100, Jahre {m.income.firstYear} bis{' '}
          {m.income.lastYear}, letzter Wert {m.income.lastIndex.toLocaleString('de-DE')}
          {m.income.lastProvisional && ' (vorläufig)'}. Stand Eurostat {m.income.eurostatUpdated.slice(0, 10)},
          abgerufen am {formatDateDE(m.income.fetchDate)}. Lizenz: {m.income.licence}.{' '}
          <a href={m.income.source} target="_blank" rel="noopener noreferrer">
            Tabelle bei Eurostat
          </a>
          . Der Zuwachs läuft vom Jahr des ersten Einzugs in den Bundestag (nach Mandatsdaten von
          abgeordnetenwatch, frühestens 2005) bis zum letzten verfügbaren Jahr. Alle Mitglieder mit gleichem
          Eintrittsjahr bekommen denselben Wert. Das ist ein gemeinsamer Ergebnisfaktor, der mit der Amtsdauer
          wächst, und keine persönliche Leistung.
        </p>

        <h3>Vergleich: USA und China</h3>
        {m.comparisonSeries && (
          <p>
            Neben jedem Leistungsgehalt steht, was dasselbe Mitglied bekäme, wenn es dasselbe in den USA oder in China
            getan hätte. Basis sowie Gesetzes-, Steuer- und Beitragsteil bleiben gleich. Nur der Wohlstandsanteil und die
            Fortschreibung von Langzeitprämie und Rente nutzen den realen Zuwachs je Einwohner des jeweiligen Landes im
            eigenen Amtszeitraum. Für alle drei Länder (Deutschland, USA, China) gilt dieselbe offene Reihe:{' '}
            {m.comparisonSeries.title} ({m.comparisonSeries.indicator}), {m.comparisonSeries.source}, Jahre{' '}
            {m.comparisonSeries.countries.DE?.firstYear} bis {m.comparisonSeries.countries.DE?.lastYear}, Stand Weltbank{' '}
            {formatDateDE(m.comparisonSeries.worldBankLastUpdated)}, abgerufen am{' '}
            {formatDateDE(m.comparisonSeries.fetchDate)}, Lizenz {m.comparisonSeries.licence}.{' '}
            <a href={m.comparisonSeries.sourceUrl} target="_blank" rel="noopener noreferrer">
              Reihe bei der Weltbank
            </a>
            . Reihenwechsel: Die Deutschland-Spalte im Vergleich nutzt die Weltbank-Reihe (BIP je Einwohner, Wirtschaftsleistung),
            die Hauptzahl für Deutschland nutzt die Eurostat-Reihe (reales verfügbares Haushaltseinkommen je Einwohner).
            Deshalb kann die Deutschland-Spalte vom Hauptwert abweichen. Das BIP je Einwohner misst nicht, was bei den
            Haushalten ankommt, und die Kaufkraft ist wegen konstanter Dollar-Preise nicht eins zu eins vergleichbar.
            Das Ganze bleibt Satire und sagt nichts über die Politik der Länder aus.
          </p>
        )}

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
          erst danach. Der erworbene Anspruch jedes Jahres wird mit dem realen Einkommen der Bürger vom Erwerbsjahr bis{' '}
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
          wird für jedes Jahr im Amt das Leistungsgehalt rückblickend zum Jahresende berechnet, mit dem heutigen
          Mindestlohn als Basis und dem Bürgereinkommen bis zu diesem Jahr. Nur Gesetze und Initiativen bis zu diesem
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
            Satire und Gedankenspiel, keine wissenschaftliche Methode und keine Bewertung realer Arbeit.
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
            Stimmen vor der 20. Wahlperiode fehlen, die Einkommensreihe beginnt 2005 und das letzte Datenjahr ist{' '}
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
