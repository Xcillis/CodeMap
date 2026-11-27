# Gebiets- und Questplan: Tal und Aetherwald

Stand: 17. November 2026. Die Gebietsstruktur und der Ausbau auf 26 Quests ersetzen den früheren linearen Durchlauf. Laufzeitdaten stehen in `WorldRegions.ts` und `QuestNetwork.ts`; Aufgabenziele und Lerntexte in `WorldQuests.ts`.

## Tal von Aetheria

Ein von Bergwänden eingefasstes Tal enthält die Akademie, einen westlichen Übungsplatz und Miras Lager am östlichen Pass. Glutling wird am Akademieweg gefunden und ausdrücklich aufgenommen. Bewegung und Angriff bilden das gemeinsame Tutorial. Danach sind drei Einstiegsreihen gleichzeitig verfügbar. Keine dieser Reihen setzt eine andere voraus.

| Questgeber / Ort | Aufgabe | Voraussetzung | Art |
| --- | --- | --- | --- |
| Eldren, Talakademie `(915, 540)` | Q01 Glutlings erste Schritte | Eldren kennenlernen, Glutling sammeln | Bewegung / Sequenz, Rätsel |
| Eldren | Q02 Das Übungskonstrukt | Q01 | Angriffstutorial, passiver Kampf |
| Eldren | Q03 Der lange Runenweg | Q02 | Schleifeneinführung, Rätsel |
| Eldren | Q04 Der Musterpfad | Q03 | Mehrere Anweisungen gemeinsam wiederholen, Folge-Rätsel |
| Brann, Talpatrouille (Start `(440, 390)`) | Q11 Branns Übungswache | Q02 | Eigene Schleifeneinführung, Kampf |
| Brann | Q14 Glutlings Feuerprobe | Q02 | Feuerfähigkeit, Brand und Abklingzeit; unabhängig von den Schleifenreihen |
| Mira, Ostpasslager `(1280, 650)` | Q09 Miras Runentreppe | Q02 | Eigene Einführung in Schleifen und verschachtelte Schleifen, Rätsel |
| Mira | Q10 Miras Runenfeld | Q09 | Zwei Runenreihen mit demselben verschachtelten Reihenablauf, Folge-Rätsel |
| Mira / Runenwinde vor dem Pass | Q12 Die Runenwinde am Steinrutsch | Q02 und **eine** aus Q03, Q09 oder Q11 | Drei Sicherungsrunen aktivieren und zur Winde zurückkehren, Gebietsfreigabe |

```mermaid
flowchart LR
  A[Glutling finden] --> Q01 --> Q02
  Q02 --> Q03 --> Q04
  Q02 --> Q11
  Q02 --> Q09 --> Q10
  Q03 --> G[Q12 verfügbar: eine Einstiegsaufgabe genügt]
  Q11 --> G
  Q09 --> G
  G --> Q12 --> W[Ostpass zum Wald frei]
```

Die Pfeile zum gemeinsamen Q12-Knoten bedeuten Alternativen. Es müssen nicht alle Aufgaben abgeschlossen werden. Q12 ist eine offene Anwendung bekannter Bewegungen: Drei Sicherungsrunen liegen um einen Felsblock. Nach ihrer Aktivierung führt der Rundweg zurück zur goldenen Winde. Es wird keine zusätzliche Programmstruktur vorausgesetzt; Einzelbefehle und bekannte Schleifen sind beide zulässig. Die Verschachtelung wird ausschließlich in Miras eigener Reihe gelernt und vertieft.

### Steinrutsch und Reise

Die östliche Bergwand besitzt genau einen Durchlass. Vor der Freigabe versperren Felsen und ein physischer Kollisionskörper die gesamte Lücke; um die Felsen herum führt kein Weg in den Wald. Vor dem Rutsch steht die Runenwinde, der eigentliche Reiseort liegt dahinter. Ein Fehlversuch, ein bloßer Questbesuch oder eine abgebrochene Wiedergabe entfernt die Blockade nicht. Erst der bestätigte Q12-Abschluss deaktiviert die Kollision und blendet die Felsen aus.

