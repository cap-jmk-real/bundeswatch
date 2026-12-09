# Kaufkraft-Index für das Leistungsgehalt: Methode, Quellen und Grenzen

Stand 09.12.2026. Der Index ersetzt die Wohlstandskomponente des Leistungsgehalts. Er misst, was ein Durchschnittslohn kauft. Die Oberfläche zeigt ihn im Abschnitt Kaufkraft der Seite Leistungsgehalt.

## Methode in einfachen Worten

1. Nimm den nominalen Durchschnittslohn eines Landes je Jahr.
2. Teile ihn durch den amtlichen Gesamtindex der Verbraucherpreise. Ergebnis: amtlicher Reallohn.
3. Bilde einen Alltagspreisindex nur aus Lebensmitteln, Wohnen samt Energie und Verkehr. Die Gewichte sind die amtlichen Warenkorbanteile des Landes, auf diese drei Gruppen auf 100 Prozent hochgerechnet. Es gibt keine selbst gesetzten Gewichte.
4. Teile denselben Lohn durch den Alltagsindex. Ergebnis: gefühlter Reallohn.
5. Die Differenz beider Reihen ist die Lücke zwischen amtlicher und gefühlter Inflation.
6. Zur Anschauung wird der Lohn mit der Kaufkraftparität für private Konsumausgaben in internationale Dollar umgerechnet. Die Leistungsgehalt-Rechnung nutzt nur die Indizes.

## Formel

Für Land c, Jahr t, Basisjahr b gleich 2013:

- Lohnindex: L(t) = Lohn(t) ÷ Lohn(b) × 100
- Amtlicher Preisindex: P_amtlich(t) = CPI_gesamt(t) ÷ CPI_gesamt(b) × 100
- Alltagspreisindex: P_alltag(t) = Σ g_k × CPI_k(t) ÷ CPI_k(b) × 100, mit k aus Lebensmittel, Wohnen samt Energie, Verkehr und g_k = Gewicht_k ÷ Σ Gewicht
- Amtlicher Reallohn: R_amtlich(t) = L(t) ÷ P_amtlich(t) × 100
- Gefühlter Reallohn: R_alltag(t) = L(t) ÷ P_alltag(t) × 100
- Lohn in Kaufkraftparität: Lohn(t) ÷ PPP(t), je Monat durch 12

Im Leistungsgehalt ist der Wohlstandszuwachs R_alltag(Endjahr) ÷ R_alltag(Eintrittsjahr) − 1, mit Beteiligungsquote 1,0. Dieselbe Reihe schreibt Langzeitprämie und Rente fort. Eintrittsjahre vor 2013 werden auf 2013 gesetzt. Die Reihe endet 2024, dem letzten Jahr, das für alle drei Länder vorliegt. Für die Hauptzahl Deutschland und die Vergleichsspalte Deutschland gilt dieselbe Reihe, einen Reihenwechsel gibt es nicht.

## Quellen und Abdeckung (abgerufen am 09.12.2026)

| Baustein | Deutschland und USA | China |
|---|---|---|
| Durchschnittslohn nominal | OECD, Average annual wages, DSD_EARNINGS@AV_AN_WAGE, 2012 bis 2025, Vollzeitäquivalent, brutto | China Statistical Yearbook, städtische nicht private Einheiten, 2013 bis 2024 (Tabelle 4-11 der Ausgabe 2016 für 2013 und 2014, Tabelle 4-9 der Ausgabe 2025 ab 2015) |
| Gesamtpreisindex | OECD, DSD_PRICES@DF_PRICES_ALL, Jahresindex, DE 2012 bis 2025, USA 2012 bis 2024 | Jahrbuch Tabelle 5-1 (Ausgabe 2025), Vorjahr gleich 100, zu einer Kette gesetzt |
| Gruppenindizes (Lebensmittel CP01, Wohnen samt Energie CP04, Verkehr CP07) | OECD, gleiche Quelle | Jahrbuch Tabelle 5-3 der Ausgaben 2014 bis 2025, Gruppen Lebensmittel, Wohnen, Verkehr und Kommunikation, Spalte Gesamtchina |
| Gewichte | ILOSTAT DF_CPI_NWGT_COI_RT, jüngstes Jahr mit allen drei Gruppen (DE 2025, USA 2023) | Ersatz, siehe unten (Konsumausgaben 2024, Tabelle 6-21 der Ausgabe 2025) |
| Kaufkraftparität | Weltbank PA.NUS.PRVT.PP, 2012 bis 2025 | gleiche Quelle |

