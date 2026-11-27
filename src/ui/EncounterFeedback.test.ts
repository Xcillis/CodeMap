import { describe, expect, it } from 'vitest';
import { BattleSession } from '../combat/BattleSession';
import { encounterFeedback } from './EncounterFeedback';

describe('Fehlerrückmeldung auch für Arkana-Aufgaben', () => {
  const state = () => new BattleSession(1).snapshot;
  it('zeigt keine Fehler bei normalen Schritten oder beim Sieg', () => {
    expect(encounterFeedback(state(), 'Schritt 1: Beobachte dein Programm.')).toBeUndefined();
    expect(encounterFeedback({ ...state(), outcome: 'victory' }, 'Questziel erreicht!')).toBeUndefined();
  });
  it('nennt bei einem beendeten Programm die beobachtete blockierte Bewegung', () => {
    const result = encounterFeedback({ ...state(), log: ['Bewegung blockiert: Hier liegt ein Stein.'] }, 'Programm beendet. Das Ziel ist noch nicht erreicht.');
    expect(result?.cause).toContain('Stein'); expect(result?.hint).toContain('Blickrichtung');
    expect(result?.line).toBeUndefined();
  });
  it('bewahrt fehlende Lernziele und bietet den aufgabenspezifischen Hinweis an', () => {
    const result = encounterFeedback({ ...state(), outcome: 'incomplete' }, 'Lernziel noch offen: Die innere Schleife fehlt.', 'Wiederhole den Reihenablauf.');
    expect(result?.cause).toContain('innere Schleife'); expect(result?.hint).toContain('Reihenablauf');
  });
});
