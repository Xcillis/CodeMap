# Auenquell – spielbare Dorfautomatisierung

## Einstieg und Umfang

Vom östlichen Wald-Reisestein nach Auenquell reisen. Bäcker Bero steht vor der westlichen Bäckerei bei `(640, 1450)`. Mit E, Leertaste oder Touch ansprechen und „Eigene Figur programmieren“ wählen. Auch der Bäckereieingang öffnet denselben Auftrag. Danach folgen Pia am Brunnen, Ivo am Markt und Lene am östlichen Dorfweg. Das Questjournal zeigt alle vier Schritte mit Voraussetzungen und Wiederholungsmöglichkeit.

Alle vier Aufträge sind implementiert. Sie finden auf der normalen Dorfkarte statt. Die Spielfigur benutzt ihre bisherigen Richtungsanimationen und die vorhandene Arcade-Physik; Wegfindung umgeht dieselben Hindernisse wie direkte Steuerung. Eine Aufnahme, Ablage oder Laternenprüfung wird erst nach bestätigter Ankunft verbucht.

## Vier Aufträge

| ID | Arbeit | Lernnachweis | Situationen |
| --- | --- | --- | --- |
| v01-baker | Zwei Mehlsäcke vom Lager zur Bäckerei | Variable mit 0 beginnen, nach jeder echten Lieferung um 1 erhöhen | 1 |
| v02-garden | Wasser am Brunnen holen und Garten bewässern | Bedarf aus der Welt lesen, Zähler in while verwenden, bei erfülltem Bedarf abbrechen | 2, 5 und 3 Eimer |
| v03-market | Äpfel und Bücher richtig einlagern | Nach jedem Aufnehmen neu entscheiden, if/else innerhalb von while, Ablagen zählen | Drei unterschiedliche Warenfolgen |
| v04-lanterns | Laternen kontrollieren und nur erloschene anzünden | Selbstständig Variablen, Schleife und Entscheidung verbinden | 3, 4 und 5 Laternen mit anderer Reihenfolge und anderen Anfangszuständen |

Der Bäckerauftrag gibt den ersten Transport vor und führt erst nach der konkreten Speicherhandlung die Fachwörter Variable, Deklaration, Initialisierung und Zuweisung ein. `++` wird erst bei Pia erklärt. Die Hilfen nehmen bis zum Laternenauftrag ab. Die neue Befehlsbibliothek fügt erlaubte Befehle durch Klick, Tastatur oder Touch ein.

Nach erfolgreicher Situation 1 beziehungsweise 2 startet „Nächste Situation prüfen“ dasselbe Programm mit anderen Parametern. Wird der Code geändert oder die gesamte Ausführung neu gestartet, beginnt der Nachweis wieder bei Situation 1. Ein früher gespeicherter Questabschluss bleibt erhalten. Das Vergleichen bloßer Zählerstände genügt nicht: Jede Zähleränderung muss zu einer echten, gerade bestätigten Lieferung beziehungsweise Kontrolle passen.

## Erlaubte JavaScript-Teilmenge

Unterstützt werden `let name = wert;`, Zuweisung, `++`, `--`, `+=`, `-=`, Addition/Subtraktion, Vergleiche, boolesche Verknüpfungen, `while` und `if/else`. Kommentare und Block-Sichtbarkeit von Variablen werden berücksichtigt. Variablennamen und Zeichenketten sind einfache Bezeichner beziehungsweise Ortsnamen. Nicht unterstützt werden beliebige JavaScript-Funktionen, Arrays, Host-Objekte, Netzwerkzugriff oder `eval`.

Die allgemeinen Grenzen sind 8000 Quellzeichen, acht Kontroll-Verschachtelungen, 64 Spielaktionen und 512 Kontrollschritte. Auch leere Schleifen sind begrenzt. Reine Kontroll-/Variablenschritte werden bei Gesamtausführung in höchstens 16 Schritten pro Zeitscheibe gebündelt; eine Weltaktion gibt die Kontrolle immer zurück. Im Einzelschritt sind auch Deklarationen, Zuweisungen und Prüfungen einzeln sichtbar.

| Befehl / Abfrage | Bedeutung |
| --- | --- |
| `hero.goTo("lager")` | Sichtbar zum benannten, für die aktuelle Mission erlaubten Ziel gehen |
| `hero.pickUpFlour()` / `hero.deliverFlour()` | Genau einen getragenen Mehlsack aufnehmen beziehungsweise abliefern |
| `hero.fillBucket()` / `hero.waterGarden()` | Wasser am Brunnen aufnehmen beziehungsweise im Garten ausgießen |
| `hero.waterNeeded` | Aktueller Bedarf der Testsituation |
| `hero.takeGoods()` | Nächste Ware am Markt aufnehmen |
| `hero.goodsAvailable` / `hero.isApple` | Verbleibende Ware beziehungsweise aktuell getragene Art prüfen |
| `hero.storeFruit()` / `hero.storeOther()` | Apfel beziehungsweise Buch im richtigen Lager ablegen |
| `hero.nextLantern()` | Zur nächsten Laterne der aktuellen Prüfreihenfolge gehen |
| `hero.lanternCount` / `hero.lanternOff` | Aktuelle Laternenzahl beziehungsweise Zustand der erreichten Laterne prüfen |
| `hero.lightLantern()` | Erloschene Laterne anzünden; erneutes Anzünden ist ein Fehler |

