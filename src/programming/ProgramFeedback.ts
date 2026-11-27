/** Observable cause and a next action, shared by both programming environments. */
export interface ProgramFeedback {
  cause: string;
  hint: string;
  line?: number;
}

export function programFeedback(message: string, line?: number, fallback?: string): ProgramFeedback {
  const located = message.match(/Zeile\s+(\d+)/i);
  const cause = message.replace(/^(?:Error:\s*)?(?:Zeile\s+\d+:\s*)+/i, '');
  let hint = fallback ?? 'Führe dein Programm mit „Nächster Schritt“ aus. Vergleiche nach jedem Befehl die Figur, die Variablen und das Aufgabenziel.';
  if (/zuerst.*(?:nächsten Laterne|nextLantern)/i.test(cause)) {
    hint = 'Setze „nächste Laterne aufsuchen“ (hero.nextLantern()) in die solange-Schleife vor „Laterne ist aus?“. Im sonst-Teil allein wird dieser Befehl erst nach der Prüfung erreicht.';
  } else if (/brennt bereits/.test(cause)) {
    hint = 'Prüfe nach dem Aufsuchen jeder Laterne „Laterne ist aus?“. Setze „Laterne anzünden“ nur in den dann-Teil.';
  } else if (/Gehe zuerst mit hero.goTo/.test(cause)) {
    hint = 'Setze den genannten „gehe zu“-Befehl direkt vor die Ablage oder Arbeit.';
    if (/obstlager|warenlager/.test(cause)) hint += ' Prüfe bei falls/sonst beide Zweige: Äpfel gehören ins Obstlager, Bücher ins Warenlager.';
  } else if (/zuerst eine Ware/.test(cause)) {
    hint = 'Gehe zum Markt und nimm mit hero.takeGoods() eine Ware auf. Prüfe erst danach innerhalb der Schleife „getragene Ware ist Apfel?“.';
  } else if (/nicht deklariert/.test(cause)) {
    hint = 'Lege die genannte Variable vor ihrer ersten Verwendung an. Achte auf dieselbe Schreibweise und darauf, dass sie auch außerhalb der Schleife verfügbar sein soll.';
  } else if (/bereits mit let/.test(cause)) {
    hint = 'Lege die Variable nur einmal an. Verwende danach „setze … auf“ oder „ändere … um“, um ihren Wert zu ändern.';
  } else if (/Kontrollschritte|Aktionen erreicht|Abbruchbedingung/.test(cause)) {
    hint = 'Prüfe, was sich im Schleifenrumpf verändert: Erhöhe den Zähler nach der Arbeit und kontrolliere, wann die Bedingung falsch wird.';
  } else if (/leere.*(?:Lücke|Programm)|Programm.*leer|Fülle die/.test(cause)) {
    hint = 'Verbinde Befehle unter dem Startblock und fülle alle benötigten Wert- und Bedingungslücken. Lose Blöcke werden weiterhin ignoriert.';
  } else if (/Reichweite/.test(cause)) {
    hint = 'Gehe vor dem Angriff näher zum Ziel. Die erlaubte Reichweite steht beim Angriff in der Bibliothek.';
  } else if (/Bewegung blockiert/.test(cause)) {
    hint = 'Prüfe das Feld vor der Figur und ihre Blickrichtung. Plane einen freien Weg; belegte Felder und Hindernisse können nicht betreten werden.';
  } else if (/Zeile\s+\d+/i.test(message) && /erwartet|unerwartet|unbekannt|erlaubt/i.test(cause)) {
    hint = 'Prüfe die angegebene Zeile und den Befehl unmittelbar davor. Vergleiche Schreibweise, Klammern und Werte mit der Befehlsbibliothek.';
  }
  return { cause, hint, line: located ? Number(located[1]) : line && line > 0 ? line : undefined };
}
