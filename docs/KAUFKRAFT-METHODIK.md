# Kaufkraft-Index für das Leistungsgehalt: Datenplan und Methode

Stand 09.12.2026. Status: Plan und Vorprüfung der Datenlage. Noch nicht im Code umgesetzt, weil für China Schlüsselreihen fehlen (siehe Lücken). Das Leistungsgehalt bleibt Satire. Der Index ersetzt nur die Wohlstandskomponente.

## Ziel

Gemessen wird, was ein Lohn wirklich kauft. Die amtliche Inflation (Verbraucherpreisindex insgesamt) unterschätzt oft, was Haushalte spüren, weil Miete, Energie, Lebensmittel und Verkehr im Alltag mehr Gewicht haben als im Gesamtindex. Der Kaufkraft-Index macht diese Lücke sichtbar.

## Methode in einfachen Worten

1. Nimm den Durchschnittslohn eines Landes (nominal, je Jahr).
2. Teile ihn durch den amtlichen Gesamtpreisindex. Ergebnis: amtlicher Reallohn.
3. Bilde einen zweiten Preisindex nur aus den Alltagsgütern Lebensmittel, Wohnen samt Energie und Verkehr. Die Gewichte dieser drei Gruppen stammen aus dem amtlichen Warenkorb des jeweiligen Landes und werden auf 100 Prozent hochgerechnet. Es werden keine eigenen Gewichte erfunden.
4. Teile denselben Lohn durch diesen Alltagsindex. Ergebnis: gefühlter Reallohn (Kaufkraft-Reallohn).
5. Die Differenz beider Reihen ist die Lücke zwischen amtlicher und gefühlter Inflation.
6. Für den Ländervergleich (Deutschland, USA, China) wird zusätzlich in Kaufkraftparitäten umgerechnet, damit Euro, Dollar und Yuan vergleichbar werden. Der Vergleich der Veränderung je Land braucht das nicht, denn Indizes mit gleichem Basisjahr sind schon vergleichbar.

Zweite Kennzahl, anschaulicher: Arbeitsstunden für den Referenz-Warenkorb. Sie ergibt sich aus dem Preis des Alltagskorbs geteilt durch den Stundenlohn. Dafür werden Mietniveaus in Euro je Quadratmeter benötigt, nicht nur Mietindizes (siehe Lücken).

## Formel

Für Land c, Jahr t, Basisjahr b:

- Lohnindex: L(t) = Lohn(c,t) ÷ Lohn(c,b)
- Gesamtpreisindex: P_amtlich(t) = CPI_gesamt(c,t) ÷ CPI_gesamt(c,b)
- Alltagspreisindex: P_alltag(t) = Σ g_k · CPI_k(c,t) ÷ CPI_k(c,b) mit k aus {Lebensmittel, Wohnen und Energie, Verkehr} und g_k = Gewicht_k ÷ Σ Gewicht
- Amtlicher Reallohn: R_amtlich(t) = L(t) ÷ P_amtlich(t)
- Gefühlter Reallohn: R_alltag(t) = L(t) ÷ P_alltag(t)
- Lücke: R_alltag(t) ÷ R_amtlich(t) − 1

Der Wohlstandsfaktor im Leistungsgehalt würde dann R_alltag verwenden, die Beteiligungsquote bleibt 1,0.

## Quellen und Abdeckung (am 09.12.2026 abgerufen)

| Baustein | Quelle | Deutschland | USA | China |
|---|---|---|---|---|
| Durchschnittslohn nominal (Vollzeitäquivalent) | OECD Average annual wages, DSD_EARNINGS@AV_AN_WAGE, https://sdmx.oecd.org/public/rest/data/OECD.ELS.SAE,DSD_EARNINGS@AV_AN_WAGE/DEU+USA...... | 2012 bis 2025 | 2012 bis 2025 | nicht enthalten |
| Durchschnittslohn nominal, Ersatz für China | ILOSTAT DF_EAR_EMTA_SEX_CUR_NB, https://sdmx.ilo.org/rest/data/ILO,DF_EAR_EMTA_SEX_CUR_NB | Reihenbruch 2019 auf 2020 | nur ab 2016 | 2000 bis 2022, Meldungen der Unternehmen, nicht standardisierter Sektor |
| Nettolohn nach Steuern | Eurostat earn_nt_net (alleinstehend, 100 Prozent Durchschnittsverdienst) | 2000 bis 2025 | über OECD Taxing Wages möglich, noch nicht abgerufen | nicht gefunden |
| Preisindex gesamt | OECD DSD_PRICES@DF_PRICES_ALL, Ausgabe _T | 2005 bis 2025 | 2005 bis 2024 | 2005 bis 2025 |
| Preisindex Lebensmittel (CP01) | OECD, gleiche Quelle | ja | ja | ja |
| Preisindex Wohnen samt Energie (CP04), Verkehr (CP07) | OECD, gleiche Quelle | 2005 bis 2025 | 2010 bis 2024 | nicht enthalten |
| Warenkorbgewichte je Gruppe | ILOSTAT DF_CPI_NWGT_COI_RT | 2013 bis 2025 | 2013 bis 2023 | nicht enthalten |
| Mietindex | OECD Analytical house prices, DF_HOUSE_PRICES, Maß RPI | 2010 bis 2026 | 2010 bis 2024 | nicht enthalten (nur Hauspreise HPI und RHP) |
| Kaufkraftparität privater Konsum | Weltbank PA.NUS.PRVT.PP, https://data.worldbank.org/indicator/PA.NUS.PRVT.PP | 2013 bis 2025 | 2013 bis 2025 | 2013 bis 2025 |

