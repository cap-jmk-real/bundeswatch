# Design-Audit Bundeswatch, 09.12.2026

Auftrag von Julian: Design mit Mobbin prüfen, UI und UX verbessern, Text kürzen, Weißraum verbessern, keine doppelten Infos außer wo es wirklich sinnvoll ist, sorgfältig und schlank. Nur UI und UX, die Rechenlogik und die hypothetische Kennzeichnung bleiben unverändert.

Bilder: `docs/design-audit/`. Vorher-Bilder sind oben abgeschnitten (Desktop nach 3200 px, Mobil nach 5200 px), weil die alten Seiten bis zu 54 000 px hoch waren. Die vollständigen Vorher-Bilder liegen auf der Box unter `/workspace/bundeswatch-redesign/before/`.

## Seitenhöhen (Vorher zu Nachher)

| Seite | Desktop 1440 | Mobil 390 |
|---|---|---|
| Startseite | 40 211 px zu 4 726 px | 44 874 px zu 8 535 px |
| Leistungsgehalt | 54 609 px zu 4 093 px | 55 923 px zu 9 080 px |
| Mitglied (Friedrich Merz) | 10 709 px zu 3 652 px | 17 512 px zu 4 854 px |
| Methodik | 4 030 px zu 5 616 px | 10 480 px zu 9 305 px |

Die Startseite und die Listen sind kürzer, weil die Mitgliederlisten jetzt 25 Einträge pro Seite zeigen. Die Methodik ist auf Desktop länger, weil sie eine schmalere Textspalte mit mehr Zeilenabstand hat.

## Mobbin-Referenzen

