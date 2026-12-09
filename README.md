# Bundeswatch

Hypothetisches Dashboard von **Julian M. Kleber**: Es zeigt, wie die monatliche Abgeordnetenentschädigung und die Altersentschädigung aussehen *könnten*, wenn sie an der Teilnahme an **namentlichen Bundestagsabstimmungen** ausgerichtet wären. In Wirklichkeit gilt das nicht — siehe den Disclaimer auf der Website.

**Live (geplant):** [bundeswatch.d3bu7.com](https://bundeswatch.d3bu7.com)

## Methode

1. **Anwesenheits-Proxy:** Öffentliche Plenarlisten gibt es nicht. Wir nutzen [abgeordnetenwatch.de](https://www.abgeordnetenwatch.de/api) (API v2, CC0): Für die **21.** (Standard, API-Periode 161) bzw. optional die **20. Wahlperiode** (Periode 132) werten wir alle dokumentierten namentlichen Abstimmungen aus (vollständig paginiert, `pager_limit=1000`).
2. **Teilnahme:** `yes`, `no` und `abstain` gelten als **anwesend** (Stimmabgabe). `no_show` gilt als **abwesend** für diese Abstimmung.
3. **Quote:** Teilnahme = anwesende Stimmen ÷ alle erfassten Stimmen des Mandats in der Periode (MdB, die später nachrücken, haben weniger Abstimmungen).
4. **Hypothetische Entschädigung:** `11.833,47 € × Teilnahmequote` (ohne Kostenpauschale).
5. **Hypothetische Altersentschädigung:** Nach § 20 AbgG: 2,5 % der monatlichen Entschädigung je Mitgliedsjahr, maximal 65 %. **Mitgliedsjahre** werden aus Mandats-Start-/Enddaten (Fallback: Legislaturperioden aus der API) summiert. Nur die Jahre der **ausgewählten Wahlperiode** werden für die Hypothese mit der Teilnahmequote gewichtet. Vereinfachung: Es wird durchgängig die **aktuelle** Entschädigung als Bezugsgröße verwendet, nicht die historischen Beträge je Jahr.

### Entschädigungswerte (`config/compensation.json`)

| Position | Betrag | gültig ab | Quelle |
|----------|--------|-----------|--------|
| Abgeordnetenentschädigung (§ 11 AbgG) | 11.833,47 €/Monat | 01.07.2025 | [BT-Drs. 21/440](https://www.bundestag.de/dokumente/textarchiv/2025/kw24-de-abgeordnetenentschaedigung-1086824) |
| Kostenpauschale (nur Info) | 5.467,27 €/Monat | 01.07.2025 | [mitmischen.de](https://www.mitmischen.de/wissen/lexikon/a/abgeordnetenentschaedigung) |

## Leistungsgehalt

Zusätzlich gibt es das Modul **Leistungsgehalt** unter `/leistungsgehalt`: Mindestlohn als Basis, dazu beschlossene Gesetze und Steuerbilanz im eigenen Amtszeitraum (unabhängig vom Stimmverhalten), ein eigener Beitrag aus mitinitiierten Vorschlägen (Regierung und Opposition gleich), gefühlter Reallohn der Bürger (Kaufkraft, [docs/KAUFKRAFT-METHODIK.md](docs/KAUFKRAFT-METHODIK.md)), eine Langzeitprämie und eine mitwachsende Leistungsrente, jeweils mit Vergleichsspalten für USA und China. Formel, Quellen und Grenzen: [docs/METHODIK-LEISTUNGSGEHALT.md](docs/METHODIK-LEISTUNGSGEHALT.md). Alle Ansichten tragen den Hinweis „Hypothetische Rechnung mit offener Formel, keine Bewertung realer Leistung.“ Auf der Startseite zeigt ein eigener Abschnitt die Verteilung des hypothetischen Leistungsgehalts über alle Mitglieder (Histogramm im Ist-Zustand und Zeitreihe mit Median und P10 bis P90 Band) für Deutschland, USA und China, jeweils gegen die echte Entschädigung.

```bash
npm run fetch:dip      # DIP-Drucksachen (braucht DIP_API_KEY, öffentlicher Schlüssel des Bundestags)
npm run fetch:kaufkraft   # OECD, ILOSTAT, Weltbank, Basis für den gefühlten Reallohn (China: data/manual/cn-nbs.json)
```

## Daten pipeline

```bash
npm run fetch:data    # API → data/raw/ (mit fetch-Datum in manifest.json)
npm run build:data    # data/raw → public/data/site-data.json + src/data/
npm run build         # Static site → dist/
```

`fetch:data` respektiert das API-Limit (≈1 Request/Sekunde) und schreibt Roh-JSON in `data/raw/`.

Täglicher Refresh: GitHub Action [`.github/workflows/refresh-data.yml`](.github/workflows/refresh-data.yml).

## Entwicklung

```bash
npm install
npm run fetch:data
npm run dev
```

## Tests

```bash
npm test
```

Rechenlogik: `src/lib/compensation.ts`.

## Deploy

Statisches Build-Artefakt: Verzeichnis **`dist/`** (z. B. Upload zu S3, Netlify, Cloudflare Pages). SPA-Fallback: `public/_redirects`.

## Lizenz & Daten

- Code: siehe Repository-Lizenz des Betreibers.
- Abstimmungsdaten: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.de) via abgeordnetenwatch.de.

## Impressum

Platzhalter unter `/impressum` — keine erfundenen Adressdaten.