# Methodik: Leistungsgehalt

**Hypothetische Rechnung mit offener Formel, keine Bewertung realer Leistung.**

Das Leistungsgehalt ist ein Gedankenspiel von Julian M. Kleber. Es fragt: Was wäre, wenn das Gehalt von Bundestagsabgeordneten beim Mindestlohn beginnt und danach nach Ergebnissen im eigenen Amtszeitraum, nach dem eigenen Beitrag und nach dem realen Einkommen der Bürger wächst? Es ist keine wissenschaftliche Methode, keine Bewertung realer Arbeit und hat keine rechtliche Wirkung. Die bisherige Anwesenheits-Ansicht bleibt unverändert.

Alle Gewichte stehen in `config/leistungsgehalt.json` und sind freie Setzungen. Der Rechenkern ist `scripts/leistung-lib.mjs`, die Tests liegen in `scripts/leistung-lib.test.mjs`.

Grundsatz: Es geht immer um den Zeitraum. Das Stimmverhalten bei namentlichen Abstimmungen fließt nicht ein, denn auch die Opposition kann Gesetze mitgestalten. Der Ergebnis-Teil gilt für alle, die im selben Zeitraum im Bundestag saßen, anteilig nach Monaten im Amt. Der persönliche Teil zählt eigene Initiativen von Regierung und Opposition gleich.

## Überblick der Formel

```
B  = Mindestlohn je Stunde × 40 Wochenstunden × 52 Wochen ÷ 12

Gesetzesfaktor   = Σ (Gesetze im Jahr y × Amtsanteil von y) ÷ (Gesetze je Jahr × 4 Bezugsjahre)
Steuerbilanz     = Σ (Richtung × Amtsanteil) ÷ Σ (Steuergesetze × Amtsanteil)    Richtung +1 Entlastung, −1 Erhöhung
Beitragsanteil   = ln(1 + eigene Punkte) ÷ ln(1 + Median der Punkte aller Mitglieder mit Beitrag)

L  = B × 0,3 × Gesetzesfaktor
T  = B × 0,2 × Steuerbilanz
C  = B × 0,5 × Beitragsanteil
W  = B × 1,0 × (gefühlter Reallohn im letzten Datenjahr ÷ gefühlter Reallohn im Eintrittsjahr − 1)

Basis(Jahr)            = echte Entschädigung des Jahres bei Reallohnindex > 0, sonst B (siehe Reallohn-Regel)
Leistungsgehalt sofort = Basis(Jahr) + 0,5 × (L + T + C) + W
Langzeitprämie D       = Σ je Ereignis: 0,5 × Anteil an L, T oder C × Reife × Fortschreibung
Gesamt                 = sofort + D (gereift)
```

Die Gewichte 0,3 (Gesetze), 0,2 (Steuern) und 0,5 (Beitrag) sowie die Multiplikatoren ×2 (angenommen) und ×3 (angenommen aus der Opposition) sind normative Setzungen des Projekts und stehen zur Prüfung offen.

## Reallohn-Regel: volle Entschädigung in Jahren mit steigenden Reallöhnen

Seit dem 15.12.2026 (Wunsch von Julian M. Kleber) gilt eine Regel je Kalenderjahr:

- Steigen die Reallöhne der Bürger in einem Jahr, das heißt, die Veränderung des Destatis-Reallohnindex gegenüber dem Vorjahr ist größer als 0 %, dann ist die Basis dieses Jahres die volle Abgeordnetenentschädigung dieses Jahres (Jahresdurchschnitt der gültigen Stufen). Dazu kommen die Boni unverändert: Gesetze, Steuerbilanz, eigener Beitrag, Wohlstand der Bürger und die gereifte Langzeitprämie. Die Boni bleiben Anteile des Mindestlohns B.
- In Jahren ohne Reallohnsteigerung, auch bei genau 0,0 %, gilt das bisherige Modell mit dem Mindestlohn als Basis.
- Die Regel wird für jedes Jahr der Amtszeit einzeln angewendet. Die Leistungsrente nutzt für jedes Jahr dieselbe Basis im Kern dieses Jahres. Der Ländervergleich mit den USA und China nutzt dieselbe Regel mit den Daten des jeweiligen Landes, nur Wohlstand und Fortschreibung folgen dem jeweiligen Land.

```
Basis(Jahr) = echte Entschädigung(Jahr),  wenn Reallohnindex(Jahr) > 0
Basis(Jahr) = Mindestlohn B,             sonst
Leistungsgehalt(Jahr) = Basis(Jahr) + Boni(Jahr)
```

Datenlücken und vorläufige Werte:

- Vor 2008 veröffentlicht Destatis keine Veränderung des Reallohnindex (die Reihe beginnt 2007). Diese Jahre sind als Datenlücke markiert und bleiben beim bisherigen Modell.
- Für 2026 gibt es noch keinen Jahreswert. Vorläufig gelten die Quartale Q1 bis Q3 2026 mit +1,8 %, +1,5 % und +1,3 % gegenüber dem Vorjahresquartal, alle über 0 %. Deshalb greift die Regel 2026, gekennzeichnet als vorläufig (Q1 bis Q3 2026, Destatis).
- Ist für ein Jahr mit steigenden Reallöhnen keine Entschädigung hinterlegt, bleibt es beim bisherigen Modell und das Jahr wird als Lücke markiert. Die Entschädigungsreihe beginnt 2001.

