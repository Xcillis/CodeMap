// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { enforceBlockCategoryColors, categoryColorsNeedRefresh } from './BlockCategoryColors';
import { heroBlockColor } from './HeroBlocks';
import { arkanaBlockColor } from './SnapEditor';
import { CATEGORY_COLORS } from '../programming/CategoryColors';

describe('Kategoriefarben vorhandener Blockly-Instanzen', () => {
  it('korrigiert abweichende Farben in Programm und Bibliothek ohne IDs, Werte oder Verbindungen zu ändern', () => {
    const workspace = new Blockly.Workspace(); const flyout = new Blockly.Workspace();
    try {
      const start = workspace.newBlock('cm_hero_start'); const condition = workspace.newBlock('cm_hero_if');
      start.nextConnection!.connect(condition.previousConnection!);
      const libraryIf = flyout.newBlock('cm_hero_if_else'); const sensor = flyout.newBlock('cm_hero_lanternOff');
      condition.setColour('#8960b6'); libraryIf.setColour('#8960b6'); start.setColour('#d6a728');
      const id = condition.id; const before = Blockly.serialization.workspaces.save(workspace);
      const withFlyout = Object.assign(workspace, { getFlyout: () => ({ getWorkspace: () => flyout }) });
      enforceBlockCategoryColors(withFlyout, heroBlockColor);
      expect(condition.getColour()).toBe(CATEGORY_COLORS.flow); expect(libraryIf.getColour()).toBe(CATEGORY_COLORS.flow);
      expect(start.getColour()).toBe(CATEGORY_COLORS.flow); expect(sensor.getColour()).toBe(CATEGORY_COLORS.senses);
      expect(condition.id).toBe(id); expect(start.getNextBlock()).toBe(condition);
      expect(Blockly.serialization.workspaces.save(workspace)).toEqual(before);
      enforceBlockCategoryColors(withFlyout, heroBlockColor); expect(condition.id).toBe(id);
    } finally { workspace.dispose(); flyout.dispose(); }
  });
  it('vereinheitlicht auch alte Arkana-Angriffsfarben und reagiert auf Laden und Bibliothekswechsel', () => {
    const workspace = new Blockly.Workspace();
    try {
      const attack = workspace.newBlock('cm_attack'); attack.setColour('#559168');
      enforceBlockCategoryColors(workspace, arkanaBlockColor); expect(attack.getColour()).toBe(CATEGORY_COLORS.combat);
      for (const type of [Blockly.Events.BLOCK_CREATE, Blockly.Events.BLOCK_CHANGE, Blockly.Events.FINISHED_LOADING, Blockly.Events.TOOLBOX_ITEM_SELECT]) {
        expect(categoryColorsNeedRefresh({ type } as Blockly.Events.Abstract)).toBe(true);
      }
      expect(categoryColorsNeedRefresh({ type: Blockly.Events.VIEWPORT_CHANGE } as Blockly.Events.Abstract)).toBe(false);
    } finally { workspace.dispose(); }
  });
});