Das Fenster mit belastbarer Datenlage für Deutschland und USA ist 2013 bis 2024. Frühere Mitglieder-Eintrittsjahre wie 1993 bleiben auf den Beginn der Reihe begrenzt, wie bisher im Modul.

## Vorläufige Zahlen (Probe, keine Veröffentlichung)

Veränderung 2013 bis 2024, Lohn nominal durch Preise, in Prozent:

| Land | Nominallohn | Gesamtpreise | Alltagspreise | Reallohn amtlich | Reallohn Alltag |
|---|---|---|---|---|---|
| Deutschland | +42,1 | +27,6 | +30,3 | +11,3 | +9,0 |
| USA | +49,4 | +34,7 | +37,8 | +11,0 | +8,4 |

Zeitraum 2013 bis 2022 (damit China mit ILOSTAT mitgerechnet werden kann):

| Land | Reallohn amtlich | Reallohn Alltag |
|---|---|---|
| Deutschland | +7,8 | +5,0 |
| USA | +9,9 | +7,5 |
| China | +68,1 (nur Gesamtpreise) | nicht berechenbar |

Hinweise zur Probe: Die Gewichte sind die amtlichen Gewichte des letzten verfügbaren Jahres (Deutschland 2025, USA 2023) und werden für die ganze Reihe festgehalten. Eine Kettung mit Jahresgewichten ist im Umsetzungsschritt vorgesehen. Die Chinazahl nutzt Unternehmensmeldungen der ILO und ist nur eine grobe Orientierung. Lebensmittelpreise stiegen in Deutschland 2013 bis 2024 um 47,8 Prozent, Gesamtpreise um 27,6 Prozent.

## Lücken

1. China, Preise nach Gruppen: OECD, IMF und ILOSTAT liefern für China nur den Gesamtindex und bei der OECD zusätzlich Lebensmittel. Wohnen, Energie und Verkehr fehlen. Das Nationale Statistikamt (data.stats.gov.cn) veröffentlicht acht Gruppen, antwortete von dieser Maschine aber mit HTTP 403.
2. China, Miete: Kein offener Mietindex gefunden, nur Hauspreise.
3. China, Lohn: ILOSTAT endet 2022 und beruht auf Unternehmensmeldungen. Der städtische Durchschnittslohn des Nationalen Statistikamts liegt bis 2024 vor, ist aber derzeit nicht abrufbar. Nettolöhne nach Steuern gibt es für China nicht offen als Reihe.
4. Deutschland: Eine Lohnreihe der ILO hat einen Reihenbruch 2019 auf 2020. Deshalb wird die OECD-Reihe verwendet.
5. USA: Preisgruppen und Gewichte enden 2024 beziehungsweise 2023. Das letzte Jahr wird dann fortgeschrieben oder der Index endet früher.
6. Mietniveaus in Euro je Quadratmeter für die Stundenkennzahl liegen offen nur als Index vor, nicht als Niveau. Ohne Niveau bleibt die Stundenkennzahl auf den Index beschränkt.
7. Median statt Durchschnitt: Offene Medianlohnreihen für alle drei Länder in gleicher Abgrenzung wurden nicht gefunden. Es wird der Durchschnittslohn genutzt und das offen so benannt.

## Optionen für China

- A. Nur Gesamtpreise und Lebensmittel für China zeigen und den Alltagsindex für China als nicht verfügbar kennzeichnen. Schnell umsetzbar, ehrlich, aber ohne den Kern des Vergleichs.
- B. Die acht NBS-Gruppen und den städtischen Durchschnittslohn einmalig aus den veröffentlichten Jahrbuchtabellen abtippen, mit Quellenseite je Wert. Das ist offen und belegbar, verlangt aber Handarbeit oder einen Abruf aus einem Netz, das die Seite zulässt.
- C. China im Kaufkraftvergleich weglassen und nur Deutschland und USA mit dem Alltagsindex rechnen, China bleibt beim amtlichen Reallohn bis 2022 mit klarem Hinweis.

Empfehlung: B, wenn Julian die manuelle Erfassung freigibt, bis dahin C mit Hinweis.

## Umsetzungsplan, sobald die Lücken geklärt sind

1. scripts/fetch-kaufkraft.mjs holt Löhne, Preisgruppen, Gewichte, Mietindex und Kaufkraftparität und schreibt data/raw/kaufkraft/*.json mit Quelle, Lizenz und Abrufdatum.
2. config/leistungsgehalt.json bekommt einen Block kaufkraft mit Gruppen, Basisjahr und Reihenkennungen.
3. scripts/leistung-lib.mjs nutzt R_alltag als Einkommensindex für Wohlstand, Nachwertung und Rente. Der amtliche Reallohn bleibt als Vergleichsreihe sichtbar.
4. Tests prüfen die Formel an Handrechnungen und die Abdeckung der Jahre.
5. Methodik-Seite, docs/METHODIK-LEISTUNGSGEHALT.md und README nennen Quelle, Jahre und Grenzen.