| Jahr | Reallohnindex | Nominallohnindex | Verbraucherpreise | Basis |
|---|---|---|---|---|
| 2008 | +0,3 % | +2,9 % | +2,6 % | volle Entschädigung |
| 2009 | −0,2 % | +0,1 % | +0,3 % | Mindestlohn |
| 2010 | +1,5 % | +2,6 % | +1,0 % | volle Entschädigung |
| 2011 | +1,2 % | +3,3 % | +2,2 % | volle Entschädigung |
| 2012 | +0,6 % | +2,6 % | +1,9 % | volle Entschädigung |
| 2013 | −0,1 % | +1,4 % | +1,5 % | Mindestlohn |
| 2014 | +1,7 % | +2,7 % | +1,0 % | volle Entschädigung |
| 2015 | +2,3 % | +2,8 % | +0,5 % | volle Entschädigung |
| 2016 | +1,8 % | +2,3 % | +0,5 % | volle Entschädigung |
| 2017 | +1,0 % | +2,5 % | +1,5 % | volle Entschädigung |
| 2018 | +1,3 % | +3,1 % | +1,8 % | volle Entschädigung |
| 2019 | +1,2 % | +2,6 % | +1,4 % | volle Entschädigung |
| 2020 | −1,3 % | −0,7 % | +0,5 % | Mindestlohn |
| 2021 | ±0,0 % | +3,1 % | +3,1 % | Mindestlohn |
| 2022 | −4,1 % | +2,5 % | +6,9 % | Mindestlohn |
| 2023 | +0,2 % | +6,0 % | +5,9 % | volle Entschädigung |
| 2024 | +2,9 % | +5,3 % | +2,2 % | volle Entschädigung |
| 2025 | +1,9 % | +4,2 % | +2,2 % | volle Entschädigung |
| 2026 | Quartale +1,8 / +1,5 / +1,3 % (vorläufig) | | | volle Entschädigung, vorläufig |

Quellen (Handübernahme in `data/manual/destatis-reallohn.json`, abgerufen am 15.12.2026):

- Destatis, Entwicklung der Reallöhne, der Nominallöhne und der Verbraucherpreise nach Jahren, Daten zur Pressemitteilung Nr. 068 vom 27.02.2026 (Basis 2025 = 100), Jahre 2015 bis 2025: https://www.destatis.de/DE/Presse/Pressemitteilungen/Grafiken/Verdienste/2026/_Interaktiv/20260227-real-nominallohnindex.html?showChartData=1
- Destatis, Pressemitteilung Nr. 068 vom 27.02.2026, Reallöhne im Jahr 2025 um 1,9 % gestiegen: https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/02/PD26_068_62321.html
- Destatis, Entwicklung der Reallöhne, Nominallöhne und der Verbraucherpreise im Jahresdurchschnitt (Stand 26.02.2025), Jahre 2008 bis 2014: https://www.destatis.de/DE/Themen/Arbeit/Verdienste/Realloehne-Nominalloehne/Tabellen/reallohnentwicklung-jahre.html
- Destatis, Real- und Nominallohnindex nach Quartalen, Daten zur Pressemitteilung Nr. 411 vom 26.11.2026, Quartale 2026: https://www.destatis.de/DE/Presse/Pressemitteilungen/Grafiken/Verdienste/2026/_Interaktiv/20261126-real-nominallohnindex-quartal.html?showChartData=1
- Destatis, GENESIS-Online, Statistik 62361, Tabelle 62361-0020: https://genesis.destatis.de/datenbank/online/statistic/62361/table/62361-0020
- Abgeordnetenentschädigung je Jahr: `config/compensation-history.json` mit den dort genannten Quellen (Bundestag, Datenhandbuch Kapitel 17.2).

Tests zur Regel: `scripts/realwage-rule.test.mjs`, Fragen in Alltagssprache wie „Was verdient X im Jahr 2022 und warum?“: `src/lib/realWageRule.test.ts`.

### Ländervergleich: eigene Reallohn-Regel für USA und China

Seit dieser Änderung nutzt jede Vergleichsspalte die reale Lohnveränderung ihres eigenen Landes. Ist sie in einem Jahr größer als 0 %, ist die Basis die volle Abgeordnetenentschädigung dieses Jahres plus Boni, sonst gilt das Mindestlohn-Modell. Die volle Entschädigung ist auch im Vergleich die deutsche Abgeordnetenentschädigung. Wohlstand W und die Fortschreibung von Langzeitprämie und Rente folgen wie bisher dem gefühlten Reallohn des Landes.

