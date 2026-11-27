// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { heroBlockAtLine, heroToolbox, heroVariables, heroWorkspaceSource, loadHeroNodes, mergeHeroWorkspace, playerNodesSource } from './HeroBlocks';
import { compilePlayerProgram } from '../programming/PlayerProgram';
import { VILLAGE_SOLUTIONS } from '../test/villageSolutions';
import { getVillageJob, VILLAGE_JOB_IDS } from '../gameplay/VillageJobs';
import { VillageJobSession } from '../gameplay/VillageJobSession';
import { JOB_STATIONS } from '../gameplay/VillageJobs';
import { duplicateBlock } from './DuplicateBlock';
import { CATEGORY_COLORS } from '../programming/CategoryColors';

describe('Dorfprogramme aus verbundenen Blöcken', () => {
  it('findet Fehlerstellen im verschachtelten verbundenen Programm und ignoriert lose Blöcke', () => {
    const workspace = new Blockly.Workspace();
    try {
      const source = '// Los\nlet n = 0;\nwhile (n < 1) {\n if (hero.lanternOff) {\n  hero.lightLantern();\n } else {\n  hero.nextLantern();\n }\n n++;\n}';
      const nodes = compilePlayerProgram(source).nodes!; loadHeroNodes(workspace, nodes);
      workspace.newBlock('cm_hero_nextLantern');
      expect(heroBlockAtLine(workspace, nodes, 4)?.type).toBe('cm_hero_if_else');
      expect(heroBlockAtLine(workspace, nodes, 7)?.type).toBe('cm_hero_nextLantern');
      expect(heroBlockAtLine(workspace, nodes, 9)?.type).toBe('cm_hero_change');
      expect(heroBlockAtLine(workspace, nodes, 1)).toBeUndefined();
    } finally { workspace.dispose(); }
  });
  it('zeigt den Zähler in der Bäckervorlage und bei allen Erhöhungsschreibweisen als ändere-Block', () => {
    const workspace = new Blockly.Workspace();
    try {
      for (const source of [getVillageJob('v01-baker').starter, 'let geliefert = 0; geliefert = geliefert + 1;', 'let geliefert = 0; geliefert++;']) {
        loadHeroNodes(workspace, compilePlayerProgram(source).nodes!);
        const change = workspace.getAllBlocks(false).find((b) => b.type === 'cm_hero_change');
        expect(change).toBeTruthy(); expect(change!.getInputTargetBlock('VALUE')?.getFieldValue('VALUE')).toBe(1);
        expect(workspace.getAllBlocks(false).some((b) => b.type === 'cm_hero_set')).toBe(false);
      }
      loadHeroNodes(workspace, compilePlayerProgram('let x = 0; let y = 2; x = y + 1; x = x - 1; x = 4;').nodes!);
      expect(workspace.getAllBlocks(false).filter((b) => b.type === 'cm_hero_set')).toHaveLength(3);
      expect(workspace.getAllBlocks(false).some((b) => b.type === 'cm_hero_change')).toBe(false);
    } finally { workspace.dispose(); }
  });
  it('stellt bereits gespeicherte Zählerblöcke um und erhält ihre IDs, Werte und folgenden Befehle', () => {
    const workspace = new Blockly.Workspace();
    try {
      const source = 'let geliefert = 0; geliefert = geliefert + 1; hero.pickUpFlour();';
      loadHeroNodes(workspace, compilePlayerProgram(source).nodes!);
      const snapshot = Blockly.serialization.workspaces.save(workspace);
      const start = (snapshot.blocks as { blocks: Blockly.serialization.blocks.State[] }).blocks[0];
      const old = start.next!.block!.next!.block!;
      const originalValue = old.inputs!.VALUE;
      old.type = 'cm_hero_set'; old.inputs = { VALUE: { block: { type: 'cm_hero_binary', fields: { OP: '+' }, inputs: {
        LEFT: { block: { type: 'cm_hero_variable', fields: { VAR: old.fields!.VAR } } }, RIGHT: originalValue,
      } } } };
      const nextId = old.next!.block!.id;
      mergeHeroWorkspace(workspace, compilePlayerProgram(source).nodes!, source, JSON.stringify({ ...snapshot, cmHeroSource: source }));
      const upgraded = workspace.getBlockById(old.id!)!;
      expect(upgraded.type).toBe('cm_hero_change'); expect(upgraded.getInputTargetBlock('VALUE')?.getFieldValue('VALUE')).toBe(1);
      expect(upgraded.getNextBlock()?.id).toBe(nextId); expect(heroWorkspaceSource(workspace)).toContain('geliefert += 1;');
    } finally { workspace.dispose(); }
  });
  it.each(VILLAGE_JOB_IDS)('überträgt %s verlustfrei zwischen Text und Blöcken und besteht alle Situationen', (id) => {
    const workspace = new Blockly.Workspace();
    try {
      const original = compilePlayerProgram(VILLAGE_SOLUTIONS[id]);
      loadHeroNodes(workspace, original.nodes!);
      const generated = heroWorkspaceSource(workspace); const compiled = compilePlayerProgram(generated);
      expect(compiled.error).toBeUndefined();
      expect(playerNodesSource(compiled.nodes!)).toBe(playerNodesSource(original.nodes!));
      const snapshot = Blockly.serialization.workspaces.save(workspace); workspace.clear(); Blockly.serialization.workspaces.load(snapshot, workspace);
      expect(heroWorkspaceSource(workspace)).toBe(generated);
      for (let trial = 0; trial < (id === 'v01-baker' ? 1 : 3); trial++) {
        const session = new VillageJobSession(id, trial); expect(session.start(generated)).toBe(true);
        let position: { x: number; y: number } = JOB_STATIONS.lager;
        for (let steps = 0; steps < 600 && session.status === 'running'; steps++) {
          const step = session.next();
          if (step?.kind === 'action') { position = session.movementTarget() ?? position; session.completeAction(position); }
        }
        expect(session.status, session.message).toBe('success');
      }
    } finally { workspace.dispose(); }
  });
  it('ignoriert lose Blöcke, meldet angeschlossene leere Werte und kopiert einen Schleifenrumpf mit', () => {
    const workspace = new Blockly.Workspace();
    try {
      loadHeroNodes(workspace, compilePlayerProgram(VILLAGE_SOLUTIONS['v02-garden']).nodes!);
      const before = heroWorkspaceSource(workspace);
      const loose = workspace.newBlock('cm_hero_set');
      expect(heroWorkspaceSource(workspace)).toBe(before);
      const loop = workspace.getAllBlocks(false).find((b) => b.type === 'cm_hero_while')!;
      const duplicate = duplicateBlock(loop)!;
      expect(duplicate.type).toBe('cm_hero_while'); expect(duplicate.getInputTargetBlock('BODY')?.type).toBe('cm_hero_goTo');
      expect(heroWorkspaceSource(workspace)).toBe(before);
      const start = workspace.getTopBlocks(false).find((b) => b.type === 'cm_hero_start')!;
      start.nextConnection!.disconnect(); start.nextConnection!.connect(loose.previousConnection!);
      expect(() => heroWorkspaceSource(workspace)).toThrow('Wert- oder Bedingungslücke');
    } finally { workspace.dispose(); }
  });
  it('bietet eigene Variablen samt Anlegen, Setzen und Ändern und filtert Befehle je Auftrag', () => {
    const workspace = new Blockly.Workspace();
    try {
      workspace.getVariableMap().createVariable('meineZahl');
      const palette = JSON.stringify(heroVariables(workspace));
      expect(palette).toContain('Neue Variable'); expect(palette).toContain('cm_hero_let'); expect(palette).toContain('cm_hero_set'); expect(palette).toContain('cm_hero_change');
      const baker = JSON.stringify(heroToolbox('v01-baker')); const lamps = JSON.stringify(heroToolbox('v04-lanterns'));
      expect(baker).toContain('Variablen'); expect(baker).not.toContain('cm_hero_while'); expect(baker).not.toContain('lightLantern');
      expect(lamps).toContain('cm_hero_while'); expect(lamps).toContain('cm_hero_lanternOff'); expect(lamps).not.toContain('pickUpFlour');
    } finally { workspace.dispose(); }
  });
  it('kann sämtliche Bibliotheksvorlagen einschließlich dynamischer Variablen als echte Blöcke erstellen', () => {
    const workspace = new Blockly.Workspace();
    try {
      workspace.getVariableMap().createVariable('meineZahl');
      for (const id of VILLAGE_JOB_IDS) {
        const definition = JSON.parse(JSON.stringify(heroToolbox(id))) as { contents: { colour: string; contents?: Blockly.serialization.blocks.State[] }[] };
        for (const category of definition.contents) for (const item of category.contents ?? []) {
          const created = Blockly.serialization.blocks.append(item, workspace); expect(created.type).toBe(item.type); expect(created.getColour(), created.type).toBe(category.colour); created.dispose();
        }
      }
      for (const item of heroVariables(workspace)) if (item.kind === 'block') {
        const created = Blockly.serialization.blocks.append(item as Blockly.serialization.blocks.State, workspace);
        expect(created.getColour()).toBe(CATEGORY_COLORS.variables);
        if (created.type !== 'cm_hero_variable') expect(created.getInputTargetBlock('VALUE')?.type).toBe('cm_hero_number');
        created.dispose();
      }
    } finally { workspace.dispose(); }
  });
  it('erhält Ausdrücke, Zuweisungen und lokale Variablen und begrenzt Programme auf einen verbundenen Start', () => {
    const workspace = new Blockly.Workspace();
    try {
      const source = 'let anzahl = 2; while ((anzahl > 0) && !false) { let rest = anzahl - 1; anzahl = rest; if (anzahl === 1) { hero.nextLantern(); } else { hero.lightLantern(); } }';
      const parsed = compilePlayerProgram(source); loadHeroNodes(workspace, parsed.nodes!);
      expect(playerNodesSource(compilePlayerProgram(heroWorkspaceSource(workspace)).nodes!)).toBe(playerNodesSource(parsed.nodes!));
      const second = workspace.newBlock('cm_hero_start'); const action = workspace.newBlock('cm_hero_lightLantern'); second.nextConnection!.connect(action.previousConnection!);
      expect(() => heroWorkspaceSource(workspace)).toThrow('genau einem Startblock');
    } finally { workspace.dispose(); }
  });
  it('behält lose Blöcke und eigene Variablen bei Textänderungen und unvollständige Entwürfe beim Wiederöffnen', () => {
    const workspace = new Blockly.Workspace();
    try {
      const source = 'let geliefert = 0;'; loadHeroNodes(workspace, compilePlayerProgram(source).nodes!);
      const loose = workspace.newBlock('cm_hero_while'); loose.moveBy(600, 180);
      const looseId = loose.id; const saved = JSON.stringify({ ...Blockly.serialization.workspaces.save(workspace), cmHeroSource: source });
      const next = 'let eigeneZahl = 0; eigeneZahl += 1;';
      mergeHeroWorkspace(workspace, compilePlayerProgram(next).nodes!, next, saved);
      expect(heroWorkspaceSource(workspace)).toContain('eigeneZahl'); expect(workspace.getBlockById(looseId)).toBeTruthy();
      expect(workspace.getVariableMap().getVariable('eigeneZahl')).toBeTruthy();
      const first = workspace.getTopBlocks(false).find((b) => b.type === 'cm_hero_start')!;
      first.nextConnection!.disconnect(); const incomplete = workspace.newBlock('cm_hero_set'); first.nextConnection!.connect(incomplete.previousConnection!);
      const incompleteId = incomplete.id; const pending = JSON.stringify({ ...Blockly.serialization.workspaces.save(workspace), cmHeroSource: next });
      workspace.clear(); mergeHeroWorkspace(workspace, compilePlayerProgram(next).nodes!, next, pending);
      expect(workspace.getBlockById(incompleteId)).toBeTruthy(); expect(() => heroWorkspaceSource(workspace)).toThrow('Wert- oder Bedingungslücke');
    } finally { workspace.dispose(); }
  });
});