Danach ist der Wald über den Pass erreichbar. Nach der Gebietsfreigabe bietet auch das Questjournal einen ausdrücklichen Reisebutton an. Rückreisen ins Tal und offene Talaufgaben bleiben möglich. Die Reise speichert das Gebiet und startet die Weltansicht mit den zugehörigen NPCs, Hindernissen und Fundbegegnungen neu; Programme werden dabei nicht verändert.

## Aetherwald

Der Wald besitzt eine andere Bodengestaltung, mehr Baumgruppen, Waldpfade und eigene Questgeber. Lyra wartet nahe dem Eingang. Ihre Einführung ist die gemeinsame Voraussetzung für die Wald-Wahlaufgaben; diese müssen anschließend nicht in einer bestimmten Reihenfolge gelöst werden.

| Questgeber / Ort | Aufgabe | Voraussetzung | Art |
| --- | --- | --- | --- |
| Lyra, Waldpfad `(600, 490)` | Q05 Der aufmerksame Begleiter | Waldzugang, Q02 | Pflicht-Einführung in Bedingung und Verzweigung, zwei kurze Startsituationen |
| Lyra | Q06 Der bewegliche Wächter | Q05 | Frei wählbarer aktiver Kampf mit wiederholter Entscheidung |
| Neria, Runenlichtung `(1140, 390)` | Q13 Nerias Lichtpfad | Q05 | Frei wählbares Rätsel mit der Abfrage „Weg voraus frei?“ |
| Tala, Hainlager `(1030, 800)` | Q07 Mooslings eigener Weg | Q05 und aufgenommenes Moosling | Frei wählbare Objekt-/Arteneinführung, passiver Kampf |
| Tala | Q08 Zwei Programme, ein Ziel | Q07, beide Arkana gesammelt | Team-Einführung und Folge-Kampf |
| Tala | Q15 Mooslings Rankenhilfe | Q07 | Aktiver Kampf mit Ranken als Unterstützung |
| Tala | Q16 Mooslings heilendes Moos | Q07 | Heilung über Zeit; unabhängig von Q15 |
| Tala | Q17 Feuer und Wurzeln im Team | Q08, Q14, Q15, Q16 | Aktiver Zweierkampf mit Schaden, Heilung und Unterstützung |

```mermaid
flowchart LR
  P[Freier Ostpass] --> Q05
  Q05 --> Q06
  Q05 --> Q13
  Q05 --> M[Moosling im Waldhain aufnehmen] --> Q07 --> Q08
```

Moosling erscheint nach Q05 direkt am unteren Waldweg links unterhalb von Tala `(2460, 1630)`. Ein goldener Bodenring hebt es vom Gras ab. Von Lyra aus dem unteren Weg nach rechts folgen; das Questziel, Lyra, Tala und die Wegweiser nennen diesen Fundort. Es wird nicht automatisch vergeben und verschwindet nach der Aufnahme samt Ring und Interaktion. Q06 ist keine Voraussetzung für Moosling oder Nerias Rätsel. Der zweite reguläre Teamplatz wird erst bei Annahme der Q08-Einführung geöffnet.

## Bedienung und Fortschritt