- USA: realer durchschnittlicher Stundenverdienst aller Beschäftigten, privatwirtschaftlich (BLS, CES0500000013), bereits mit dem CPI-U preisbereinigt. Der Jahreswert ist der Mittelwert der zwölf Monatswerte, die Veränderung vergleicht ihn mit dem Vorjahr. Gewählt, weil es die amtliche reale Verdienstreihe des BLS ist und die Wochenverdienste zusätzlich die Arbeitszeit enthalten. Daten: `data/manual/us-bls-reallohn.json`.
- China: reale Veränderung des Durchschnittslohns der Beschäftigten in städtischen nicht privaten Einheiten (NBS, 城镇非私营单位就业人员年平均工资). Wo das NBS die reale Veränderung selbst veröffentlicht (2019, 2020, 2021, 2022, 2023, 2025), gilt dieser Wert. Für 2014 bis 2018 und 2024 wird sie aus amtlichem Nominallohn und amtlichem VPI berechnet und so gekennzeichnet. Daten: `data/manual/cn-nbs-reallohn.json`.

Lücken: USA 2025 (Oktober 2025 fehlt wegen der Haushaltssperre, kein Jahresdurchschnitt). China vor 2014 und 2026. USA vor 2008 wird nicht gebraucht, die Reihe beginnt 2007. Lücken bleiben beim Mindestlohn-Modell. 2026 USA ist vorläufig (Januar bis November 2026 ohne Oktober, BLS), Veränderung −0,01 %, also keine Steigerung.

| Jahr | USA real | China real | Basis USA | Basis China |
|---|---|---|---|---|
| 2008 | −0,6 % | keine Daten | Mindestlohn | Mindestlohn |
| 2009 | +3,1 % | keine Daten | volle Entschädigung | Mindestlohn |
| 2010 | +0,2 % | keine Daten | volle Entschädigung | Mindestlohn |
| 2011 | −1,1 % | keine Daten | Mindestlohn | Mindestlohn |
| 2012 | −0,2 % | keine Daten | Mindestlohn | Mindestlohn |
| 2013 | +0,7 % | keine Daten | volle Entschädigung | Mindestlohn |
| 2014 | +0,4 % | +7,33 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2015 | +2,1 % | +8,54 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2016 | +1,3 % | +6,80 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2017 | +0,4 % | +8,26 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2018 | +0,6 % | +8,61 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2019 | +1,5 % | +6,8 % | volle Entschädigung | volle Entschädigung |
| 2020 | +3,6 % | +5,2 % | volle Entschädigung | volle Entschädigung |
| 2021 | −0,4 % | +8,6 % | Mindestlohn | volle Entschädigung |
| 2022 | −2,5 % | +4,6 % | Mindestlohn | volle Entschädigung |
| 2023 | +0,4 % | +5,5 % | volle Entschädigung | volle Entschädigung |
| 2024 | +1,0 % | +2,62 % (berechnet) | volle Entschädigung | volle Entschädigung |
| 2025 | keine Daten (Oktober fehlt) | +4,2 % | Mindestlohn | volle Entschädigung |
| 2026 | −0,01 % (vorläufig) | keine Daten | Mindestlohn | Mindestlohn |

Quellen, abgerufen am 15.12.2026:

- BLS Public Data API v2, Serie CES0500000013: https://api.bls.gov/publicAPI/v2/timeseries/data/CES0500000013
- BLS, Real Earnings: https://www.bls.gov/news.release/realer.toc.htm
- NBS, 2025年城镇单位就业人员年平均工资情况: https://www.stats.gov.cn/sj/zxfb/202605/t20260515_1963707.html
- NBS, 2024年城镇单位就业人员年平均工资情况: https://www.stats.gov.cn/zwfwck/sjfb/202505/t20250516_1959826.html
- NBS, Löhne 2023, 2022, 2021, 2020, 2019: siehe `data/manual/cn-nbs-reallohn.json`
- NBS, China Statistical Yearbook: https://www.stats.gov.cn/sj/ndsj/

## Basis: Mindestlohn

Der gesetzliche Mindestlohn beträgt 13,90 € je Stunde seit 01.01.2026 und 14,60 € je Stunde ab 01.01.2027 (Fünfte Mindestlohnanpassungsverordnung, BGBl. 2025 I Nr. 268).

- https://www.gesetze-im-internet.de/milov5/BJNR10C0A0025.html
- https://www.bmas.de/DE/Arbeit/Arbeitsrecht/Mindestlohn/Informationen-zum-Mindestlohn/informationen-zum-mindestlohn-deutsch.html

Monatswert als Vollzeitäquivalent: 40 × 52 ÷ 12 = 173,33 Stunden. Das ergibt 2.409,33 € im Monat (13,90 €) und ab 2027 2.530,67 € (14,60 €). Der Datenaufbau wählt den Satz nach dem Stichtag der Daten, der Wechsel zum 01.01.2027 passiert automatisch. Derselbe Stundenfaktor liegt der Geringfügigkeitsgrenze nach § 8 Abs. 1a SGB IV zugrunde (Mindestlohn × 130 ÷ 3 für 10 Wochenstunden).

