import * as Blockly from 'blockly/core';
import { compilePlayerProgram } from '../programming/PlayerProgram';
import type { VillageJobId } from '../gameplay/VillageJobs';
import { heroBlockAtLine, heroBlockColor, heroToolbox, heroVariables, heroWorkspaceSource, mergeHeroWorkspace } from './HeroBlocks';
import { categoryColorsNeedRefresh, enforceBlockCategoryColors } from './BlockCategoryColors';

/** Shares Blockly, drag/snap, variable menus and serialization with the Arkana editor. */
export class HeroBlockEditor {
  readonly workspace: Blockly.WorkspaceSvg;
  private loading = false;
  private id?: VillageJobId;
  constructor(host: HTMLElement, onChange: () => void) {
    this.workspace = Blockly.inject(host, {
      toolbox: heroToolbox('v01-baker'), renderer: 'zelos', sounds: false, maxBlocks: 250,
      media: new URL('./blockly-media/', document.baseURI).href,
      trashcan: true, move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: .85, minScale: .35, maxScale: 1.4 },
      grid: { spacing: 20, length: 2, colour: '#53716e', snap: false },
    });
    this.workspace.registerToolboxCategoryCallback('HERO_VARIABLES', heroVariables);
    this.workspace.registerButtonCallback('HERO_NEW_VARIABLE', () => Blockly.Variables.createVariableButtonHandler(this.workspace));
    this.workspace.addChangeListener((event) => {
      if (categoryColorsNeedRefresh(event)) enforceBlockCategoryColors(this.workspace, heroBlockColor);
      if (!this.loading && !event.isUiEvent) onChange();
    });
  }
  load(id: VillageJobId, source: string, saved?: string): void {
    const parsed = compilePlayerProgram(source); if (parsed.error) throw new Error(parsed.error);
    this.loading = true;
    try {
      if (this.id !== id) this.workspace.clear();
      this.id = id;
      this.workspace.updateToolbox(heroToolbox(id));
      mergeHeroWorkspace(this.workspace, parsed.nodes!, source, saved);
      enforceBlockCategoryColors(this.workspace, heroBlockColor);
      this.workspace.clearUndo();
    } finally { this.loading = false; }
    this.resize();
  }
  source(): string { return heroWorkspaceSource(this.workspace); }
  save(source: string): string { return JSON.stringify({ ...Blockly.serialization.workspaces.save(this.workspace), cmHeroSource: source }); }
  resize(): void { enforceBlockCategoryColors(this.workspace, heroBlockColor); Blockly.svgResize(this.workspace); }
  closeTransientUi(): void { this.workspace.hideChaff(true); }
  showLine(source: string, line: number): boolean {
    const parsed = compilePlayerProgram(source); if (!parsed.nodes) return false;
    const block = heroBlockAtLine(this.workspace, parsed.nodes, line); if (!block) return false;
    this.closeTransientUi(); this.workspace.highlightBlock(block.id); this.workspace.centerOnBlock(block.id); return true;
  }
  clearHighlight(): void { this.workspace.highlightBlock(null); }
  destroy(): void { this.workspace.dispose(); }
}
