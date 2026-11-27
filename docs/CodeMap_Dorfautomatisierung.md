# Auenquell – spielbare Dorfautomatisierung

## Einstieg und Umfang

Vom östlichen Wald-Reisestein nach Auenquell reisen. Bäcker Bero steht vor der westlichen Bäckerei bei `(640, 1450)`. Mit E, Leertaste oder Touch ansprechen und „Eigene Figur programmieren“ wählen. Auch der Bäckereieingang öffnet denselben Auftrag. Danach folgen Pia am Brunnen, Ivo am Markt und Lene am östlichen Dorfweg. Das Questjournal zeigt alle vier Schritte mit Voraussetzungen und Wiederholungsmöglichkeit.

Alle vier Aufträge sind implementiert. Sie finden auf der normalen Dorfkarte statt. Die Spielfigur benutzt ihre bisherigen Richtungsanimationen und die vorhandene Arcade-Physik; Wegfindung umgeht dieselben Hindernisse wie direkte Steuerung. Eine Aufnahme, Ablage oder Laternenprüfung wird erst nach bestätigter Ankunft verbucht.

Lagerobjekte, Beet und Personen besitzen bodennahe Kollisionsflächen. `VillageWorksiteLayout` teilt ihre Positionen und Größen zwischen Darstellung, statischen Körpern und Wegprüfung. Abgelieferte Mehlsäcke verwenden denselben Sichtbarkeitszähler für ihre Körper und die Wegfindung. Unsichtbare Säcke blockieren nicht. Die Laternen stehen mit ihrem gesamten Bild neben den gezeichneten Wegflächen; Licht und Prüfposition folgen ihren gemeinsamen Koordinaten.

## Vier Aufträge

| ID | Arbeit | Lernnachweis | Situationen |
| --- | --- | --- | --- |
| v01-baker | Zwei Mehlsäcke vom Lager zur Bäckerei | Variable mit 0 beginnen, nach jeder echten Lieferung um 1 erhöhen | 1 |
| v02-garden | Wasser am Brunnen holen und Garten bewässern | Bedarf aus der Welt lesen, Zähler in while verwenden, bei erfülltem Bedarf abbrechen | 2, 5 und 3 Eimer |
| v03-market | Äpfel und Bücher richtig einlagern | Nach jedem Aufnehmen neu entscheiden, if/else innerhalb von while, Ablagen zählen | Drei unterschiedliche Warenfolgen |
| v04-lanterns | Laternen kontrollieren und nur erloschene anzünden | Selbstständig Variablen, Schleife und Entscheidung verbinden | 3, 4 und 5 Laternen mit anderer Reihenfolge und anderen Anfangszuständen |

Der Bäckerauftrag gibt den ersten Transport vor und führt erst nach der konkreten Speicherhandlung die Fachwörter Variable, Deklaration, Initialisierung und Zuweisung ein. `++` wird erst bei Pia erklärt. Die Hilfen nehmen bis zum Laternenauftrag ab. Die neue Befehlsbibliothek fügt erlaubte Befehle durch Klick, Tastatur oder Touch ein.

Nach erfolgreicher Situation 1 beziehungsweise 2 erscheint für etwa 1,6 Sekunden eine eindeutige Erfolgsmeldung mit Fortschritt. Danach startet dasselbe Programm automatisch mit den nächsten Parametern. Ein zusätzlicher Button ist nicht nötig; der Editor bleibt bis zum Ende der gesamten Reihe ausgeblendet. Pause, Weiter, Stopp, Reset und Schließen behandeln auch den Wechsel sicher. Einzelschritte bleiben im Schrittmodus: Die nächste Situation wird vorbereitet und wartet auf den nächsten Schritt. Wird der Code geändert oder die gesamte Ausführung neu gestartet, beginnt der Nachweis wieder bei Situation 1. Ein früher gespeicherter Questabschluss bleibt erhalten. Das Vergleichen bloßer Zählerstände genügt nicht: Jede Zähleränderung muss zu einer echten, gerade bestätigten Lieferung beziehungsweise Kontrolle passen.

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

Der Editor verwendet im Bearbeiten eine große Fläche mit Block-/Textumschaltung. Blockly stellt eine getrennte Bibliothek mit Bewegung, Arbeit, Wahrnehmung, Ablauf, Variablen und Operatoren bereit. Variablen besitzen eigene Namen, Reporter sowie Blöcke für Deklaration/Initialisierung, Zuweisung und Änderung. Wertausdrücke und Bedingungen lassen sich ineinander stecken. Nur verbundene Startprogramme werden ausgeführt; lose Stapel und unvollständige Blockentwürfe werden getrennt vom letzten ausführbaren Text gespeichert. Beim Wechsel zu Blöcken bleibt ungültiger Text erhalten, und Kommentare bleiben ohne inhaltliche Blockänderung bestehen.