## Ergebnis im Zeitraum: Gesetze

Datenbasis sind die namentlichen Abstimmungen der 20. und 21. Wahlperiode von abgeordnetenwatch.de (CC0). Für jede Abstimmung werden die verlinkten Drucksachen im DIP-API des Bundestags (`search.dip.bundestag.de`) nachgeschlagen (`npm run fetch:dip`, Ergebnis in `data/raw/dip/`). Die Abstimmungen dienen nur dazu, beschlossene Gesetze mit Datum zu erfassen. Wie ein Mitglied abgestimmt hat, geht nicht in die Rechnung ein.

Eine Abstimmung zählt als Gesetz, wenn

1. eine verlinkte Drucksache vom Typ Gesetzentwurf zu einem DIP-Vorgang vom Typ Gesetzgebung gehört,
2. die Bezeichnung weder auf Änderungsantrag, Entschließungsantrag, Antrag noch Etat (Einzelplan) hinweist und
3. keine manuelle Korrektur in `config/poll-overrides.json` etwas anderes sagt.

Sie zählt als beschlossen, wenn abgeordnetenwatch sie als angenommen führt und der DIP-Beratungsstand verkündet, verabschiedet, im Vermittlungsverfahren, Zustimmung des Bundesrates versagt oder abgeschlossen lautet. Mehrere Abstimmungen zum selben DIP-Vorgang zählen einmal.

Der Gesetzesfaktor eines Mitglieds ist die zeitanteilige Zahl beschlossener Gesetze in den Kalenderjahren seines Amtes (Gewicht je Jahr = Anteil des Jahres, in dem es im Amt war), geteilt durch die durchschnittliche Zahl beschlossener Gesetze je Jahr im erfassten Zeitraum mal vier Bezugsjahre. Ein Mitglied, das vier volle Jahre bei durchschnittlicher Gesetzgebung im Amt war, erreicht etwa den Faktor 1. Der Faktor ist nicht gedeckelt.

Dasselbe gilt für alle, die in diesem Zeitraum im Bundestag saßen, unabhängig von Fraktion, Regierung oder Opposition. Nicht gezählt werden zum Beispiel Bundeswehrmandate, Anträge, abgelehnte Gesetzentwürfe und die Einzelpläne des Haushalts.

## Ergebnis im Zeitraum: Steuern

Maßgeblich ist der Abschnitt D (Haushaltsausgaben ohne Erfüllungsaufwand) des Gesetzentwurfs. Weist er Steuermindereinnahmen aus, ist das Gesetz eine Steuerentlastung (+1), bei Steuermehreinnahmen eine Steuererhöhung (−1). Die Zuordnung steht mit Drucksache, Steuerart, Wirkung und Quelle in `config/tax-classification.json`. Abgaben, Umlagen, Beiträge und CO2-Preise zählen nicht als Steuern.

Die Steuerbilanz ist der zeitanteilige Durchschnitt der Richtungen aller erfassten Steuergesetze im Amtszeitraum, ohne Stimmverhalten. War im Amtszeitraum kein Steuergesetz erfasst, ist die Bilanz 0.

Eingeordnet sind aktuell fünf beschlossene Gesetze, alle sind Entlastungen:

| Abstimmung | Gesetz | Wirkung laut Drucksache |
|------------|--------|--------------------------|
| 4831 | Inflationsausgleichsgesetz (20/3496) | −18.525 Mio. € bei voller Jahreswirkung |
| 4877 | Jahressteuergesetz 2022 (20/3879) | −5.605 Mio. € bei voller Jahreswirkung |
| 5421 | Wachstumschancengesetz, Vermittlungsergebnis (20/8628) | −7.035 Mio. € im ursprünglichen Entwurf |
| 6495 | 2. Energiesteuersenkungsgesetz (21/5321) | −1.610 Mio. € im Jahr 2026 |
| 6682 | Tankrabatt in der VSAAG (21/8157, S. 430) | −2.485 Mio. € im Jahr 2026 |

Die Höhe wird angezeigt, aber nicht gewichtet. Eine beschlossene Steuererhöhung gibt es in den erfassten namentlichen Abstimmungen nicht. Die Zuckersteuer ab 2028 steckt im Haushaltsbegleitgesetz 2027, über das nicht namentlich abgestimmt wurde. Das Haushaltsgesetz 2027 selbst ist kein Steuergesetz. Beim Wachstumschancengesetz weicht das beschlossene Vermittlungsergebnis vom Entwurf ab, die Richtung (Minderreinnahme) bleibt.

## Eigener Beitrag

Zählt Initiativen, die ein Mitglied laut DIP persönlich mitinitiiert hat (DIP-Aktivitäten vom Typ Initiative, abgerufen mit `scripts/fetch-initiatives.py`, verarbeitet mit `scripts/build-contributions.mjs`). Regierung und Opposition werden gleich behandelt:

| Art | Punkte |
|-----|--------|
| Gesetzentwurf | 3 |
| Änderungsantrag | 2 |
| Antrag | 1 |

