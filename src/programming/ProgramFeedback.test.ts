import { describe, expect, it } from 'vitest';
import { programFeedback } from './ProgramFeedback';
import { compilePlayerProgram } from './PlayerProgram';
import { PlayerRunner } from './PlayerRunner';

describe('Ursache, nächste Handlung und zuverlässige Fehlerstelle', () => {
  it.each([
    ['Diese Laterne brennt bereits.', 'dann-Teil'],
    ['Nimm zuerst eine Ware auf, bevor du ihre Art prüfst.', 'takeGoods'],
    ['Variable „n“ ist nicht deklariert.', 'vor ihrer ersten Verwendung'],
    ['Ausführung angehalten: 512 Kontrollschritte.', 'Zähler'],
    ['Bewegung blockiert: Hier liegt ein Stein.', 'Blickrichtung'],
    ['Noch außer Reichweite.', 'näher'],
  ])('leitet einen konkreten Hinweis aus %s ab', (cause, hint) => {
    expect(programFeedback(`Zeile 7: ${cause}`)).toMatchObject({ cause, line: 7 });
    expect(programFeedback(cause).hint).toContain(hint);
  });
  it('bewahrt unbekannte Ursachen und erfindet keine Fehlerzeile', () => {
    const feedback = programFeedback('Ein neuer Fehler.');
    expect(feedback.cause).toBe('Ein neuer Fehler.'); expect(feedback.line).toBeUndefined();
    expect(feedback.hint).toContain('Nächster Schritt');
  });
  it.each([
    ['while (true) {\n if (true) {\n  nichtAngelegt++;\n }\n}', 3],
    ['let n = 0;\nwhile (n < 1) {\n n = true;\n}', 2],
  ])('meldet die innerste tatsächlich fehlgeschlagene Anweisung, auch bei erneutem Schleifentest', (source, line) => {
    const runner = new PlayerRunner(compilePlayerProgram(source).nodes!, () => false);
    for (let i = 0; i < 600 && !runner.done; i++) runner.next();
    expect(runner.errorLine).toBe(line); expect(runner.error).toMatch(new RegExp(`^Zeile ${line}:`));
    expect(runner.error?.match(/Zeile/g)).toHaveLength(1);
  });
});
