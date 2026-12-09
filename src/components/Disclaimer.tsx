import { formatDateDE } from '../lib/format';
import { Disclosure } from './Disclosure';

type Props = {
  fetchDate: string;
};

export function Disclaimer({ fetchDate }: Props) {
  return (
    <aside className="notice" role="note">
      <span className="pill">Hypothetisch</span>
      <p>
        <strong>Hypothetische Rechnung, keine amtliche Bewertung.</strong> In Wirklichkeit hängt die Entschädigung nicht
        von der Anwesenheit ab. Namentliche Abstimmungen sind nur ein unvollkommener Proxy dafür.
      </p>
      <p className="notice-meta">
        Stand {formatDateDE(fetchDate)} · Quelle:{' '}
        <a href="https://www.abgeordnetenwatch.de/api" target="_blank" rel="noopener noreferrer">
          abgeordnetenwatch.de
        </a>{' '}
        (CC0 1.0) · Entschädigung:{' '}
        <a href="https://www.bundestag.de" target="_blank" rel="noopener noreferrer">
          Deutscher Bundestag
        </a>
        , AbgG
      </p>
      <Disclosure label="Grenzen der Aussage">
        <p>
          Dieses Dashboard stellt gedankliche Rechnungen auf: Was wäre, wenn die Abgeordnetenentschädigung und die
          Altersentschädigung proportional zur Teilnahme an namentlichen Abstimmungen gezahlt würden?
        </p>
        <p>
          Fehlende Stimmen („no_show“) können viele legitime Gründe haben: Krankheit, Elternzeit, Ausschussarbeit,
          Dienstreisen, Pairing-Vereinbarungen oder andere parlamentarische Pflichten. Das sagt nichts über die
          Gesamtarbeit eines Mitglieds des Bundestages aus.
        </p>
      </Disclosure>
    </aside>
  );
}