- Wurde die Initiative angenommen, zählen die Punkte ×2. Angenommen heißt: Der DIP-Vorgang hat den Typ Gesetzgebung (bei Gesetzentwürfen) oder Antrag (bei Anträgen) und den Beratungsstand verkündet, verabschiedet, angenommen, im Vermittlungsverfahren, Zustimmung versagt, Vermittlungsausschuss nicht angerufen oder abgeschlossen. Ein Änderungsantrag zählt nie als angenommen, weil er am Vorgang des geänderten Gesetzes hängt und dessen Status nichts über den Änderungsantrag selbst sagt.
- Wurde eine Initiative einer Oppositionsfraktion angenommen, zählen die Punkte ×3 statt ×2. Das würdigt, dass auch die Opposition Gesetze und Beschlüsse prägen kann.
- Regierungsfraktionen je Wahlperiode: 20. WP SPD, BÜNDNIS 90/DIE GRÜNEN, FDP, 21. WP CDU/CSU, SPD (`governmentFactions` in `config/leistungsgehalt.json`). Alle anderen Fraktionen und Gruppen zählen als Opposition. Eine Initiative gilt als Oppositionsinitiative, wenn alle genannten Fraktionsurheber Opposition sind.
- Beitragsanteil = ln(1 + eigene Punkte) ÷ ln(1 + Median) (abnehmender Grenzertrag, bei Punkten gleich Median ist der Anteil 1). Der Median ist der aller Mitglieder mit mindestens einem Punkt und wird beim Datenaufbau berechnet (aktuell 13 Punkte, das Referenzfenster der Jahresrechnung umfasst 6 Jahre, 2021 bis 2026). Warum logarithmisch: Das DIP führt bei Oppositionsanträgen die Unterzeichner einzeln, bei Anträgen der Regierungsfraktionen meist nur die Fraktion. Mit linearem Maßstab (`scale: linear` in der Konfiguration) erreichten Oppositionsmitglieder durch Massenanträge ein Vielfaches des Median-Anteils (bis zum 15-Fachen im Fraktionsmittel).

Zuordnung der DIP-Aktivitäten zu Personen: Die Aktivitäten tragen den Namen, aber keine abgeordnetenwatch-Kennung. Die Zuordnung läuft über den normalisierten Namen (ohne Titel, Umlaute und Bindestriche vereinheitlicht). Namen ohne Treffer stehen in `data/raw/dip/contributions-unmatched.json` (aktuell 19 Namen).

Bekannte Lücken:

- Gesetzentwürfe der Bundesregierung haben im DIP keine persönlichen Unterzeichner. Wer Regierungsgesetze mitträgt, ohne persönlich als Initiator geführt zu werden, bekommt dafür keine Beitragspunkte. Das benachteiligt Regierungsmitglieder und Abgeordnete der Regierungsfraktionen beim Beitrag. Der Ergebnis-Teil gleicht das nur teilweise aus.
- Ob ein angenommener Änderungsantrag ein Gesetz tatsächlich geprägt hat, weist das DIP nicht zuverlässig aus. Gezählt wird nur der Vorgangsstatus.
- Fraktionsübergreifende Gruppenanträge werden nicht als Opposition gewertet, wenn eine Regierungsfraktion beteiligt ist.

## Wohlstand der Bürger: gefühlter Reallohn

Der Wohlstandsanteil folgt dem Reallohn nach Alltagspreisen. Die ganze Rechnung mit Quellen, Lücken und Grenzen steht in [KAUFKRAFT-METHODIK.md](KAUFKRAFT-METHODIK.md). Kurz:

- Reihe je Land: Durchschnittslohn geteilt durch einen Alltagspreisindex aus Lebensmitteln, Wohnen samt Energie und Verkehr, Basisjahr 2013 gleich 100, bis 2024 (letztes Jahr für alle drei Länder).
- Der amtliche Reallohn (Lohn geteilt durch den Gesamtindex) wird daneben gezeigt, damit die Lücke zwischen amtlicher und gefühlter Inflation sichtbar ist.
- Deutschland und USA: OECD (Löhne, Preise), ILOSTAT (Gewichte), Weltbank (Kaufkraftparität). China: Statistisches Jahrbuch des Nationalen Statistikamts, von Hand übernommen in `data/manual/cn-nbs.json`.
- Für die Hauptzahl und die Vergleichsspalte Deutschland gilt dieselbe Reihe. Einen Reihenwechsel gibt es nicht mehr.

Der Zuwachs läuft vom Jahr des ersten Einzugs in den Bundestag bis 2024. Das Eintrittsjahr kommt aus den Mandatsdaten von abgeordnetenwatch (`start_date` oder Beginn der Wahlperiode). Liegt der Einzug vor 2013, wird auf 2013 gesetzt und auf der Seite vermerkt.