- NPCs und Journal zeigen dieselben Questreihen mit nummerierten Schritten, Fortschrittsbalken und einer nächsten verfügbaren Quest. Parallele Übungen stehen innerhalb eines gemeinsamen Schritts. Abgeschlossene Schritte sind kompakt ausklappbar und bleiben wiederholbar.
- „Vorher abschließen“ zeigt jede Pflichtvoraussetzung sowie alternative Einstiegsaufgaben getrennt, jeweils mit Status, Questgeber und Gebiet. Ein Verweis öffnet die passende Karte im Journal; er umgeht weder Entdeckung noch Reise oder Voraussetzungen.
- Das Journal gruppiert Tal und Wald und nennt Questgeber, Aufgabenart, Status und fehlende Voraussetzungen. Nicht zugängliche Aufgaben sind gesperrt; ein Journal-Klick umgeht keine Gebietsgrenze.
- Ziele werden in jedem Aufgabenraum zunächst angezeigt und bleiben wieder aufklappbar. Tipps sind getrennt ausklappbar. Block- und Textmodus verwenden dieselben Freigaben und Nachweise.
- Verschachtelte Schleifen müssen innen in mindestens zwei äußeren Durchläufen jeweils mindestens zweimal wirksam laufen. Leere Schleifen und reine Textpräsenz genügen nicht.
- Der Lichtpfad prüft Steine, Kartenränder und belegte Nachbarfelder tatsächlich. Dieselbe Verzweigung muss beide Antworten mit passenden Bewegungen zeigen.
- Bestehende Abschlüsse und Entwürfe bleiben unter ihren IDs erhalten. Frühere Spielstände mit bereits abgeschlossener Bedingungseinführung behalten den Waldzugang über eine ausdrücklich gekennzeichnete Übergangsfreigabe. Neue Talquests werden dadurch **nicht** als bestanden markiert.
- Neue Spielstände beginnen im gesperrten Tal. Für einen vollständigen neuen Einstieg gibt es weiterhin **Charakter → Sammlung → Neues Abenteuer**, einschließlich Sicherung des bisherigen Stands.

## Felsbock und der dritte Teamplatz

Felsbock erscheint nach Q12 neben dem geräumten Ostpass bei `(1260, 560)`. Es muss ausdrücklich aufgenommen werden und verschwindet danach dauerhaft aus der Welt. Es kann zunächst als Solo-Arkana oder innerhalb des vorhandenen Zweierteams gewählt werden; der Fund öffnet keinen zusätzlichen Platz.

| Questgeber | Aufgabe | Voraussetzung | Ergebnis |
| --- | --- | --- | --- |
| Mira im Tal | Q18 Felsbocks Steinpanzer | Q17, Felsbock aufgenommen | Eigene Schutzfähigkeit im Solokampf |
| Mira im Tal | Q19 Felsbock hält die Stellung | Q18 | Deckung für Glutling, dritter Teamplatz nach sichtbarem Erfolg |
| Tala im Wald | Q20 Drei Arkana, ein Plan | Q19, alle drei aufgenommen | Glutling, Moosling und Felsbock mit eigenen Programmen gegen einen aktiven Wächter |

Der Rückweg ins Tal verbindet die fortgeschrittenen Waldquests mit Felsbocks Fundort. Alte Spielstände behalten zwei Plätze, bis Q19 tatsächlich abgeschlossen wurde. Eine angenommene Einführung oder ein freies Training genügt dafür nicht.

Brann läuft vom westlichen Startpunkt einen großen Rundgang über die zentrale und östliche Wiese bis in den Süden des Tals. Er hält bei Annäherung und in Dialogen an; seine Aufgaben werden an seiner aktuellen Position geöffnet. Das Tal besitzt inzwischen einen einzelnen schmalen Zugang von der Brücke zur Akademie; die früheren Wegschleifen bleiben entfernt. Der Wald besitzt schattigen Boden und ein verbundenes schmales Wegenetz zwischen seinen Lichtungen. Die begehbaren Verbindungen, Brücke und Gebietssperren bleiben erhalten.

Talas Anzeige gruppiert Q07 als Einstieg, Q08/Q15/Q16 als drei frei angeordnete Übungen und Q17 als anschließenden Rollenkampf. Die zusätzliche Feuerprobe Q14 bei Brann bleibt ausdrücklich nötig. Q20 steht als eigene spätere Dreierteam-Reihe mit Q19 bei Mira als Voraussetzung. Diese Darstellungsgruppen ändern keine Freigabe im Questgraphen.

