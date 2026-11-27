// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { blockAtPath, loadNodes, workspaceNodes, snapToolbox, restoreWorkspaceState, mergeProgramWorkspace } from './SnapEditor';
import { compileActionPlan, nodesToSource } from '../combat/DecisionProgram';
import { BattleSession } from '../combat/BattleSession';
import { getLesson, WORLD_QUESTS } from '../gameplay/WorldQuests';
import { LessonSession } from '../combat/LessonSession';
import { ARKANA_IDS, ARKANA_SPECIES } from '../gameplay/ArkanaCatalog';
import { CATEGORY_COLORS } from '../programming/CategoryColors';

describe('Echte Blockly-Verbindungen', () => {
  it('verwendet für jeden Bibliotheksblock die Farbe seiner Kategorie, unabhängig von der Arkana-Art', () => {
    const workspace = new Blockly.Workspace();
    try {
      for (const actor of ARKANA_IDS) {
        const toolbox = JSON.parse(JSON.stringify(snapToolbox(actor, 0, ARKANA_SPECIES[actor].supported))) as { contents: { colour: string; contents: Blockly.serialization.blocks.State[] }[] };
        for (const category of toolbox.contents) for (const item of category.contents) {
          const created = Blockly.serialization.blocks.append(item, workspace);
          expect(created.getColour(), `${actor}: ${created.type}`).toBe(category.colour); created.dispose();
        }
        loadNodes(workspace, [{ kind: 'action', action: 'ATTACK' }], actor);
        expect(workspace.getAllBlocks(false).find((b) => b.type === 'cm_attack')?.getColour()).toBe(CATEGORY_COLORS.combat);
      }
    } finally { workspace.dispose(); }
  });
  it('erklärt am Angriffsblock die Reichweite des gerade programmierten Arkana', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadNodes(workspace, [{ kind: 'action', action: 'ATTACK' }], 'moosling');
      expect(blockAtPath(workspace, '0')?.tooltip).toContain('Fernangriff bis zu 3 Felder');
      loadNodes(workspace, [{ kind: 'action', action: 'ATTACK' }], 'glutling');
      expect(blockAtPath(workspace, '0')?.tooltip).toContain('Nahkampf auf ein benachbartes Ziel');
    } finally { workspace.dispose(); }
  });
  it('erhält solange-Schleifen, ihre Rümpfe und Zustandsabfragen in beiden Sprachmodi', () => {
    const workspace = new Blockly.Workspace();
    try {
      for (const condition of ['enemyAlive', 'enemyChilled', 'enemyFrozen', 'allyBurning', 'waterAhead', 'iceAhead'] as const) {
        const source = `while (frostmolch.${condition}) { frostmolch.chill(); frostmolch.moveForward(); } frostmolch.extinguishAlly();`;
        const nodes = compileActionPlan(source, 'frostmolch').nodes!;
        loadNodes(workspace, nodes, 'frostmolch');
        expect(blockAtPath(workspace, '0')?.type).toBe('cm_while');
        expect(blockAtPath(workspace, '0.body.1')?.type).toBe('cm_move_forward');
        expect(workspaceNodes(workspace)).toEqual(nodes);
        expect(compileActionPlan(nodesToSource(workspaceNodes(workspace), 'frostmolch'), 'frostmolch').nodes).toEqual(nodes);
      }
      expect(JSON.stringify(snapToolbox('glutling', 0, getLesson('q01-glutspur').allowed))).not.toContain('cm_while');
      expect(JSON.stringify(snapToolbox('glutling', 0, getLesson('q21-solangeweg').allowed))).toContain('cm_while');
      const palette = JSON.stringify(snapToolbox('frostmolch', 0, getLesson('q25-loeschen').allowed));
      expect(palette).toContain('cm_extinguish_ally'); expect(palette).not.toContain('cm_ignite');
      expect(palette).not.toContain('cm_extinguish_enemy');
    } finally { workspace.dispose(); }
  });
  it('ignoriert lose und deaktivierte Blöcke sowie leere Startblöcke und erhält Entwürfe bei Textänderungen', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadNodes(workspace, [{ kind: 'action', action: 'MOVE_FORWARD' }], 'glutling');
      const loose = workspace.newBlock('cm_repeat'); loose.moveBy(520, 180); loose.setFieldValue(6, 'COUNT');
      const unsupported = workspace.newBlock('cm_healing_moss'); loose.getInput('BODY')!.connection!.connect(unsupported.previousConnection!);
      workspace.newBlock('cm_start');
      const disabled = workspace.newBlock('cm_attack'); disabled.setDisabledReason(true, 'user');
      expect(workspaceNodes(workspace)).toEqual([{ kind: 'action', action: 'MOVE_FORWARD' }]);
      const saved = JSON.stringify(Blockly.serialization.workspaces.save(workspace));
      const nodes = compileActionPlan('glutling.turnLeft(); glutling.moveBackward();', 'glutling').nodes!;
      Blockly.serialization.workspaces.load(mergeProgramWorkspace(saved, nodes, 'glutling'), workspace);
      expect(workspaceNodes(workspace)).toEqual(nodes);
      expect(workspace.getBlockById(loose.id)?.getRelativeToSurfaceXY()).toMatchObject({ x: 520, y: 180 });
      expect(workspace.getBlockById(loose.id)?.getInputTargetBlock('BODY')?.id).toBe(unsupported.id);
      expect(workspace.getBlockById(disabled.id)?.isEnabled()).toBe(false);
      expect(blockAtPath(workspace, '1')?.type).toBe('cm_move_backward');
    } finally { workspace.dispose(); }
  });
  it('bietet nur Felsbocks gelernte Schutzblöcke und erhält deren Verbindungen beim Textwechsel', () => {
    const quest = getLesson('q19-deckung');
    const toolbox = snapToolbox('felsbock', 0, quest.allowed) as Blockly.utils.toolbox.ToolboxInfo;
    const learned = JSON.stringify(toolbox);
    const combat = toolbox.contents.find((category) => 'name' in category && category.name === 'Kampf');
    expect(JSON.stringify(combat)).toContain('cm_stone_armor'); expect(JSON.stringify(combat)).toContain('cm_cover_ally'); expect(learned).toContain('Steinstoß');
    expect(learned).not.toContain('cm_healing_moss'); expect(learned).not.toContain('cm_ignite');
    expect(JSON.stringify(snapToolbox('felsbock', 0, ['moveRight']))).not.toContain('cm_cover_ally');
    const workspace = new Blockly.Workspace();
    try {
      const nodes = compileActionPlan('repeat(2, () => { felsbock.coverAlly(); felsbock.stoneArmor(); });', 'felsbock').nodes!;
      loadNodes(workspace, nodes, 'felsbock'); expect(workspaceNodes(workspace)).toEqual(nodes);
      expect(compileActionPlan(nodesToSource(workspaceNodes(workspace), 'felsbock'), 'felsbock').nodes).toEqual(nodes);
    } finally { workspace.dispose(); }
  });
  it('zeigt nur gelernte artspezifische Fähigkeiten und erhält neue Zustandsfragen beim Moduswechsel', () => {
    const lesson = getLesson('q17-teamrollen');
    const fire = JSON.stringify(snapToolbox('glutling', 0, lesson.allowed));
    const nature = JSON.stringify(snapToolbox('moosling', 0, lesson.allowed));
    expect(fire).toContain('cm_ignite'); expect(fire).toContain('Glutstoß'); expect(fire).not.toContain('cm_healing_moss');
    expect(nature).toContain('cm_healing_moss'); expect(nature).not.toContain('cm_bark_guard'); expect(nature).toContain('cm_vine_snare'); expect(nature).toContain('Rankenhieb'); expect(nature).not.toContain('cm_ignite');
    expect(nature).toContain('cm_if_injured'); expect(fire).toContain('cm_if_burning');
    const categories = (snapToolbox('moosling', 0, lesson.allowed) as Blockly.utils.toolbox.ToolboxInfo).contents;
    const combat = categories.find((category) => category.kind === 'category' && 'name' in category && category.name === 'Kampf');
    expect(JSON.stringify(combat)).toContain('cm_healing_moss'); expect(JSON.stringify(combat)).toContain('cm_vine_snare');
    expect(categories.some((category) => category.kind === 'category' && 'name' in category && ['Heilung', 'Unterstützung', 'Schutz'].includes(String(category.name)))).toBe(false);
    for (const actor of ['glutling', 'moosling'] as const) {
      const workspace = new Blockly.Workspace();
      try {
        const source = actor === 'glutling' ? 'if (glutling.enemyBurning) { glutling.flameStrike(); } else { glutling.ignite(); }' : 'if (moosling.allyInjured) { moosling.healingMoss(); } else { moosling.vineSnare(); }';
        const nodes = compileActionPlan(source, actor).nodes!; loadNodes(workspace, nodes, actor);
        expect(workspaceNodes(workspace)).toEqual(nodes); expect(compileActionPlan(nodesToSource(workspaceNodes(workspace), actor), actor).nodes).toEqual(nodes);
      } finally { workspace.dispose(); }
    }
  });
  it('führt alle vier Richtungsblöcke in jeder Questpalette und erhält sie beim Block-/Textwechsel', () => {
    for (const quest of WORLD_QUESTS) for (const actor of ['glutling', 'moosling'] as const) {
      const toolbox = JSON.stringify(snapToolbox(actor, 0, quest.allowed));
      for (const block of ['cm_move_forward', 'cm_move_backward', 'cm_turn_left', 'cm_turn_right']) expect(toolbox, quest.id).toContain(block);
      for (const block of ['cm_move_right', 'cm_move_left', 'cm_move_up', 'cm_move_down']) expect(toolbox, quest.id).not.toContain(block);
      const workspace = new Blockly.Workspace();
      try {
        const source = `${actor}.turnLeft();\n${actor}.moveForward();\n${actor}.moveBackward();\n${actor}.turnRight();`;
        const nodes = compileActionPlan(source, actor).nodes!; loadNodes(workspace, nodes, actor);
        expect(nodesToSource(workspaceNodes(workspace), actor)).toBe(source);
      } finally { workspace.dispose(); }
    }
  });
  it('verbindet echte verschachtelte Schleifen und die Wald-Abfrage ohne Verlust beim Textwechsel', () => {
    const workspace = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_start'); const outer = workspace.newBlock('cm_repeat'); outer.setFieldValue(2, 'COUNT');
      const inner = workspace.newBlock('cm_repeat'); inner.setFieldValue(2, 'COUNT'); const right = workspace.newBlock('cm_move_right');
      const left = workspace.newBlock('cm_move_left'); const leftAgain = workspace.newBlock('cm_move_left'); const up = workspace.newBlock('cm_move_up');
      start.nextConnection!.connect(outer.previousConnection!); outer.getInput('BODY')!.connection!.connect(inner.previousConnection!); inner.getInput('BODY')!.connection!.connect(right.previousConnection!);
      inner.nextConnection!.connect(left.previousConnection!); left.nextConnection!.connect(leftAgain.previousConnection!); leftAgain.nextConnection!.connect(up.previousConnection!);
      const field = getLesson('q10-schachtelkampf'); const session = new LessonSession(field, field.allowed);
      session.execute({ glutling: nodesToSource(workspaceNodes(workspace), 'glutling') }, true); expect(session.snapshot.outcome).toBe('victory');
      const puzzle = getLesson('q13-lichtpfad');
      const source = 'repeat(4, () => { if (glutling.pathAheadClear) { glutling.moveForward(); } else { glutling.turnLeft(); glutling.moveForward(); glutling.turnRight(); } });';
      const nodes = compileActionPlan(source, 'glutling').nodes!; loadNodes(workspace, nodes, 'glutling');
      expect(blockAtPath(workspace, '0.body.0')?.type).toBe('cm_if_ahead'); expect(workspaceNodes(workspace)).toEqual(nodes);
      const trial = new LessonSession(puzzle, puzzle.allowed); trial.execute({ glutling: nodesToSource(workspaceNodes(workspace), 'glutling') }, true); expect(trial.snapshot.outcome).toBe('victory');
      const toolbox = JSON.stringify(snapToolbox('glutling', 0, puzzle.allowed)); expect(toolbox).toContain('cm_if_ahead'); expect(toolbox).not.toContain('cm_attack');
    } finally { workspace.dispose(); }
  });
  it('erhält getrennte Blockprogramme von Moosling und Glutling für Q08', () => {
    const lesson = getLesson('q08-team'); const moosling = new Blockly.Workspace(); const glutling = new Blockly.Workspace();
    try {
      loadNodes(moosling, [{ kind: 'repeat', count: 2, body: [{ kind: 'action', action: 'MOVE_RIGHT' }] }, { kind: 'repeat', count: 2, body: [{ kind: 'action', action: 'ATTACK' }] }], 'moosling');
      loadNodes(glutling, [{ kind: 'repeat', count: 3, body: [{ kind: 'action', action: 'MOVE_RIGHT' }] }, { kind: 'repeat', count: 2, body: [{ kind: 'action', action: 'ATTACK' }] }], 'glutling');
      const programs = { moosling: nodesToSource(workspaceNodes(moosling), 'moosling'), glutling: nodesToSource(workspaceNodes(glutling), 'glutling') };
      const session = new LessonSession(lesson, { moosling: lesson.allowed, glutling: lesson.allowed });
      session.execute(programs, true); expect(session.snapshot.outcome).toBe('victory');
      expect(programs.moosling).not.toContain('glutling'); expect(programs.glutling).not.toContain('moosling');
      for (const actor of ['moosling', 'glutling'] as const) {
        const toolbox = JSON.stringify(snapToolbox(actor, 0, lesson.allowed));
        expect(toolbox).toContain('cm_repeat'); expect(toolbox).toContain('cm_attack'); expect(toolbox).not.toContain('cm_if');
      }
    } finally { moosling.dispose(); glutling.dispose(); }
  });
  it('löst Q06 mit einer Verzweigung im Schleifenrumpf und erhält Anschlüsse beim Textwechsel', () => {
    const lesson = getLesson('q06-waechter'); const workspace = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_start'); const repeat = workspace.newBlock('cm_repeat'); repeat.setFieldValue(5, 'COUNT');
      const choice = workspace.newBlock('cm_if'); const attack = workspace.newBlock('cm_attack'); const move = workspace.newBlock('cm_move_toward');
      start.nextConnection!.connect(repeat.previousConnection!); repeat.getInput('BODY')!.connection!.connect(choice.previousConnection!);
      choice.getInput('THEN')!.connection!.connect(attack.previousConnection!); choice.getInput('ELSE')!.connection!.connect(move.previousConnection!);
      const source = nodesToSource(workspaceNodes(workspace), 'glutling'); const session = new LessonSession(lesson, lesson.allowed);
      session.execute({ glutling: source }, true); expect(session.snapshot).toMatchObject({ outcome: 'victory', lessonTrial: { passed: 2 } });
      loadNodes(workspace, compileActionPlan(source, 'glutling').nodes!, 'glutling');
      expect(nodesToSource(workspaceNodes(workspace), 'glutling')).toBe(source);
      expect(blockAtPath(workspace, '0.body.0.then.0')?.type).toBe('cm_attack');
      expect(blockAtPath(workspace, '0.body.0.otherwise.0')?.type).toBe('cm_move_toward');
      const toolbox = JSON.stringify(snapToolbox('glutling', 0, lesson.allowed));
      expect(toolbox).toContain('cm_repeat'); expect(toolbox).toContain('cm_if'); expect(toolbox).toContain('cm_turn_left'); expect(toolbox).toContain('cm_move_backward'); expect(toolbox).not.toContain('cm_if_ahead');
    } finally { workspace.dispose(); }
  });
  it('löst Q05 mit Angriff und Bewegung in den getrennten if/else-Anschlüssen', () => {
    const lesson = getLesson('q05-aufmerksam'); const workspace = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_start'); const choice = workspace.newBlock('cm_if');
      const attack = workspace.newBlock('cm_attack'); const move = workspace.newBlock('cm_move_toward');
      start.nextConnection!.connect(choice.previousConnection!);
      choice.getInput('THEN')!.connection!.connect(attack.previousConnection!); choice.getInput('ELSE')!.connection!.connect(move.previousConnection!);
      const source = nodesToSource(workspaceNodes(workspace), 'glutling'); const session = new LessonSession(lesson, lesson.allowed);
      session.execute({ glutling: source }, true); expect(session.snapshot.outcome).toBe('victory');
      expect(session.frames.map((frame) => frame.trace?.conditions[0].value)).toEqual([true, false]);
      expect(blockAtPath(workspace, '0.then.0')?.type).toBe('cm_attack'); expect(blockAtPath(workspace, '0.otherwise.0')?.type).toBe('cm_move_toward');
      loadNodes(workspace, compileActionPlan(source, 'glutling').nodes!, 'glutling'); expect(nodesToSource(workspaceNodes(workspace), 'glutling')).toBe(source);
      const toolbox = JSON.stringify(snapToolbox('glutling', 0, lesson.allowed)); expect(toolbox).toContain('cm_if'); expect(toolbox).not.toContain('cm_repeat');
    } finally { workspace.dispose(); }
  });
  it('löst Q04 mit zwei eingerasteten Bewegungen im selben Rumpf und erhält den Block-Text-Wechsel', () => {
    const lesson = getLesson('q04-musterpfad'); const workspace = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_start'); const repeat = workspace.newBlock('cm_repeat'); repeat.setFieldValue(3, 'COUNT');
      const forward = workspace.newBlock('cm_move_forward'); const left = workspace.newBlock('cm_turn_left');
      const up = workspace.newBlock('cm_move_forward'); const right = workspace.newBlock('cm_turn_right');
      start.nextConnection!.connect(repeat.previousConnection!); repeat.getInput('BODY')!.connection!.connect(forward.previousConnection!);
      forward.nextConnection!.connect(left.previousConnection!); left.nextConnection!.connect(up.previousConnection!); up.nextConnection!.connect(right.previousConnection!);
      const source = nodesToSource(workspaceNodes(workspace), 'glutling'); const parsed = compileActionPlan(source, 'glutling');
      const session = new LessonSession(lesson, lesson.allowed); session.execute({ glutling: source }, true);
      expect(session.snapshot).toMatchObject({ outcome: 'victory', tick: 11, player: { x: 4, y: 1, facing: 'north' } });
      loadNodes(workspace, parsed.nodes!, 'glutling'); expect(nodesToSource(workspaceNodes(workspace), 'glutling')).toBe(source);
      const toolbox = JSON.stringify(snapToolbox('glutling', 0, lesson.allowed));
      expect(toolbox).toContain('cm_repeat'); expect(toolbox).toContain('cm_turn_left'); expect(toolbox).not.toContain('cm_if'); expect(toolbox).not.toContain('cm_attack');
    } finally { workspace.dispose(); }
  });
  it('bietet den Startblock ohne Schleifenfreigabe an und serialisiert gerichtete Bewegungen', () => {
    const lesson = getLesson('q01-glutspur');
    const toolbox = JSON.stringify(snapToolbox('glutling', 0, lesson.allowed));
    expect(toolbox).toContain('cm_start'); expect(toolbox).toContain('cm_move_forward'); expect(toolbox).toContain('cm_turn_left');
    expect(toolbox).not.toContain('cm_repeat'); expect(toolbox).not.toContain('cm_attack'); expect(toolbox).not.toContain('cm_if');
    const nodes = compileActionPlan('glutling.moveForward(); glutling.moveForward(); glutling.turnLeft(); glutling.moveForward();', 'glutling').nodes!;
    const workspace = new Blockly.Workspace();
    try { loadNodes(workspace, nodes, 'glutling'); expect(workspaceNodes(workspace)).toEqual(nodes); }
    finally { workspace.dispose(); }
  });
  it('findet den aktiven Block über verschachtelte Zweige und ignoriert deaktivierte Geschwister', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadNodes(workspace, [
        { kind: 'action', action: 'ATTACK' },
        { kind: 'repeat', count: 2, body: [{ kind: 'if', then: [{ kind: 'action', action: 'ATTACK' }], otherwise: [{ kind: 'action', action: 'MOVE_TOWARD' }] }] },
      ], 'moosling');
      const first = blockAtPath(workspace, '0')!;
      expect(first.type).toBe('cm_attack');
      expect(blockAtPath(workspace, '1.body.0.then.0')?.type).toBe('cm_attack');
      expect(blockAtPath(workspace, '1.body.0.otherwise.0')?.type).toBe('cm_move_toward');
      first.setDisabledReason(true, 'test');
      expect(blockAtPath(workspace, '0.body.0.otherwise.0')?.type).toBe('cm_move_toward');
      expect(blockAtPath(workspace, '99')).toBeNull();
    } finally { workspace.dispose(); }
  });
  it('beschriftet Blöcke ohne Objektnamen und qualifiziert nur den Textcode', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadNodes(workspace, [{ kind: 'action', action: 'ATTACK' }, { kind: 'if', then: [{ kind: 'action', action: 'MOVE_TOWARD' }], otherwise: [] }], 'glutling');
      const labels = workspace.getAllBlocks(false).map((block) => block.toString()).join(' ');
      expect(labels).toContain('Glutstoß');
      expect(labels).toContain('zum nächsten Gegner gehen');
      expect(labels).not.toMatch(/moosling|glutling/);
      expect(nodesToSource(workspaceNodes(workspace), 'glutling')).toContain('glutling.flameStrike()');
      expect(nodesToSource(workspaceNodes(workspace), 'glutling')).toContain('glutling.moveTowardEnemy()');
      expect(JSON.stringify(snapToolbox('glutling', 3))).not.toContain('ACTOR');
    } finally { workspace.dispose(); }
  });

  it('lädt ältere Entwürfe mit ACTOR-Feldern ohne Verbindungsverlust', () => {
    const saved = JSON.stringify({ blocks: { languageVersion: 0, blocks: [{ type: 'cm_start', x: 40, y: 60, next: { block: { type: 'cm_repeat', fields: { COUNT: 2 }, inputs: { BODY: { block: { type: 'cm_attack', fields: { ACTOR: 'moosling' } } } } } } }] } });
    const workspace = new Blockly.Workspace();
    try {
      Blockly.serialization.workspaces.load(restoreWorkspaceState(saved), workspace);
      expect(workspaceNodes(workspace)).toEqual([{ kind: 'repeat', count: 2, body: [{ kind: 'action', action: 'ATTACK' }] }]);
      expect(JSON.stringify(Blockly.serialization.workspaces.save(workspace))).not.toContain('ACTOR');
    } finally { workspace.dispose(); }
  });
  it('rastet mehrere Aktionen in einen Wiederholungsblock ein und führt sie aus', () => {
    const workspace = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_start');
      const repeat = workspace.newBlock('cm_repeat'); repeat.setFieldValue(3, 'COUNT');
      const move = workspace.newBlock('cm_move_toward');
      const attack = workspace.newBlock('cm_attack');
      start.nextConnection!.connect(repeat.previousConnection!);
      repeat.getInput('BODY')!.connection!.connect(move.previousConnection!);
      move.nextConnection!.connect(attack.previousConnection!);
      const nodes = workspaceNodes(workspace);
      expect(nodes).toEqual([{ kind: 'repeat', count: 3, body: [{ kind: 'action', action: 'MOVE_TOWARD' }, { kind: 'action', action: 'ATTACK' }] }]);
      const session = new BattleSession(1);
      session.execute({ moosling: nodesToSource(nodes, 'moosling') }, true);
      expect(session.snapshot.tick).toBe(6);
    } finally { workspace.dispose(); }
  });
  it('erhält geschachtelte Schleifen und Bedingungen beim Block-Text-Roundtrip', () => {
    const source = 'repeat(2, () => { repeat(2, () => { if (moosling.enemyAdjacent) { moosling.attack(); } else { moosling.moveTowardEnemy(); } }); });';
    const parsed = compileActionPlan(source, 'moosling');
    const workspace = new Blockly.Workspace();
    try {
      loadNodes(workspace, parsed.nodes!, 'moosling');
      expect(workspaceNodes(workspace)).toEqual(parsed.nodes);
      expect(compileActionPlan(nodesToSource(workspaceNodes(workspace), 'moosling'), 'moosling').nodes).toEqual(parsed.nodes);
    } finally { workspace.dispose(); }
  });
  it('nimmt abgetrennte Blöcke nicht in den Ablauf auf und erlaubt einen leeren Start', () => {
    const workspace = new Blockly.Workspace();
    try {
      workspace.newBlock('cm_start'); workspace.newBlock('cm_attack');
      expect(workspaceNodes(workspace)).toEqual([]);
      const state = Blockly.serialization.workspaces.save(workspace);
      Blockly.serialization.workspaces.load(state, workspace);
      expect(workspace.getTopBlocks(false)).toHaveLength(2);
    } finally { workspace.dispose(); }
  });
  it('filtert auch die echte Blockly-Palette nach gelernten Fähigkeiten', () => {
    expect(JSON.stringify(snapToolbox('moosling', 1))).not.toContain('cm_if');
    expect(JSON.stringify(snapToolbox('moosling', 2))).toContain('cm_if');
    expect(JSON.stringify(snapToolbox('glutling', 3))).not.toContain('cm_if');
    expect(JSON.stringify(snapToolbox('glutling', 2, ['moveTowardEnemy', 'attack', 'repeat', 'enemyAdjacent']))).toContain('cm_if');
    expect(JSON.stringify(snapToolbox('glutling', 2, []))).not.toContain('cm_attack');
  });
});
