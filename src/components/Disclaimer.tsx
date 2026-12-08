type Props = {
  fetchDate: string;
};

export function Disclaimer({ fetchDate }: Props) {
  return (
    <aside className="disclaimer" role="note">
      <strong>Wichtiger Hinweis — hypothetische Satire, keine amtliche Bewertung</strong>
      <p>
        Dieses Dashboard stellt <em>gedankliche</em> Rechnungen auf: Was wäre, wenn
        die Abgeordnetenentschädigung und die Altersentschädigung proportional zur
        Teilnahme an <strong>namentlichen Abstimmungen</strong> gezahlt würden? In
        Wirklichkeit hängt die Entschädigung nicht von der Anwesenheit ab.
      </p>
      <p>
        Namentliche Abstimmungen sind nur ein <strong>unvollkommener Proxy</strong>{' '}
        für Plenaranwesenheit. Fehlende Stimmen („no_show“) können viele legitime
        Gründe haben: Krankheit, Elternzeit, Ausschussarbeit, Dienstreisen,
        Pairing-Vereinbarungen oder andere parlamentarische Pflichten. Das sagt{' '}
        <strong>nichts</strong> über die Gesamtarbeit eines Mitglieds des Bundestages
        aus.
      </p>
      <p>
        Datenstand Abstimmungen: <strong>{fetchDate}</strong> · Quelle:{' '}
        <a
          href="https://www.abgeordnetenwatch.de/api"
          target="_blank"
          rel="noopener noreferrer"
        >
          abgeordnetenwatch.de API
        </a>{' '}
        (CC0 1.0) · Entschädigungswerte:{' '}
        <a
          href="https://www.bundestag.de"
          target="_blank"
          rel="noopener noreferrer"
        >
          Deutscher Bundestag
        </a>{' '}
        / AbgG.
      </p>
    </aside>
  );
}