Der Abruf für Deutschland und USA läuft mit `npm run fetch:kaufkraft` und landet in `data/raw/kaufkraft/kaufkraft-raw.json` mit Quell-URL, Lizenz und Abrufdatum. China liegt als Handübernahme in `data/manual/cn-nbs.json`. Jeder Wert trägt Ausgabe, Tabelle, Adresse (https://www.stats.gov.cn/sj/ndsj/), Abrufdatum und die Art des Lesens. Die Tabellen sind Bilder, die Werte wurden doppelt gelesen (Texterkennung und Sichtprüfung). Die Kopfzeile der Gesamtindizes stimmt in allen Jahren mit Tabelle 5-1 überein. Die Tabelle 5-3 der Ausgabe 2014 gibt es zusätzlich als Excel, daraus stammen die 2013-Werte mit voller Genauigkeit.

## Ersatzgewichte für China

Das Jahrbuch veröffentlicht keine Warenkorbgewichte der Verbraucherpreise. Ersatz sind die Anteile an den durchschnittlichen Konsumausgaben je Einwohner 2024 (Haushaltsbefragung, Tabelle 6-21): Lebensmittel mit Tabak und Alkohol 8.411 Yuan, Wohnen 6.263 Yuan, Verkehr und Kommunikation 3.976 Yuan. Daraus ergeben sich nach Hochrechnung auf die drei Gruppen 45,1 Prozent, 33,6 Prozent und 21,3 Prozent. Der Preisindex für Lebensmittel (Zeile Lebensmittel) umfasst Tabak und Alkohol nicht, das Gewicht schon. Das ist eine Näherung.

## Gliederungsbruch 2016 in den chinesischen Preisgruppen

Die Gruppen wurden mit der Ausgabe 2017 (Daten 2016) neu gegliedert, die Gruppe Lebensmittel heißt seitdem Lebensmittel, Tabak und Alkohol. Es werden Zeilen genutzt, die in beiden Gliederungen gleich heißen: Lebensmittel, Wohnen und Verkehr (und Kommunikation). Ein Bruch bleibt trotzdem möglich, vor allem bei Wohnen.

## Unterschiedliche Lohnbegriffe

- Deutschland und USA: Durchschnittslohn der OECD, Vollzeitäquivalent, brutto, aus den Volkswirtschaftlichen Gesamtrechnungen.
- China: Durchschnittslohn der Beschäftigten in städtischen nicht privaten Einheiten. Private Betriebe, ländliche und informelle Arbeit sind nicht enthalten. Die Tabelle 4-11 (Ausgabe 2016) heißt noch städtische Einheiten, der Wert 2015 ist in beiden Ausgaben gleich (62.029).

Die Niveaus der Löhne und der Kaufkraftparität sind deshalb nicht streng vergleichbar. Wachstumsraten und Indizes sind besser vergleichbar. Nettolöhne nach Steuern liegen für China nicht offen vor und werden nicht genutzt. Median statt Durchschnitt ist nicht möglich, weil offene Medianreihen in gleicher Abgrenzung für alle drei Länder fehlen.

## Lücken füllen (Interpolation)

Innere Lücken einer Reihe werden mit konstanter Jahresrate zwischen dem letzten früheren und dem nächsten späteren echten Wert gefüllt: Wert(t) = früher × (später ÷ früher) hoch (t − Jahr früher) ÷ n, mit n gleich dem Abstand der beiden echten Jahre. Es gilt für alle Reihen, auch für China und die Gruppenindizes. Lücken am Anfang oder am Ende bleiben leer, es wird nicht extrapoliert. Fehlt eine Vorjahresrate bei China, endet die Kette an dieser Stelle.

Jeder gefüllte Wert ist markiert: in den Daten (`interpolated` mit Methode, beiden Ankerwerten, Ankerjahren und Jahresrate), im Diagramm als hohler Punkt, in der Jahrestabelle als kursive Zeile mit Kreis und im Tooltip. Aktuell wurde kein Wert interpoliert. Die Daten für 2013 bis 2024 sind in allen drei Ländern vollständig.

## Ergebnis 2013 bis 2024

| Land | Reallohn amtlich | Reallohn gefühlt | Lohn je Monat in Kaufkraftparität 2024 |
|---|---|---|---|
| Deutschland | +11,3 % | +9,0 % | 6.233 Int.-$ |
| USA | +11,0 % | +8,4 % | 6.946 Int.-$ |
| China | +102,1 % | +101,7 % | 2.913 Int.-$ |

In Deutschland stiegen Lebensmittelpreise 2013 bis 2024 um 47,8 Prozent, die Gesamtpreise um 27,6 Prozent. In China liegt der Alltagsindex nahe am Gesamtindex, die Lücke ist klein. Der chinesische Zuwachs ist hoch, weil der Durchschnittslohn dort von niedrigem Niveau aus schnell wuchs.

## Prüfung

- `scripts/kaufkraft-lib.test.mjs` prüft Interpolation, Kettung, Handrechnung und die echten Daten (Abdeckung, keine Lücken in China, Kettung der Jahresraten).
- `scripts/verify-leistung.py` rechnet die Reihen und das Leistungsgehalt unabhängig vom JavaScript-Kern nach.

## Offene Grenzen

- Die Gewichte sind je Land ein fester Satz des jüngsten Jahres, nicht jährlich gekettet.
- Mieten stecken nur in der Gruppe Wohnen. Ein getrennter Mietindex für China fehlt.
- Die USA enden bei den Preisgruppen 2024.
