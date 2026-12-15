# Changelog

## [Unveröffentlicht] Reallohn-Regel im Leistungsgehalt (15.12.2026)

- In jedem Jahr, in dem die Reallöhne der Bürger steigen (Destatis-Reallohnindex gegenüber dem Vorjahr über 0 %), ist die Basis des Leistungsgehalts die volle Abgeordnetenentschädigung dieses Jahres. Dazu kommen die Boni unverändert. In Jahren ohne Reallohnsteigerung gilt das bisherige Modell mit dem Mindestlohn.
- Die Regel gilt je Kalenderjahr über die Amtszeit. Leistungsrente und Ländervergleich (USA, China) folgen den neuen Jahreswerten.
- Neue Daten `data/manual/destatis-reallohn.json` mit amtlichen Destatis-Werten 2008 bis 2025 und Quellen. Vor 2008 Datenlücke, bisheriges Modell. 2026 vorläufig (Q1 bis Q3 2026, Destatis: +1,8 %, +1,5 %, +1,3 %).
- Mitgliedsseite: Erklärung „Warum dieser Betrag?“ und Tabelle „Reallohn-Regel Jahr für Jahr“. Methodik mit Regel, Jahrestabelle und Quellen.
- Tests: `scripts/realwage-rule.test.mjs` und Fragen in Alltagssprache in `src/lib/realWageRule.test.ts`.
