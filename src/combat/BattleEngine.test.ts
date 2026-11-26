import { describe, expect, it } from 'vitest';
import { BattleEngine } from './BattleEngine';
import { blocksToSource, compileActionPlan } from './DecisionProgram';
import { evaluateCondition } from './Conditions';

describe('BattleEngine', () => {
  it.each([
    [2, 3, true], [3, 3, true], [4, 3, true], [1, 0, true], [1, 6, true],
    [3, 4, true], [5, 3, false], [3, 5, false],
  ])('lässt Rankenhieb bei Ziel (%i, %i) nach Feldentfernung treffen: %s', (x, y, hit) => {
    const battle = new BattleEngine({ konstrukt: { x, y } });
    battle.reset(false, 10, ['moosling']);
    battle.runStep('ATTACK');
    expect(battle.snapshot.enemy.hp).toBe(hit ? 9 : 10);
    expect(battle.snapshot.player).toMatchObject({ x: 1, y: 3 });
    expect(evaluateCondition(battle.snapshot, 'enemyAdjacent', 'moosling')).toBe(Math.abs(x - 1) + Math.abs(y - 3) === 1);
  });
  it.each(['glutling', 'frostmolch', 'felsbock'] as const)('belässt %s im Nahkampf und macht Natur-Typ nicht pauschal zum Fernkämpfer', (actor) => {
    const battle = new BattleEngine({ konstrukt: { x: 3, y: 3 } });
    battle.reset(false, 10, [actor]); battle.runStep('ATTACK');
    expect(battle.snapshot.enemy.hp).toBe(10);
  });
  it('wendet artspezifische Basiswerte an und behält die gewählte Teamreihenfolge', () => {
    const battle = new BattleEngine({ moosling: { x: 4, y: 3 }, glutling: { x: 5, y: 2 } });
    battle.reset(true, 5, ['glutling', 'moosling']);
    expect(battle.snapshot.player.id).toBe('glutling');
    expect(battle.snapshot.player.maxHp).toBe(4); expect(battle.snapshot.companion?.maxHp).toBe(5);
    const frames: { actor: string; hp: number }[] = [];
    battle.runTick({ moosling: { kind: 'action', action: 'ATTACK' }, glutling: { kind: 'action', action: 'ATTACK' } }, false, (frame) => frames.push({ actor: frame.actor, hp: frame.after.enemy.hp }));
    expect(frames).toEqual([{ actor: 'glutling', hp: 3 }, { actor: 'moosling', hp: 2 }]);
  });
  it('führt identische Runden deterministisch aus', () => {
    const first = new BattleEngine();
    const second = new BattleEngine();

    first.runStep('MOVE_TOWARD');
    second.runStep('MOVE_TOWARD');

    expect(first.snapshot).toEqual(second.snapshot);
  });

  it('lässt Moosling nach einem Schleifenplan das Konstrukt besiegen', () => {
    const battle = new BattleEngine();
    ['MOVE_TOWARD', 'MOVE_TOWARD', 'MOVE_TOWARD', 'ATTACK', 'ATTACK', 'ATTACK'].forEach((action) => battle.runStep(action as 'MOVE_TOWARD' | 'ATTACK'));
    const result = battle.snapshot;

    expect(result.outcome).toBe('victory');
    expect(result.enemy.hp).toBe(0);
  });

  it('führt eine Duo-Formation in stabiler Reihenfolge aus', () => {
    const battle = new BattleEngine();
    battle.reset(true, 5);

    for (let index = 0; index < 4; index += 1) battle.runTick({ moosling: { kind: 'action', action: 'MOVE_TOWARD' }, glutling: { kind: 'action', action: 'MOVE_TOWARD' } });
    for (let index = 0; index < 3; index += 1) battle.runTick({ moosling: { kind: 'action', action: 'ATTACK' }, glutling: { kind: 'action', action: 'ATTACK' } });

    expect(battle.snapshot.companion?.name).toBe('Glutling');
    expect(battle.snapshot.outcome).toBe('victory');
  });
});

describe('compileActionPlan', () => {
  it('übersetzt repeat-Blöcke in einen begrenzten Aktionsplan', () => {
    const source = 'repeat(2, () => { moosling.moveTowardEnemy(); }); repeat(3, () => { moosling.attack(); });';
    expect(compileActionPlan(source).steps).toEqual([
      { kind: 'action', action: 'MOVE_TOWARD' }, { kind: 'action', action: 'MOVE_TOWARD' },
      { kind: 'action', action: 'ATTACK' }, { kind: 'action', action: 'ATTACK' }, { kind: 'action', action: 'ATTACK' },
    ]);
  });

  it('wandelt Blockdaten verlustfrei in die Textdarstellung zurück', () => {
    const source = blocksToSource([{ kind: 'action', count: 2, action: 'MOVE_TOWARD' }, { kind: 'action', count: 3, action: 'ATTACK' }]);
    expect(compileActionPlan(source).blocks).toEqual([{ kind: 'action', count: 2, action: 'MOVE_TOWARD' }, { kind: 'action', count: 3, action: 'ATTACK' }]);
  });

  it('erhält Bedingungen in der gemeinsamen Programmstruktur', () => {
    const source = 'repeat(2, () => { if (moosling.enemyAdjacent) { moosling.attack(); } else { moosling.moveTowardEnemy(); } });';
    expect(compileActionPlan(source).blocks).toEqual([{ kind: 'condition', count: 2, whenTrue: 'ATTACK', whenFalse: 'MOVE_TOWARD' }]);
  });

  it('lehnt freie JavaScript-APIs und unbeschränkte Wiederholungen ab', () => {
    expect(compileActionPlan('while (true) { moosling.attack(); }').error).toBeDefined();
    expect(compileActionPlan('repeat(7, () => { moosling.attack(); });').error).toContain('1 bis 6');
  });
});
