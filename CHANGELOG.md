# Changelog

## [Unveröffentlicht] Erklärung Jahresscore statt Reallohn (27.12.2026)

- „Warum dieser Betrag?“ und Länder-Erklärungen nutzen `score` für den Jahresscore, nicht `realPct` aus dem Reallohn-Indikator. USA- und CN-Zeilen in der Timeline speichern den Score.

## [Unveröffentlicht] Texte zum sechs-Indikatoren-Modell (27.12.2026)

- Leistungsgehalt-Übersicht: Überschrift, Grundlagen-Text und Karte „Untergrenze: Mindestlohn“ passen zur Jahresbasis nach Score.
- Mitgliedsseite, Diagramme, Übersicht und Methodik beschreiben Leistungsindex I, Jahresscore und variable Jahresbasis statt Reallohn-Regel.
- Erklärung bei Score-Lücke ohne Widerspruch, Formelspalte „Score für die Basis“, getrennte Basis-Hinweise je Land.

## [Unveröffentlicht] Methodik, Mobil und Deutschland 2024 (27.12.2026)

- Methodik und Diagramme beschreiben Leistungsindex I, Jahresscore und Mindestlohn bei S ≤ 0. Formelblock mit Langzeitprämie D und gestapelter Wertetabelle auf Mobil.
- Basis-Hinweis je Land mit dem Jahr des letzten gültigen Scores, zum Beispiel USA 2026 nach Score 2024.
- Deutschland 2024: Arbeitslosigkeit und Lebenserwartung über Weltbank 2023 bis 2024, wenn Destatis kein Vorjahr liefert. 2025 nur Destatis. Tests und zitierte Reihen in den Daten.

## [Unveröffentlicht] Review-Fixes Leistungsindex (27.12.2026)

- Destatis-BIP PM 017/26, Lebenserwartung PM 266/25 und PM 236/26, nur quellenkonsistente Jahresveränderungen bei Arbeitslosigkeit und Lebenserwartung.
- PISA 2025 USA und China, China-Bildung nur ab 2018 für dieselben vier Regionen.
- Basis folgt letztem gültigen Jahresscore bei Datenlücke im Stichtagsjahr, Alltagsaufschlag 2025 aus Rohdaten.
- Texte, Release Notes, Methodik, mobile Indikatortabelle, ungenutzte Weltbank-Rohdateien entfernt.

## [Unveröffentlicht] Leistungsgehalt mit sechs Indikatoren und Leistungsindex (27.12.2026)

- Basis, Wohlstandsbonus W, Langzeitprämie D und Leistungsrente nutzen einen Jahresscore S aus sechs gleich gewichteten Indikatoren: Reallöhne, Wirtschaftswachstum, Bildung (PISA), Arbeitslosigkeit (ILO), Lebenserwartung und Lebenshaltungskosten (nur Alltagsaufschlag). Index I startet 2013 bei 100. Liegt S über 0, gilt die volle Entschädigung, sonst der Mindestlohn.
- USA und China rechnen mit eigenen Reihen. China-Bildung nur Peking, Shanghai, Jiangsu und Zhejiang (PISA).
- Neue Skripte `scripts/leistungsindex-lib.mjs`, `scripts/build-leistungsindex-data.mjs`, Tests `scripts/leistungsindex.test.mjs`. Daten: `data/manual/pisa-scores.json`, `data/manual/de-leistungsindikatoren.json`, `data/raw/worldbank/`.
- Formel und Jahresscore-Tabelle auf der Methodikseite, Formelblock auf Mitgliedsseiten. Frühere Reallohn-Formel eingeklappt.
- Baut auf dem offenen Ländervergleich und Formelblock von PR #8 auf.

## [Unveröffentlicht] Ländervergleich mit eigener Reallohn-Regel und sichtbare Formel (15.12.2026)

- Die Vergleichsspalten USA und China nutzen jetzt die reale Lohnveränderung ihres eigenen Landes statt der deutschen Destatis-Werte. USA: realer Stundenverdienst aller Beschäftigten (BLS, CES0500000013). China: reale Lohnveränderung der städtischen nicht privaten Einheiten (NBS). In Jahren mit Steigerung über 0 % gilt die volle Entschädigung plus Boni, sonst das Mindestlohn-Modell. Wohlstand und Fortschreibung folgen weiter dem Land.
- Neue Daten `data/manual/us-bls-reallohn.json` und `data/manual/cn-nbs-reallohn.json` mit Quellen und Abrufdatum. Lücken: USA 2025 (Oktober fehlt), China vor 2014 und 2026. USA 2026 vorläufig.
- Die Formel des Leistungsgehalts steht sichtbar auf jeder Mitgliedsseite neben „Warum dieser Betrag?“ und in der Methodik, mit Erklärung jeder Variablen und den eingesetzten Werten für Deutschland, USA und China.
- Tests: `scripts/country-realwage.test.mjs` und Fragen in Alltagssprache in `src/lib/countryRule.test.ts`.

## Reallohn-Regel im Leistungsgehalt (15.12.2026, live)

- In jedem Jahr, in dem die Reallöhne der Bürger steigen (Destatis-Reallohnindex gegenüber dem Vorjahr über 0 %), ist die Basis des Leistungsgehalts die volle Abgeordnetenentschädigung dieses Jahres. Dazu kommen die Boni unverändert. In Jahren ohne Reallohnsteigerung gilt das bisherige Modell mit dem Mindestlohn.
- Die Regel gilt je Kalenderjahr über die Amtszeit. Leistungsrente und Ländervergleich (USA, China) folgen den neuen Jahreswerten.
- Neue Daten `data/manual/destatis-reallohn.json` mit amtlichen Destatis-Werten 2008 bis 2025 und Quellen. Vor 2008 Datenlücke, bisheriges Modell. 2026 vorläufig (Q1 bis Q3 2026, Destatis: +1,8 %, +1,5 %, +1,3 %).
- Mitgliedsseite: Erklärung „Warum dieser Betrag?“ und Tabelle „Reallohn-Regel Jahr für Jahr“. Methodik mit Regel, Jahrestabelle und Quellen.
- Tests: `scripts/realwage-rule.test.mjs` und Fragen in Alltagssprache in `src/lib/realWageRule.test.ts`.
