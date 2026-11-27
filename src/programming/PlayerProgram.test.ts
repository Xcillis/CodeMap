import { describe, expect, it } from 'vitest';
import { compilePlayerProgram } from './PlayerProgram';
import { PlayerRunner, type PlayerStep } from './PlayerRunner';

function run(source: string) {
  const parsed = compilePlayerProgram(source); expect(parsed.error).toBeUndefined();
  const runner = new PlayerRunner(parsed.nodes!, () => 3); const steps: PlayerStep[] = [];
  for (let i = 0; i < 1100 && !runner.done; i++) { const step = runner.next(); if (step) steps.push(step); }
  return { runner, steps };
}
describe('Sicheres Programm der Spielfigur', () => {
  it('erklärt Variablen, Zuweisungen und lebende while-Bedingungen in einzelnen Schritten', () => {
    const { runner, steps } = run('let geliefert = 0; let benoetigt = hero.waterNeeded; while (geliefert < benoetigt) { geliefert = geliefert + 1; }');
    expect(runner.error).toBeUndefined(); expect(runner.variables).toEqual({ geliefert: 3, benoetigt: 3 });
    expect(steps.filter((step) => step.kind === 'condition').map((step) => step.kind === 'condition' && step.value)).toEqual([true, true, true, false]);
  });
  it('achtet auf Block-Sichtbarkeit und erhält Kommentare und Zeilennummern ohne Codeauswertung', () => {
    const { runner, steps } = run('// Los\nlet x = 0;\nif (true) { let x = 2; x++; }\nx += 1;');
    expect(runner.variables).toEqual({ x: 1 }); expect(steps[0].line).toBe(2);
    expect(steps.some((step) => step.kind === 'variable' && step.value === 3)).toBe(true);
  });
  it.each(['window.alert(1);', 'eval("1");', 'hero.constructor();', 'hero.goTo.constructor();', 'let x = document.body;', 'let x = [];', 'for (;;) {}', 'import x from "y";', 'let __proto__ = 0;'])('sperrt Host-Zugriff und nicht erlaubte Syntax: %s', (source) => {
    expect(compilePlayerProgram(source).error).toBeDefined();
  });
  it('begrenzt auch leere Endlosschleifen und wiederholte Aktionen', () => {
    const empty = run('while (true) {}'); expect(empty.runner.error).toContain('512'); expect(empty.steps.length).toBeLessThanOrEqual(512);
    const actions = run('while (true) { hero.fillBucket(); }'); expect(actions.runner.error).toContain('64 Aktionen');
    expect(actions.steps.filter((step) => step.kind === 'action')).toHaveLength(64);
  });
  it('weist unbekannte Variablen und übergroße Werte zurück und stoppt sofort', () => {
    expect(run('zaehler++;').runner.error).toContain('nicht deklariert');
    expect(run('let x = 10000; x++;').runner.error).toContain('10000');
    const { runner } = run('let x = 0;'); runner.stop(); expect(runner.next()).toBeUndefined();
  });
});
