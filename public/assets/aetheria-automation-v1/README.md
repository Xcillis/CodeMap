# Auenquell – Automatisierungsobjekte und Dorfpersonen

Originale, mit dem eingebauten Imagegen-Werkzeug für CodeMap erzeugte PNG-Atlanten. Keine zugekauften oder aus anderen Spielen übernommenen Grafiken. Die Figuren und Objekte übernehmen die vorhandene warme HD-2D-Palette mit Holz, Creme und Türkis.

- `props.png`: Mehlsack, Wassereimer, Apfelkiste, Bücherkiste und dieselbe Laterne aus beziehungsweise an. Das erste Ergebnis hatte einen hellen Hintergrund; ein gezielter Imagegen-Bearbeitungsschritt hat ihn entfernt. Die ausgewählte PNG besitzt einen echten Alphakanal mit transparenten Randpixeln.
- `people.png`: Bäcker Bero, Händler Ivo und Laternenwärterin Lene. Pia und alle bisherigen Dorfbewohner verwenden weiterhin ihre vorhandenen Assets.
- `frames.json`: Vermessene Ausschnitte und SHA-256 der unveränderten ausgewählten PNG-Dateien. Die Ausschnitte wurden aus den Alpha-Grenzen innerhalb der Rasterzellen bestimmt. Phaser registriert diese Frames; zur Laufzeit werden keine Bilder bearbeitet.
- `prompts.json`: Vollständige Generierungs- und Bearbeitungsanweisungen. Verwendet wurde der eingebaute `image_gen`-Pfad, keine externe Bild-API und kein CLI-Fallback.

Die sichtbare räumliche Beleuchtung entsteht aus der Spielwelt-Lichtmaske, nicht aus großflächig in die Laterne eingebrannten Halos. Figuren werden mit etwa 70 Weltpixeln Höhe eingebunden, Gegenstände mit 25–48 und Laternen mit 110; Möbel und Spielfiguren behalten ihre bisherigen Maßstäbe.