Orte heißen `lager`, `baeckerei`, `brunnen`, `garten`, `markt`, `obstlager` und `warenlager`. Jede Mission begrenzt ihre eigenen Methoden, Ziele und Abfragen. Arkana-Befehle gehören weiterhin ausschließlich in deren Editor.

## Bedienung und Speicherung

Start, Einzelschritt, Pause/Weiter, Stopp und Reset sind echte Laufzeitsteuerungen. Pause friert auch einen laufenden Weg ein. Stopp verwirft die noch ausstehende Aktion; es gibt keine später eintreffenden Bewegungs-Callbacks. Reset stellt Missionsobjekte, Zähler und ursprünglichen Startpunkt wieder her. Nach dem Schließen bleibt die freie Steuerung nutzbar.

Der Editor reserviert einen eigenen sichtbaren Kameraausschnitt: seitlich auf Desktop, oben über dem Editor auf Tablets. Ziele beginnen geöffnet und minimieren sich beim Ausführen. Tipps bleiben ausklappbar. Codezeile, Variablen, Bedingung, Wahrheitswert, tatsächliche Arbeit und getragene Ware werden angezeigt. Abschlüsse erscheinen deutlich im Editor und geben Abzeichen sowie die jeweils nächste Anlaufstelle bekannt.

`CampaignState.village` speichert eine getrennte, normalisierte Abschlussreihe und die daraus abgeleitete Laternenfreigabe. Alte Arkana-Abschlüsse, Sammlung, Team und Innenräume bleiben erhalten. Dorf-Entwürfe nutzen den bestehenden Draftspeicher unter `village:<Auftrag>:hero`. Die Reihe ist wiederholbar. Neue Begriffe werden mit Beispielen ins bestehende Charakter-Nachschlagebuch übernommen.

## Licht und Assets

Ein heller Tag blendet allmählich in Abendstimmung. Der Laternenauftrag verlangt die Dämmerung ausdrücklich. Fenster und Laternen erzeugen warme örtliche Lichtfelder. Eine zusätzliche Lichtzone hält die Spielfigur lesbar. Nach Abschluss bleiben die Straßenlaternen beim nächsten Laden freigeschaltet. Innenräume behalten ihre bisherige eigene Darstellung.

Die Umsetzung verwendet eine einzelne verkleinerte Canvas-Textur mit höchstens zehn Aktualisierungen pro Sekunde. Dunkelheit wird mit radialen Aussparungen und warmen Lichtakzenten gezeichnet. Neuzeichnen geschieht nur bei veränderter Kameraposition, Lichtzustand oder Dämmerung; neue Normalmaps, Mehrfach-Renderkameras oder Shader-Abhängigkeiten sind nicht nötig. `illuminationAt` liefert ein reines Lichtfeld für spätere Spielmechaniken, ohne bereits Schatten-/Licht-Arkana-Regeln einzuführen.

Die [neuen PNG-Atlanten, Herkunft und vollständigen Imagegen-Prompts](../public/assets/aetheria-automation-v1/README.md) enthalten drei neue Personen sowie Mehlsack, Eimer, Warenkisten und Laternen an/aus. Bestehende Gebäude, Pia, Innenräume und Spieleranimationen werden weiterverwendet.

## Prüfungen und Grenzen

Automatisierte Tests prüfen Parsergrenzen und gesperrte Host-APIs, Variablen und Sichtbarkeit, leere Endlosschleifen, Aktionsgrenzen, echte Liefernachweise, alle Szenariovarianten, falsche Ablagen, unnötiges Anzünden, Pausieren laufender Wege, Stopp/Reset, Kamerarückgabe, getrennte Entwürfe, Speicherung, Fortschritt, Lichtfeld und Assetherkunft. Die bestehenden Arkana-Tests werden vollständig weiter ausgeführt.

Der Dorfeditor arbeitet derzeit im Textmodus. Es gibt keine dauerhaft laufenden Arbeitsprogramme, Wirtschaftssimulation, neue KI-Anbindung oder Wetter-Simulation. Beleuchtung und responsive Aufteilung sind implementiert; eine Bildratenmessung auf echten Tablets bleibt eine Geräteprüfung. Der Browser-/Computer-Use-Zugriff war beim Implementierungstest durch das fehlende Modul `@oai/cua/tinyskyAlt` blockiert; daher wird keine abgeschlossene Browser-Sichtprüfung behauptet.