`W = B × Beteiligungsquote × Zuwachs`. Die Quote ist 1,0: Steigt der gefühlte Reallohn um 5 %, steigt die Basis um 5 %, sinkt er, sinkt die Basis. Alle Mitglieder mit gleichem Eintrittsjahr bekommen denselben Wert. Das ist ein gemeinsamer Ergebnisfaktor, der mit der Amtsdauer wächst und keine persönliche Leistung.

## Vergleich: USA und China

Neben jedem Leistungsgehalt steht, was dasselbe Mitglied bekäme, wenn es dasselbe in den USA oder in China getan hätte. Basis B und die Teile L, T und C bleiben gleich. Nur der Wohlstandsanteil W und die Fortschreibung von Langzeitprämie und Rente nutzen den gefühlten Reallohn des jeweiligen Landes seit dem Eintrittsjahr des Mitglieds. Die Länderkennungen und Einstellungen stehen in `config/leistungsgehalt.json` unter `kaufkraft`. Die Vergleichsspalten bleiben ein Gedankenspiel und sagen nichts über die Politik der Länder aus.

## Langfristige Belohnung (Langzeitprämie)

Die Hälfte von Gesetzes-, Steuer- und Beitragsteil (L, T, C) wird nicht sofort angerechnet. Jedes Ereignis trägt bei: ein beschlossenes Gesetz im Amtszeitraum (Gewicht: Amtsanteil seines Kalenderjahres, Steuerrichtung wie oben) und jede eigene Initiative (mit ihren Punkten). Der Beitrag eines Ereignisses ist `0,5 × B × Gewicht × Anteil`, es reift linear über fünf Jahre ab Datum. Der gereifte Teil wird mit der realen Einkommensentwicklung vom Jahr des Ereignisses bis zum letzten Datenjahr fortgeschrieben (Index letztes Jahr ÷ Index Ereignisjahr, nach oben und nach unten). Der noch nicht gereifte Teil wird getrennt als gesperrt ausgewiesen. Bei konstantem Einkommen ergeben gereifter und gesperrter Teil zusammen genau 0,5 × (L + T + C), das prüft ein Test.

## Rente

Die hypothetische Leistungsrente folgt dem Aufbau von § 20 AbgG (2,5 % je Mitgliedsjahr, höchstens 65 %), rechnet aber mit dem Leistungsgehalt statt mit der Abgeordnetenentschädigung und entwickelt sich schon während der Amtszeit.

Für jedes Kalenderjahr y, in dem das Mitglied im Amt war:

```
Gesetzesfaktor(y) = Gesetze im Jahr y × 4 ÷ (Gesetze je Jahr × 4)  =  Gesetze im Jahr y ÷ Gesetze je Jahr
Steuerbilanz(y)   = Richtungen im Jahr y ÷ Steuergesetze im Jahr y
Beitragsanteil(y) = ln(1 + Punkte im Jahr y × Jahre des Referenzfensters) ÷ ln(1 + Median)
Kern(y)      = B × (1 + 0,3 × Gesetzesfaktor(y) + 0,2 × Steuerbilanz(y) + 0,5 × Beitragsanteil(y))
Erwerb(y)    = 0,025 × Anteil des Jahres im Amt × Kern(y)
Anspruch(y)  = Erwerb(y) × Index(letztes Datenjahr) ÷ Index(y)
Leistungsrente = Summe der Ansprüche (Gesamtsatz gedeckelt bei 65 %)
```

- Der Gesetzesfaktor des Jahres hat dieselbe Bezugsgröße wie der Gehaltsfaktor (Gesetze je Jahr mal vier Bezugsjahre). Er entspricht der Gehaltsformel, angewendet auf ein Vier-Jahres-Fenster aus lauter gleichen Jahren wie y. Ein Jahr mit durchschnittlich vielen Gesetzen ergibt 1, genau wie vier durchschnittliche Amtsjahre beim Gehalt.
- B ist der heutige Mindestlohn als einheitliches Maß für alle Jahre (reale Rechnung, kein historischer Mindestlohn).
- Der Einkommenszuwachs steckt in der Rente nur über die Fortschreibung und nicht zusätzlich im Kern, sonst würde er doppelt zählen.
- Die Fortschreibung läuft während und nach der Amtszeit, nach oben und nach unten.
- Der Anteil des Jahres im Amt kommt aus den Mandatsdaten von abgeordnetenwatch (Mandatsbeginn und Ende, sonst Wahlperiode).

Auf der Detailseite stehen nebeneinander: die Leistungsrente mit und ohne Fortschreibung, die echte Altersentschädigung (Schätzung nach § 20 AbgG mit der aktuellen Entschädigung) und die Anwesenheits-Variante der bisherigen Seite. Nicht berücksichtigt sind Altersgrenzen und Anrechnungsregeln.

Quelle: https://www.gesetze-im-internet.de/abgg/__20.html

## Fraktionsvergleich

Mittelwerte je Fraktion (Stand der Daten, Beitragsanteil logarithmisch). 21. Wahlperiode (2025–2029):

