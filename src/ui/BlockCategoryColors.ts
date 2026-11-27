import * as Blockly from 'blockly/core';

export type BlockColor = (type: string) => string | undefined;

/** Reapply category colours to existing instances, including the current library flyout. */
export function enforceBlockCategoryColors(workspace: Blockly.Workspace, color: BlockColor): void {
  const svg = workspace as Blockly.WorkspaceSvg;
  const flyout = typeof svg.getFlyout === 'function' ? svg.getFlyout()?.getWorkspace() : undefined;
  for (const surface of flyout ? [workspace, flyout] : [workspace]) for (const block of surface.getAllBlocks(false)) {
    const expected = color(block.type);
    if (expected && block.getColour() !== expected) block.setColour(expected);
  }
}

/** UI selection can create new flyout instances, while restoration can reuse existing ones. */
export function categoryColorsNeedRefresh(event: Blockly.Events.Abstract): boolean {
  return ([Blockly.Events.BLOCK_CREATE, Blockly.Events.BLOCK_CHANGE, Blockly.Events.FINISHED_LOADING, Blockly.Events.TOOLBOX_ITEM_SELECT] as string[]).includes(event.type);
}