Q10 ersetzt das frühere Angriffspaar durch ein zweidimensionales Runenfeld: Das Starterprogramm bearbeitet eine Reihe. Die innere Wiederholung aktiviert die Felder; die äußere wiederholt Reihenarbeit, Rückweg und Reihenwechsel. Jede Rune wird sichtbar und nur einmal aktiviert. Erst alle Runen und das goldene Ziel gemeinsam mit einem passenden Reihen-Nachweis schließen die Quest ab. Kennung und alte Abschlüsse werden nicht gelöscht.


## Großer Aetherwald nach der Waldreferenz

Das Akademietal bleibt 1600 × 1040 groß. Der Wald wächst auf 3200 × 2080 Weltpixel: doppelte Breite und Höhe, vierfache Fläche. Regionseigene Kamera- und Physikgrenzen verhindern, dass die neue Fläche abgeschnitten wird. Die Fußpunktkollisionen lassen die Baumkronen optisch über die Figuren ragen.

| Ort | Position | Funktion |
| --- | --- | --- |
| Westlicher Rückweg | 100, 1640 | Reise ins Tal, jederzeit offen |
| Ankunft | 230, 1640 | Sicherer Start am Waldrand |
| Lyra | 700, 1450 | Bestehende Bedingungseinführung, anschließend Wächter |
| Trainingsstein | 1060, 1630 | Freies Training |
| Alte Eiche | 1480, 1030 | Zentrale Orientierung und freie Lichtung |
| Neria | 2440, 500 | Lichtpfad auf der Sonnenlichtung |
| Tala | 2580, 1550 | Forscherhain und bestehende Teamquests |
| Moosling | 2460, 1630 | Direkt am unteren Waldweg bei Tala, goldener Bodenring; ausdrücklich aufzunehmen, erscheint weiterhin erst nach Q05 |

Ein südlicher Pfad verbindet Eingang, Lyra, Training und Tala. Eine nordöstliche Abzweigung führt über die zentrale Lichtung zu Neria; ein weiterer Weg verbindet Neria und Tala. Dazwischen bleibt der Wald frei begehbar. Generierte Baumgruppen und größere Bodenobjekte sparen alle Wegkorridore und Interaktionsplätze aus. Die Questvoraussetzungen, Entdeckungsregeln und Reihenfolge innerhalb der Lernreihen ändern sich nicht.


## Dorf Auenquell und Innenräume

Auenquell ist das dritte Außengebiet mit 3200 × 2080 Weltpixeln. Der Reisestein am östlichen Ende des bestehenden südlichen Waldwegs `(3020, 1700)` führt zum westlichen Dorfeingang `(230, 1600)`. Dafür kommt keine zusätzliche Questpflicht hinzu. Die Rückreise vom Dorfrand `(100, 1600)` landet am östlichen Waldweg `(2860, 1700)`, sodass keine unbeabsichtigte Reise zum Talzugang erfolgt.

| Ort | Tür / Außenposition | Zugang und Bewohner |
| --- | --- | --- |
| Gasthaus zur Goldenen Rune | 1030, 800 | Betretbar; Mara in der Schankstube |
| Jorins Werkstatt | 2230, 790 | Betretbar; Handwerker Jorin |
| Haus der Geschichten | 1750, 430 | Betretbar; Bibliothekarin Selma |
| Marktplatz | 1510, 1120 | Gärtnerin Pia, Brunnen und Marktstand |
| Bäckerei | 570, 1260 | Auftrag bei Bero vor dem Eingang; keine zusätzliche Innenkarte |
| Vier weitere Häuser | Über das Dorf verteilt | Privat, keine Innenkarte |

Die drei Innenräume messen je 960 × 720 Weltpixel. Sie besitzen eine eigene Kamera-/Physikbegrenzung, Möbelkollisionen und einen südlichen Ausgang. Beim Verlassen erscheint die Figur 65 Pixel vor der zugehörigen Haustür. Nur Bewohner der aktuellen Karte sind interaktiv. Die Bedienung entspricht den vorhandenen Dialogen über Tastatur und Touch. Journal und Charakterfenster berücksichtigen Dorf und Innenraum; aus einem Haus wird keine entfernte Trainings-/Weltquest gestartet.

