import { ADOPTED_STATES } from './leistung-lib.mjs';

/** btd/21/078/2107860.pdf -> "21/7860" */
export function drucksachenFromIntro(html) {
  const out = [];
  const re = /dserver\.bundestag\.de\/btd\/(\d+)\/\d+\/(\d+)\.pdf/g;
  let m;
  while ((m = re.exec(html ?? ''))) {
    const nr = `${Number(m[1])}/${Number(m[2].slice(m[1].length))}`;
    if (!out.includes(nr)) out.push(nr);
  }
  return out;
}

const NOT_A_LAW_LABEL = /Änderungsantrag|Entschließung|\bAntrag\b|\bAnträge\b|\bEtat\b/i;

/**
 * Ordnet eine abgeordnetenwatch-Abstimmung ein:
 * Gesetz = verlinkter Gesetzentwurf mit DIP-Vorgang vom Typ Gesetzgebung und die Abstimmung ist weder
 * Änderungs-/Entschließungsantrag noch Einzelplan (Etat). Beschlossen = vom Bundestag angenommen
 * (abgeordnetenwatch) und DIP-Beratungsstand in ADOPTED_STATES.
 */
export function classifyPoll(poll, dip, overrides, taxMap) {
  const base = {
    id: poll.id,
    label: poll.label.replace(/\s+/g, ' ').trim(),
    date: poll.field_poll_date,
    accepted: Boolean(poll.field_accepted),
    url: poll.abgeordnetenwatch_url,
    kind: 'sonstiges',
    reason: '',
    vorgangId: null,
    vorgangTitel: null,
    beratungsstand: null,
    inkrafttreten: [],
    dipUrl: null,
    adopted: false,
    counted: false,
    taxDirection: null,
    tax: null,
  };
  const ov = overrides.polls?.[String(poll.id)];

  if (ov?.kind === 'gesetz') {
    base.kind = 'gesetz';
    base.reason = ov.reason;
    base.vorgangId = ov.vorgangId;
    base.vorgangTitel = ov.vorgangTitel;
    base.beratungsstand = ov.beratungsstand;
    base.dipUrl = ov.url;
  } else if (NOT_A_LAW_LABEL.test(poll.label)) {
    base.reason = 'Antrag, Änderungs- oder Entschließungsantrag oder Einzelplan, kein Gesetz';
  } else {
    let found = null;
    for (const nr of drucksachenFromIntro(poll.field_intro)) {
      const doc = dip.drucksachen[nr];
      if (!doc || doc.typ !== 'Gesetzentwurf') continue;
      for (const v of doc.vorgaenge) {
        if (v.typ !== 'Gesetzgebung') continue;
        const vorgang = dip.vorgaenge[v.id];
        if (!vorgang) continue;
        if (!found || (ADOPTED_STATES.has(vorgang.beratungsstand) && !ADOPTED_STATES.has(found.beratungsstand))) {
          found = vorgang;
        }
      }
    }
    if (found) {
      base.kind = 'gesetz';
      base.reason = 'Gesetzentwurf mit DIP-Vorgang vom Typ Gesetzgebung verlinkt';
      base.vorgangId = found.id;
      base.vorgangTitel = found.titel;
      base.beratungsstand = found.beratungsstand;
      base.inkrafttreten = found.inkrafttreten ?? [];
      base.dipUrl = found.url;
    } else {
      base.reason = 'Kein Gesetzentwurf verlinkt (Antrag, Beschlussempfehlung, Bundeswehreinsatz oder Verordnung)';
    }
  }

  if (base.kind === 'gesetz') {
    base.adopted = base.accepted && ADOPTED_STATES.has(base.beratungsstand);
    base.counted = base.adopted && !ov?.exclude;
    if (ov?.exclude) base.reason = ov.reason;
    const t = taxMap.polls?.[String(poll.id)];
    if (t && base.counted) {
      base.taxDirection = t.direction === 'relief' ? 1 : -1;
      base.tax = t;
    }
  }
  return base;
}