| Fraktion | Mitglieder | Ø Leistungsgehalt gesamt | Ø Gesetzesfaktor | Ø Beitragsanteil | Ø mit USA-Wohlstand | Ø mit China-Wohlstand |
|---|---:|---:|---:|---:|---:|---:|
| BÜNDNIS 90/DIE GRÜNEN | 85 | 4.695 € | 1.25 | 1.49 | 4.814 € | 5.865 € |
| AfD | 150 | 4.628 € | 0.84 | 1.84 | 4.698 € | 4.985 € |
| fraktionslos | 3 | 4.513 € | 1.12 | 1.27 | 4.587 € | 4.828 € |
| SPD | 120 | 4.495 € | 1.35 | 0.87 | 4.644 € | 6.267 € |
| Die Linke | 64 | 4.275 € | 0.64 | 1.64 | 4.329 € | 4.946 € |
| CDU/CSU | 208 | 4.200 € | 1.15 | 0.71 | 4.334 € | 5.984 € |

20. Wahlperiode (2021–2025):

| Fraktion | Mitglieder | Ø Leistungsgehalt gesamt | Ø Gesetzesfaktor | Ø Beitragsanteil | Ø mit USA-Wohlstand | Ø mit China-Wohlstand |
|---|---:|---:|---:|---:|---:|---:|
| Die Linke. (Gruppe) | 28 | 5.682 € | 1.21 | 1.91 | 5.899 € | 8.659 € |
| AfD | 76 | 5.489 € | 1.34 | 1.93 | 5.663 € | 6.374 € |
| BSW (Gruppe) | 10 | 5.371 € | 1.03 | 1.54 | 5.596 € | 8.854 € |
| fraktionslos | 9 | 4.808 € | 1.12 | 1.08 | 4.991 € | 6.444 € |
| BÜNDNIS 90/DIE GRÜNEN | 117 | 4.728 € | 1.24 | 1.24 | 4.885 € | 6.334 € |
| CDU/CSU | 196 | 4.657 € | 1.32 | 0.83 | 4.857 € | 7.587 € |
| FDP | 90 | 4.570 € | 0.98 | 1.03 | 4.747 € | 5.962 € |
| SPD | 207 | 4.566 € | 1.22 | 0.89 | 4.727 € | 6.309 € |

Regierung gegen Opposition (Mitglieder gewichtet) in der 21. Wahlperiode: Mit der ersten Fassung (Ja-Stimmen bei beschlossenen Gesetzen) lag die Regierungsseite (CDU/CSU, SPD) im Mittel rund 890 € über der Opposition (Ø 3.736 € gegen 2.845 €). Mit der Zeitraum-Fassung liegt die Opposition rund 260 € darüber (Ø 4.572 € gegen 4.308 €), in der 20. Wahlperiode rund 360 €. Die Lücke ist damit im Betrag deutlich kleiner, ihr Vorzeichen hat sich aber gedreht. Ursache: Das DIP führt bei Oppositionsanträgen die Unterzeichner einzeln, bei Anträgen der Regierungsfraktionen meist nur die Fraktion. Linear gerechnet (`scale: linear`) läge die Opposition um mehr als 7.000 € vorn. Der logarithmische Beitragsanteil dämpft das, gleicht den Unterschied in der Datenlage aber nicht ganz aus.

## Vergleich: echte Entschädigung

11.833,47 € im Monat nach § 11 AbgG. Die für den 01.07.2026 vorgesehene Anpassung auf 12.330,48 € (Drucksache 21/5200) wurde durch das Anpassungsverfahrensabweichungsgesetz 2026 (BGBl. 2026 I Nr. 211) ausgesetzt. Für August 2026 galten 11.336,46 €, seit 01.09.2026 gilt wieder 11.833,47 €, die nächste Anpassung folgt zum 01.07.2027.

- https://www.recht.bund.de/bgbl/1/2026/211/regelungstext.pdf?__blob=publicationFile&v=3
- https://dserver.bundestag.de/btd/21/052/2105200.pdf

## Diagramme

Auf der Mitgliederseite und der Übersicht gibt es Balken-, Torten- und Zeitreihendiagramme (Recharts, Animationen aus, Beschriftungen nur außerhalb der Diagramme). Alle Werte stammen aus den berechneten Daten, es gibt keine Beispieldaten. Die Aufbereitung steht in `src/lib/leistungCharts.ts` und `scripts/leistung-lib.mjs` (`buildTimeline`, `officialPayByYear`) und ist getestet.