Das Dorf erweitert die Lernreihe um vier Aufträge für die eigene Figur: Bero `(640, 1450)` → Pia `(1510, 1120)` → Ivo `(1320, 1100)` → Lene `(2070, 1350)`. Zuerst Variablen und Zähler beim Mehltransport, dann bedingte Wiederholung beim Bewässern, Entscheidungen innerhalb einer Schleife beim Sortieren und schließlich der Laternen-Nachweis. Garten, Markt und Laternen verlangen je drei Situationen mit demselben Programm. Die Wege zu Lager, Brunnen, Garten und Markt verwenden die vorhandenen Kollisionen. Aufträge bleiben wiederholbar. Abgeschlossene Lieferungen, bewässerter Garten und Laternenfreigabe werden anhand der gespeicherten Dorfabschlüsse sichtbar hergestellt. Bestehende Arkana-Quests werden nicht verlegt; der Dorfbesuch allein vergibt weiterhin keine Lernfähigkeit und keinen Abschluss.


Seit der Inhaltsrevision 2 ist Q12 keine zweite Runentreppe mehr. Die blaue Sicherungsanzeige zählt 0/3 bis 3/3; die Winde am Start wird erst nach dem vollständigen Rundweg aktiviert. Nach einer ersten Tal-Einstiegsaufgabe kann die Gebietsaufgabe weiterhin frei gewählt werden. Alte Questabschlüsse und bereits geöffnete Pässe bleiben erhalten. Bereits früher an Q12 gelernte Fachbegriffe werden beim Laden über eine Wissensmarkierung bewahrt; neue Abschlüsse vergeben keine ungeübte Verschachtelung. Gespeicherte Text- und Blockentwürfe bleiben bearbeitbar erhalten.

## Erweiterung Q21–Q26

| Quest | Ort / Geber | Voraussetzungen | Inhalt |
| --- | --- | --- | --- |
| Q21 Nerias wechselnde Wege | Sonnenlichtung / Neria | Q13 | Solange-Schleife, wechselnde Weglängen, null Durchläufe, Fortsetzung |
| Q22 Solange der Wächter steht | Westlicher Wald / Lyra | Q06 und Q21 | Solange Gegner lebt mit erneuter innerer Entscheidung |
| Q23 Branns Brandfolge | Talpatrouille / Brann | Q14 | Vorbereiteten Brand mit direktem Feuer ausnutzen |
| Q24 Zweimal Kälte | Sonnenlichtung / Neria | Q13, Frostmolch aufgenommen | Zustand aufbauen, echte Aktion verhindern |
| Q25 Talas Löschübung | Forscherhain / Tala | Q24, Q08, Q14, Glutling und Frostmolch aufgenommen | Gegner und Verbündeten löschen, getrennte Programme |
| Q26 Der gefrorene Übergang | Sonnenlichtung / Neria | Q24, Frostmolch aufgenommen | Wasser→Eis, begehbarer Übergang |

Frostmolch erscheint nach Q13 nahe Neria bei `(2510, 540)`. Wie jedes andere Arkana muss es ausdrücklich aufgenommen werden und verschwindet dann aus der Welt. Die Teamgröße bleibt zunächst 1, nach Team-Einführung 2 und nach Q19 höchstens 3; der vierte Sammlungsfund vergibt keinen zusätzlichen aktiven Platz. Neue Reihen stehen getrennt mit ihren Voraussetzungen im Journal. Bei demselben Geber bleiben direkte Folgequestbuttons nach Erfolg verfügbar; ortsfremde Folgeaufgaben erfordern die Reise. Alte Quest-IDs und Abschlüsse bleiben bestehen.
