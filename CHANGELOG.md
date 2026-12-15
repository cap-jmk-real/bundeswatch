# Changelog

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