| Referenz | Übernommenes Muster |
|---|---|
| [Uniswap Explore, Token-Tabelle](https://mobbin.com/screens/0543de03-b322-4c29-9660-cfbf69158824) | Ruhige Tabelle mit Rang, Name und einer hervorgehobenen Kennzahl, Zahlen rechtsbündig mit Tabellenziffern, Filter als kleine Pills |
| [Monarch, Dashboard](https://mobbin.com/screens/8cb5010a-3f31-4ce7-99fc-9c54c194ac55) | Karten mit kleiner Beschriftung und großem Wert, viel Abstand zwischen Karten |
| [Plausible, Site-Übersicht](https://mobbin.com/screens/a874083a-c8d8-4e93-8061-44119eb4b689) | Wenige Kennzahlen pro Karte, Wert dominiert, Kontext klein darunter |
| [Revolut Analytics](https://mobbin.com/screens/9b019468-ba9a-4943-884e-70ec2479eaef) | Eine große Hauptzahl, Nebenwerte kleiner, großzügiger Weißraum |
| [Stripe, Übersicht](https://mobbin.com/screens/9bd71011-fe2b-457f-a93c-053b23c9a16b) | Karten-Raster mit einheitlichem Abstand, Erklärungen hinter einem Info-Symbol |
| [Square, Bericht](https://mobbin.com/screens/4d7d920b-4954-477b-b68b-540a481a7758) | Rangliste mit Balken und Wert, knappe Überschrift mit einem Satz Erklärung |
| [Klaviyo, Profil-Kennzahlen](https://mobbin.com/screens/5a526ec4-f548-4d0d-9410-c1d298f9d8ca) | Hervorgehobene Kennzahlen oben, Details in einer Tabelle darunter |
| [Meetup, Profil](https://mobbin.com/screens/fa71773b-df3e-4f48-a613-c5f270dd55d6) | Profilkopf mit Name und wenigen Eckdaten, Inhalt in klar getrennten Abschnitten |
| [Upwork, Statistiken](https://mobbin.com/screens/6f6619f5-d3fd-432e-8888-ab45229428fe) | Karten mit einer Kennzahl und kleinem Zusatz, Abschnitte mit Luft |
| [Searchable, Themen-Ranking](https://mobbin.com/screens/8ab863a3-4f8e-4b2a-a53a-59adc06dce37) | Rangliste mit Filtern über der Tabelle, gruppierte Zeilen |

## Global

| Problem | Lösung | Referenz |
|---|---|---|
| Kopfzeile mit langem Untertitel, drei Navigationspunkten und fetter Trennlinie | Schlanke Kopfzeile, Name plus "Satire"-Pille plus ein Satz, was es ist. Zwei Navigationspunkte (Übersicht, Leistungsgehalt), Methodik und Impressum im Fuß | Stripe, Revolut |
| Produkt nicht sofort erkennbar, Satire-Hinweis erst als großer Kasten | Name und Ein-Satz-Beschreibung im Kopf, Satire-Pille direkt am Namen | Plausible |
| Dekorative Streifen im Hintergrund | Entfernt, ruhiger Hintergrund | Monarch |
| Uneinheitliche Abstände (1 rem, 1.25 rem, 1.5 rem gemischt) | Abstands-Skala auf 4-px-Basis (4, 8, 12, 16, 24, 32, 48, 64 px) und Typo-Skala als CSS-Variablen | alle |
| Karten mit starkem Schatten | Flache Karten mit feiner Linie | Monarch, Stripe |
| Lange Hinweistexte vor jedem Inhalt | Ein Satz sichtbar, Rest hinter "Grenzen der Aussage" bzw. "Mehr zum Hinweis" | Stripe (Info-Symbol) |

## Startseite

| Problem | Lösung | Referenz |
|---|---|---|
| Fünf KPI-Karten, zwei davon wiederholen Abstimmungszahl und Entschädigung | Drei Kennzahlen: Ø Teilnahme (groß), Entschädigung heute, hypothetische Ersparnis. Abstimmungszahl und Mitgliederzahl stehen klein unter der Teilnahme | Plausible, Revolut |
| Wahlperioden-Auswahl in eigenem Kasten mit Zusatzsatz zur Abdeckung | Auswahl direkt über dem Hinweis, Zusatzsatz entfernt | Uniswap |
| Hinweis-Kasten mit drei Absätzen | Ein Satz plus aufklappbar "Grenzen der Aussage", Stand und Quellen klein darunter | Stripe |
| Kostenpauschale als eigener Abschnitt mit zwei Absätzen | Aufklappbar "Kostenpauschale ... (nicht in der Hypothese)" | Stripe |
| Fraktionsdiagramm als senkrechte Balken mit gedrehten Beschriftungen | Waagerechte Balken mit Wert am Ende, gut lesbar auch auf dem Handy | Square |
| Verteilung: zweiter Satire-Banner, lange Einleitung, Legende mit langen Texten, sechs Zeilen pro Länderkarte | Banner und Einleitung entfernt, Legende kurz, Länderkarte zeigt Median groß, Spanne und Anteil über der echten Entschädigung klein | Monarch |
| Mitgliederliste mit 630 Zeilen, sieben Spalten, konstante Ist-Entschädigung in jeder Zeile | Vier Spalten, Fraktion und Land unter dem Namen, Teilnahme mit kleinem Balken, 25 Zeilen pro Seite mit "weitere anzeigen" | Uniswap, Searchable |
| Mobil: Tabelle mit horizontalem Scrollen, Sortierung nur per Klick auf Spaltenkopf | Zeilen werden zu Karten, eigene Sortierauswahl | Klaviyo |

## Mitgliedsseite

| Problem | Lösung | Referenz |
|---|---|---|
| Wahlperioden-Kasten, langer Hinweis, dann Name, vier KPI-Karten | Zurück-Link und Wahlperiode in einer Zeile, Name und Eckdaten, Hinweis einzeilig, drei Kennzahlen mit "Heute" als kleine Vergleichszeile | Meetup, Klaviyo |
| Partei und Fraktion doppelt ("CDU/CSU · ... · Partei: CDU/CSU") | Partei nur, wenn sie von der Fraktion abweicht | |
| Leistungsgehalt: zweiter Satire-Banner, vier Karten mit langen USA/China-Zeilen | Ein Hero-Wert "Leistungsgehalt gesamt", daneben Leistungsrente und gesperrte Langzeitprämie. USA/China stehen in der Vergleichstabelle | Revolut |
| Zusammensetzung: Rechenweg in eigener Spalte mit viel Text | Rechenweg hinter "Rechnung" in der Zeile | Stripe |
| Kuchendiagramm mit Tabelle wiederholt die Zusammensetzungstabelle | Kuchendiagramm entfernt | |
| Rentenerwerb, Initiativen, Verlauf über die Jahre als lange Tabellen | Aufklappbar | |
| Liste aller Abstimmungen immer offen | Aufklappbar "Alle Abstimmungen anzeigen", auf dem Handy als Karten | |

## Leistungsgehalt

| Problem | Lösung | Referenz |
|---|---|---|
| Zwei lange Einleitungsabsätze, vier KPI-Karten mit Rechenweg | Ein Satz, drei Kennzahlen, Grundlagen hinter "Grundlagen, Zeitraum und Quellen" | Plausible |
| Fraktionsvergleich mit sieben Spalten und Erklärungstext | Sechs Spalten, "Ø gesamt" direkt neben der Fraktion, Erklärung aufklappbar | Uniswap |
| Diagramm "Ländervergleich je Fraktion" wiederholt die Fraktionstabelle | Aufklappbar | |
| Mitgliederliste mit elf Spalten und Satire-Chip unter jedem Namen | Sieben Spalten, Chip entfernt, Gesamt fett | Uniswap |

## Methodik und Impressum

Methodik: schmale Textspalte (max. 44 rem), mehr Abstand zwischen Abschnitten, kein seitliches Überlaufen mehr auf dem Handy (vorher 392 px breit bei 390 px Viewport). Impressum: gleiche Textspalte, Bindestrich statt Gedankenstrich in der Überschrift.

## Doppelte Infos, die bewusst bleiben

| Behalten | Warum |
|---|---|
| "Heute: 11 833,47 €" unter der hypothetischen Entschädigung und unter dem Leistungsgehalt auf der Mitgliedsseite, "Heute (geschätzt)" unter der Altersentschädigung | Direkter Vergleich der hypothetischen Zahl mit dem heutigen Betrag an derselben Stelle. Ohne ihn müsste man zurück zur Startseite |
| Gesamt-Zeile am Ende der Zusammensetzungstabelle | Abschluss einer Aufstellung, die sich aus Bausteinen zusammensetzt |
| "Satire"-Pille im Kopf und Satire-Hinweis auf jeder Seite, Satire-Etikett an Abschnitten mit personenbezogenen Zahlen | Ein Ausschnitt oder Screenshot muss als Satire erkennbar bleiben |

## Entfernte Doppelungen

Konstante Ist-Entschädigung in jeder Listenzeile, zweiter Satire-Banner auf Startseite und Mitgliedsseite, Kuchendiagramm, Karte "Zum Vergleich: Altersentschädigung", USA/China-Zeilen in den Karten, Abdeckungssatz unter der Wahlperiode, Satire-Chip unter jedem Namen in der Leistungsgehalt-Liste, Partei doppelt im Mitgliedskopf.

## Prüfungen

- Kein seitliches Überlaufen der Seite bei 1440, 390 und 360 px.
- Die Tabelle "Rentenerwerb Jahr für Jahr" (neun Spalten, eingeklappt) braucht auf dem Handy seitliches Wischen. Ein Hinweis "Zum Lesen aller Spalten seitlich wischen" erscheint dort nur auf dem Handy.
- Kontrast: alle Textfarbpaare mindestens 5,7:1, damit WCAG AA (4,5:1) erfüllt. Gedämpfter Text auf Hintergrund 6,1:1, Akzentrot auf Hintergrund 6,0:1, Weiß auf Akzentrot 6,5:1.
- Sichtbare Fokusrahmen, Sortierköpfe als echte Schaltflächen mit `aria-sort`.
- Keine Animationen, über denen Text liegt. Diagramm-Animationen sind aus.
- Textprüfung auf Semikolon, Gedankenstrich und Ausrufezeichen über alle fünf Seiten mit geöffneten Aufklappbereichen. In der neuen Copy nichts gefunden. Vorhandene Daten enthalten Halbgeviertstriche (Wahlperioden "2025–2029", Abstimmungstitel) und einen Semikolon im Kostenpauschale-Hinweis aus `config/compensation.json`. Nicht geändert.

## Offen für Julian

- Impressum zeigt drei Platzhalter "TODO": Anbieterkennzeichnung nach § 5 TMG (Name und Anschrift), Kontakt-E-Mail, verantwortliche Person nach § 18 Abs. 2 MStV. Diese Angaben muss Julian liefern.
- Kostenpauschale-Hinweis in `config/compensation.json` enthält ein Semikolon. Änderung nur mit Julians OK, da es Datentext ist.