Bei Start oder Einzelschritt verschwinden Programmierfläche, Bibliothek und Einführung. Die Welt erhält die Bildschirmbreite oberhalb einer kompakten Ausführungsleiste mit Zeile, Variablen, Bedingung, Wahrheitswert, Arbeit und Transportgut. Pause, Weiter, Einzelschritt, Stopp und Reset bleiben erreichbar. Nach Erfolg, unvollständigem Ergebnis, Fehler oder Stopp wird die große Programmierfläche automatisch wieder gezeigt; Abschlüsse erscheinen dort deutlich. Einzelschritte bleiben zwischen Schritten pausiert in der Weltansicht. Mit Stopp kommst du jederzeit zum Bearbeiten zurück. Ziele beginnen geöffnet und minimieren sich beim Ausführen; Tipps bleiben ausklappbar.

`CampaignState.village` speichert eine getrennte, normalisierte Abschlussreihe und die daraus abgeleitete Laternenfreigabe. Alte Arkana-Abschlüsse, Sammlung, Team und Innenräume bleiben erhalten. Dorf-Entwürfe nutzen den bestehenden Draftspeicher unter `village:<Auftrag>:hero`. Die Reihe ist wiederholbar. Neue Begriffe werden mit Beispielen ins bestehende Charakter-Nachschlagebuch übernommen.

## Licht und Assets

Eine gemeinsame Spieluhr steuert Tal, Wald und Dorf: sechs Minuten Tag, zwei Minuten Nacht, wiederholt mit je 20 Sekunden Abend- und Morgendämmerung am Ende der jeweiligen Phase. Der Uhrstand bleibt beim Reisen und im lokalen Spielstand erhalten. Ohne aktive Weltupdates gibt es kein Nachholen von Echtzeit. Der Laternenauftrag überlagert nur seine eigene Dorfansicht vorübergehend mit Abendbeleuchtung und verändert die Uhr nicht. Fenster und Laternen erzeugen warme örtliche Lichtfelder. Eine zusätzliche Lichtzone hält die Spielfigur in jedem Gebiet lesbar. Nach Abschluss bleiben die Straßenlaternen beim nächsten Laden freigeschaltet; die natürliche Tageszeit läuft weiter. Innenräume behalten ihre bisherige eigene Darstellung.

Die Umsetzung verwendet eine einzelne verkleinerte Canvas-Textur mit höchstens zehn Aktualisierungen pro Sekunde. Dunkelheit wird mit radialen Aussparungen und warmen Lichtakzenten gezeichnet. Neuzeichnen geschieht nur bei veränderter Kameraposition, Lichtzustand oder Dämmerung; neue Normalmaps, Mehrfach-Renderkameras oder Shader-Abhängigkeiten sind nicht nötig. `illuminationAt` liefert ein reines Lichtfeld für spätere Spielmechaniken, ohne bereits Schatten-/Licht-Arkana-Regeln einzuführen.

Die [neuen PNG-Atlanten, Herkunft und vollständigen Imagegen-Prompts](../public/assets/aetheria-automation-v1/README.md) enthalten drei neue Personen sowie Mehlsack, Eimer, Warenkisten und Laternen an/aus. Bestehende Gebäude, Pia, Innenräume und Spieleranimationen werden weiterverwendet.

## Prüfungen und Grenzen

Automatisierte Tests prüfen Parsergrenzen und gesperrte Host-APIs, Variablen und Sichtbarkeit, leere Endlosschleifen, Aktionsgrenzen, echte Liefernachweise, alle Szenariovarianten, falsche Ablagen, unnötiges Anzünden, Pausieren laufender Wege, Stopp/Reset, Kamerarückgabe, getrennte Entwürfe, Speicherung, Fortschritt, Lichtfeld und Assetherkunft. Die bestehenden Arkana-Tests werden vollständig weiter ausgeführt.

Der Dorfeditor unterstützt Block- und Textmodus für die erlaubte JavaScript-Teilmenge. Es gibt keine dauerhaft laufenden Arbeitsprogramme, Wirtschaftssimulation, neue KI-Anbindung oder Wetter-Simulation. Beleuchtung und responsive Aufteilung sind implementiert; eine Bildratenmessung auf echten Tablets bleibt eine Geräteprüfung. Beim letzten Sichtprüfversuch war der Browserzugriff nicht verfügbar; die native Edge-Ausweichroute meldete fehlende Eingabegeometrie. Eine abgeschlossene Browser-Sichtprüfung wird deshalb nicht behauptet. Automatisierte Tests prüfen die echten Blockly-Verbindungen, Text-Rückübersetzung und alle Dorfmissionen sowie die DOM-Umschaltung während der Ausführung.