- Balken je Mitglied: Bausteine (Basis, Gesetze, Steuern, Beitrag, Wohlstand, gereifte Langzeitprämie) für Deutschland, USA und China neben der echten Entschädigung. Dazu die Rente (Leistungsrente je Land, echte Altersentschädigung, Anwesenheits-Variante).
- Torte je Mitglied: Anteile der positiven Bausteine am Gesamt. Negative Bausteine stehen in der Tabelle neben der Torte.
- Zeitreihe je Mitglied: Für jedes Kalenderjahr im Amt wird das Leistungsgehalt rückblickend zum Jahresende berechnet (im Stichtagsjahr zum Datenstand). Nur Gesetze und Initiativen bis zu diesem Stichtag zählen, die Einkommensreihen enden im Stichtagsjahr, und die Langzeitprämie ist der bis dahin gereifte Teil. Der Stapel zeigt Basis, sofort angerechnete Gesetze, Steuern und Beitrag, Wohlstand und gereifte Langzeitprämie und ergibt zusammen das Gesamt des Jahres. Dazu kommen die echte Entschädigung im Jahresdurchschnitt und in einer zweiten Zeitreihe die Rentenentwicklung (Anspruch zum Jahresende gegen die echte Altersentschädigung nach § 20 AbgG mit der Entschädigung des Jahres). In Jahren ohne Mandat bleiben Gehaltswerte leer, die Rente läuft weiter. Nach dem Ausscheiden reift die Langzeitprämie weiter, deshalb kann das rückblickende Gesamt eines früheren Jahres unter dem heutigen Gesamtwert liegen.
- Startseite: Verteilung des hypothetischen Leistungsgehalts über alle Mitglieder der gewählten Wahlperiode. Der Ist-Zustand ist ein Histogramm mit gemeinsamen Klassen (500 €, auf dem Handy 1.000 €) für Deutschland, USA und China nebeneinander, mit der echten Entschädigung als gestrichelter Linie und Kennzahlen je Land (Median, kleinster und größter Wert, Anteil unter und über der echten Entschädigung). Die Zeitreihe zeigt je Kalenderjahr Median und Band vom 10. bis zum 90. Perzentil für Deutschland, USA und China, gezählt werden nur Mitglieder, die in diesem Jahr im Amt waren, gegen die echte Entschädigung. Die Aufbereitung steht in `src/lib/distribution.ts` (Quantile mit linearer Interpolation) und ist getestet.
- Übersicht: Bausteine im Fraktionsmittel sowie Deutschland, USA und China je Fraktion, jeweils mit der echten Entschädigung als senkrechter Linie.

Die echte Entschädigung je Jahr kommt aus `config/compensation-history.json` (Stufen ab 2001 mit Quellen, nominal). Vor 2001 gibt es keinen Wert, die Linie beginnt dort später. Die Jahresreihen nutzen einen festen Mindestlohn (heutiger Wert) und nominale Entschädigungen, beide Größen sind daher nicht inflationsbereinigt gegeneinander gestellt.

## Grenzen und Vorbehalte

- Gedankenspiel, keine wissenschaftliche Methode.
- Namentliche Abstimmungen dienen nur der Erfassung beschlossener Gesetze. Ausschüsse, Wahlkreisarbeit und Verhandlungen fehlen.
- Regierungsentwürfe haben im DIP keine persönlichen Unterzeichner, der Beitragsteil benachteiligt deshalb Regierungsfraktionen.
- Ob ein Änderungsantrag ein Gesetz geprägt hat, weist das DIP nicht zuverlässig aus.
- Die Namenszuordnung der DIP-Aktivitäten kann bei abweichender Schreibung fehlschlagen, die Liste steht im Repository.
- Stimmen vor der 20. Wahlperiode fehlen, die Kaufkraft-Reihe beginnt 2013 und endet 2024.
- Der Wohlstandsanteil ist ein Gemeinschaftsergebnis und hängt von vielem ab, nicht von einzelnen Abgeordneten. Die Lohnbegriffe der drei Länder sind nicht gleich (siehe KAUFKRAFT-METHODIK.md), Wachstumsraten sind vergleichbarer als Niveaus.
- Die Gewichte (0,3 und 0,2 und 0,5, Multiplikatoren ×2 und ×3, Aufschub 50 %, Reife 5 Jahre) sind frei gesetzt. Andere Gewichte ergeben andere Zahlen.
- Die Steuerwirkung wird nicht nach Höhe gewichtet. Es gibt nur fünf eingeordnete Steuergesetze, der Steuerwert ist daher grob.
- Mandatsdaten stammen von abgeordnetenwatch.de und können von amtlichen Angaben abweichen (zum Beispiel beginnt Friedrich Merz dort 1993).
- Die Einordnung als Gesetz und als beschlossen ist automatisiert und kann im Einzelfall falsch sein. Korrekturen gehören in `config/poll-overrides.json`.

## Daten neu erzeugen

```bash
export DIP_API_KEY=<öffentlicher Schlüssel von dip.bundestag.de/über-dip/hilfe/api>
npm run fetch:dip      # Drucksachen und Vorgänge, inkrementell
python3 scripts/fetch-initiatives.py   # Aktivitäten und alle Vorgänge (Initiativen)
node scripts/build-contributions.mjs
npm run fetch:kaufkraft   # OECD, ILOSTAT, Weltbank (China: data/manual/cn-nbs.json)
npm run build:data
npm test
```

Der DIP-Schlüssel ist der vom Bundestag öffentlich bereitgestellte Schlüssel und wird nicht im Repository gespeichert. Die täglichen Aktionen nutzen die eingecheckten DIP- und Einkommensdaten.
