import { useEffect } from 'react';

export const SATIRE_TEXT =
  'Satire. Hypothetische Rechnung mit offener Formel, keine Bewertung realer Leistung.';

/** Auffälliger Hinweis am Seitenanfang der Leistungsgehalt-Ansichten. */
export function SatireBanner() {
  return (
    <aside className="satire-banner" role="note" aria-label="Satirehinweis">
      <span className="satire-badge">Satire</span>
      <p>
        <strong>{SATIRE_TEXT}</strong> Alle Beträge sind ein Gedankenspiel mit
        öffentlichen Daten und frei gewählten Gewichten. Sie sagen nichts über
        die tatsächliche Arbeit einer Abgeordneten oder eines Abgeordneten aus
        und haben keine rechtliche Wirkung.
      </p>
    </aside>
  );
}

/** Kleines Etikett für jede personenbezogene Zahl, damit auch Ausschnitte als Satire erkennbar sind. */
export function SatireTag({ short = false }: { short?: boolean }) {
  return (
    <span
      className="satire-tag"
      title={SATIRE_TEXT}
      aria-label={SATIRE_TEXT}
    >
      {short ? 'Satire' : 'Satire, hypothetisch'}
    </span>
  );
}

/** Setzt Titel und Beschreibung im Browser, solange die Seite angezeigt wird. */
export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    const prevTitle = document.title;
    const desc = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');
    const prevDesc = desc?.getAttribute('content') ?? null;
    const prevOgTitle = ogTitle?.getAttribute('content') ?? null;
    const prevOgDesc = ogDesc?.getAttribute('content') ?? null;
    document.title = title;
    desc?.setAttribute('content', description);
    ogTitle?.setAttribute('content', title);
    ogDesc?.setAttribute('content', description);
    return () => {
      document.title = prevTitle;
      if (prevDesc !== null) desc?.setAttribute('content', prevDesc);
      if (prevOgTitle !== null) ogTitle?.setAttribute('content', prevOgTitle);
      if (prevOgDesc !== null) ogDesc?.setAttribute('content', prevOgDesc);
    };
  }, [title, description]);
}
