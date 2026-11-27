import { CATEGORY_COLORS } from '../programming/CategoryColors';
import * as Blockly from 'blockly/core';
import * as German from 'blockly/msg/de';
import { attackDescription, availableCommands, COMMAND_CATEGORIES, CONDITION_NAMES, learnedSkills } from '../combat/CommandCatalog';
import { nodesToSource } from '../combat/DecisionProgram';
import type { ArkanId, ConditionId, ProgramNode } from '../combat/types';
import { registerDuplicateMenu } from './DuplicateBlock';
import type { SkillId } from '../gameplay/ArkanaCatalog';
import { ACTIONS, actionForBlock, actionForCommand, actionLabel } from '../combat/ActionCatalog';
import { ABILITIES, isAbility } from '../combat/Abilities';
import { categoryColorsNeedRefresh, enforceBlockCategoryColors } from './BlockCategoryColors';

const CONDITION_BLOCKS: Record<ConditionId, string> = { pathAheadClear: 'cm_if_ahead', enemyAdjacent: 'cm_if', pathRightClear: 'cm_if_path', allyInjured: 'cm_if_injured', enemyBurning: 'cm_if_burning', enemyAlive: 'cm_if_alive', enemyChilled: 'cm_if_chilled', enemyFrozen: 'cm_if_frozen', allyBurning: 'cm_if_ally_burning', waterAhead: 'cm_if_water', iceAhead: 'cm_if_ice' };
const conditionForBlock = (type: string) => (Object.keys(CONDITION_BLOCKS) as ConditionId[]).find((condition) => CONDITION_BLOCKS[condition] === type);
const whileMenus = new WeakMap<Blockly.Workspace, { learned: readonly SkillId[]; drafts: Set<ConditionId> }>();

Blockly.setLocale(Object.entries(German).reduce<Record<string, string>>((messages, [key, value]) => {
  if (typeof value === 'string') messages[key] = value;
  return messages;
}, {}));
registerDuplicateMenu();
const ARKANA_BLOCK_DEFINITIONS = [
  { type: 'cm_start', message0: 'Wenn Programm ausgeführt wird', nextStatement: 'Action', colour: CATEGORY_COLORS.flow, tooltip: 'Nur die hier verbundenen Blöcke werden ausgeführt.' },
  ...(Object.keys(ACTIONS) as (keyof typeof ACTIONS)[]).map((action) => {
    const definition = ACTIONS[action];
    return { type: definition.block, message0: action === 'ATTACK' ? '%1' : definition.label,
      ...(action === 'ATTACK' ? { args0: [{ type: 'field_label_serializable', name: 'ABILITY', text: 'Glutstoß' }] } : {}),
      previousStatement: 'Action', nextStatement: 'Action', colour: action === 'ATTACK' || action === 'IGNITE' || isAbility(action) ? CATEGORY_COLORS.combat : action === 'WAIT' ? CATEGORY_COLORS.flow : CATEGORY_COLORS.movement,
      tooltip: action === 'TURN_LEFT' || action === 'TURN_RIGHT' ? 'Dreht auf demselben Feld um 90°. Jede Drehung ist eine eigene Aktion.' : action === 'MOVE_FORWARD' ? 'Ein Feld in Blickrichtung.' : action === 'MOVE_BACKWARD' ? 'Ein Feld rückwärts, ohne die Blickrichtung zu ändern.' : isAbility(action) ? ABILITIES[action].description : action === 'ATTACK' ? 'Rankenhieb trifft bis zu 3 Felder weit. Glutstoß, Wasserstoß und Steinstoß treffen direkt benachbarte Ziele.' : action === 'WAIT' ? 'Wartet einen Schritt. Zustände und Abklingzeiten laufen weiter.' : action === 'MOVE_TOWARD' ? 'Ein Feld zum nächsten Gegner. Belegte Felder blockieren die Bewegung.' : 'Bewegt das ausgewählte Arkana genau ein Feld in diese Richtung.' };
  }),
  { type: 'cm_while', message0: 'solange %1', args0: [{ type: 'field_dropdown', name: 'CONDITION', options: Object.entries(CONDITION_NAMES).map(([id, name]) => [name, id]) }], message1: '%1', args1: [{ type: 'input_statement', name: 'BODY', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.flow, tooltip: 'Prüft vor jedem Durchlauf neu. Bei nein geht es unter der Schleife weiter; auch null Durchläufe sind möglich.' },
  { type: 'cm_repeat', message0: 'wiederhole %1 mal', args0: [{ type: 'field_number', name: 'COUNT', value: 3, min: 1, max: 6, precision: 1 }], message1: '%1', args1: [{ type: 'input_statement', name: 'BODY', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.flow, tooltip: 'Alle eingerasteten Befehle im Inneren werden wiederholt.' },
  { type: 'cm_if', message0: 'falls Gegner direkt daneben', message1: 'dann %1', args1: [{ type: 'input_statement', name: 'THEN', check: 'Action' }], message2: 'sonst %1', args2: [{ type: 'input_statement', name: 'ELSE', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.senses, tooltip: 'Steht der Gegner direkt neben dem ausgewählten Arkana? Bei ja werden die Befehle unter dann ausgeführt, bei nein die unter sonst.' },
  { type: 'cm_if_ahead', message0: 'falls Weg voraus frei', message1: 'dann %1', args1: [{ type: 'input_statement', name: 'THEN', check: 'Action' }], message2: 'sonst %1', args2: [{ type: 'input_statement', name: 'ELSE', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.senses, tooltip: 'Ist das Feld in Blickrichtung frei? Steine, Kartenränder und andere Wesen ergeben nein.' },
  { type: 'cm_if_path', message0: 'falls Weg rechts frei', message1: 'dann %1', args1: [{ type: 'input_statement', name: 'THEN', check: 'Action' }], message2: 'sonst %1', args2: [{ type: 'input_statement', name: 'ELSE', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.senses, tooltip: 'Ist das rechte Nachbarfeld frei? Steine, Kartenrand und andere Wesen ergeben nein.' },
  ...(['allyInjured', 'enemyBurning', 'enemyAlive', 'enemyChilled', 'enemyFrozen', 'allyBurning', 'waterAhead', 'iceAhead'] as const).map((condition) => ({ type: CONDITION_BLOCKS[condition], message0: `falls ${CONDITION_NAMES[condition]}`, message1: 'dann %1', args1: [{ type: 'input_statement', name: 'THEN', check: 'Action' }], message2: 'sonst %1', args2: [{ type: 'input_statement', name: 'ELSE', check: 'Action' }], previousStatement: 'Action', nextStatement: 'Action', colour: CATEGORY_COLORS.senses, tooltip: 'Prüft den aktuellen Zustand vor der Entscheidung neu.' })),
];
Blockly.defineBlocksWithJsonArray(ARKANA_BLOCK_DEFINITIONS);
const arkanaColors = new Map(ARKANA_BLOCK_DEFINITIONS.map((definition) => [definition.type, definition.colour]));
export const arkanaBlockColor = (type: string): string | undefined => arkanaColors.get(type);

const initWhile = Blockly.Blocks.cm_while.init;
Blockly.Blocks.cm_while.init = function (this: Blockly.Block): void {
  initWhile.call(this);
  (this.getField('CONDITION') as Blockly.FieldDropdown).setOptions(function (this: Blockly.FieldDropdown): [string, string][] {
    const workspace = this.getSourceBlock()?.workspace;
    const root = workspace instanceof Blockly.WorkspaceSvg ? workspace.targetWorkspace ?? workspace : workspace;
    const menu = root ? whileMenus.get(root) : undefined;
    const choices = Object.entries(CONDITION_NAMES).filter(([id]) => !menu || menu.learned.includes(id as SkillId) || menu.drafts.has(id as ConditionId));
    return choices.length ? choices.map(([id, name]) => [`${name}${menu && !menu.learned.includes(id as SkillId) ? ' (Entwurf, noch gesperrt)' : ''}`, id]) : [['Noch keine Abfrage gelernt', 'pathAheadClear']];
  });
};

/** Shared conversion also works on a headless Blockly workspace in tests. */
function programStart(workspace: Blockly.Workspace): Blockly.Block | undefined {
  const starts = workspace.getTopBlocks(false).filter((block) => block.type === 'cm_start' && block.isEnabled());
  const connected = starts.filter((block) => block.getNextBlock());
  if (connected.length > 1) throw new Error('Verbinde dein Programm mit genau einem aktiven Startblock. Leere und deaktivierte Startblöcke werden ignoriert.');
  return connected[0] ?? starts[0];
}
export function workspaceNodes(workspace: Blockly.Workspace): ProgramNode[] {
  const start = programStart(workspace);
  const read = (first: Blockly.Block | null): ProgramNode[] => {
    const nodes: ProgramNode[] = [];
    for (let block = first; block; block = block.getNextBlock()) {
      if (!block.isEnabled()) continue;
      const action = actionForBlock(block.type);
      if (action) nodes.push({ kind: 'action', action });
      else if (block.type === 'cm_while') nodes.push({ kind: 'while', condition: block.getFieldValue('CONDITION') as ConditionId, body: read(block.getInputTargetBlock('BODY')) });
      else if (block.type === 'cm_repeat') nodes.push({ kind: 'repeat', count: Number(block.getFieldValue('COUNT')), body: read(block.getInputTargetBlock('BODY')) });
      else if (conditionForBlock(block.type)) nodes.push({ kind: 'if', ...(block.type === 'cm_if' ? {} : { condition: conditionForBlock(block.type) }), then: read(block.getInputTargetBlock('THEN')), otherwise: read(block.getInputTargetBlock('ELSE')) });
      else throw new Error('Unbekannter Block.');
    }
    return nodes;
  };
  return read(start?.getNextBlock() ?? null);
}

export function blockAtPath(workspace: Blockly.Workspace, path: string): Blockly.Block | null {
  const parts = path.split('.');
  let block = programStart(workspace)?.getNextBlock() ?? null;
  for (let index = 0; index < parts.length; index += 2) {
    const position = Number(parts[index]);
    let sibling = 0;
    while (block && (!block.isEnabled() || sibling < position)) {
      if (block.isEnabled()) sibling++;
      block = block.getNextBlock();
    }
    if (index + 1 < parts.length) block = block?.getInputTargetBlock(parts[index + 1] === 'body' ? 'BODY' : parts[index + 1] === 'then' ? 'THEN' : 'ELSE') ?? null;
  }
  return block;
}

interface BlockState {
  type: string;
  fields?: Record<string, string | number>;
  inputs?: Record<string, { block: BlockState }>;
  next?: { block: BlockState };
  x?: number;
  y?: number;
}

export function loadNodes(workspace: Blockly.Workspace, nodes: readonly ProgramNode[], actor: ArkanId): void {
  const chain = (list: readonly ProgramNode[]): BlockState | undefined => {
    const blocks = list.map((node): BlockState => {
      if (node.kind === 'action') return { type: ACTIONS[node.action].block };
      if (node.kind === 'repeat' || node.kind === 'while') {
        const body = chain(node.body);
        return { type: node.kind === 'while' ? 'cm_while' : 'cm_repeat', fields: node.kind === 'while' ? { CONDITION: node.condition } : { COUNT: node.count }, inputs: body ? { BODY: { block: body } } : {} };
      }
      const then = chain(node.then);
      const otherwise = chain(node.otherwise);
      return { type: CONDITION_BLOCKS[node.condition ?? 'enemyAdjacent'], inputs: { ...(then ? { THEN: { block: then } } : {}), ...(otherwise ? { ELSE: { block: otherwise } } : {}) } };
    });
    for (let index = 0; index < blocks.length - 1; index++) blocks[index].next = { block: blocks[index + 1] };
    return blocks[0];
  };
  const first = chain(nodes);
  Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{ type: 'cm_start', x: 30, y: 30, ...(first ? { next: { block: first } } : {}) }] } }, workspace);
  labelAttacks(workspace, actor);
}

function labelAttacks(workspace: Blockly.Workspace, actor: ArkanId): void {
  for (const block of workspace.getAllBlocks(false)) if (block.type === 'cm_attack') {
    block.setFieldValue(actionLabel('ATTACK', actor), 'ABILITY');
    block.setTooltip(attackDescription(actor));
  }
}

export function snapToolbox(actor: ArkanId, mission: number, skills?: readonly SkillId[]): Blockly.utils.toolbox.ToolboxDefinition {
  const commands = availableCommands(actor, mission, skills);
  const categories = COMMAND_CATEGORIES.filter((category) => commands.some((command) => command.category === category.id));
  return { kind: 'categoryToolbox', contents: [...categories.map((category) => ({
    kind: 'category', name: category.label, colour: category.color,
    contents: [...(category.id === 'flow' ? [{ kind: 'block', type: 'cm_start' }] : []), ...commands.filter((command) => command.category === category.id).map((command) => {
      const action = actionForCommand(command.id === 'move' ? 'moveTowardEnemy' : command.id);
      return { kind: 'block', type: action ? ACTIONS[action].block : command.id === 'condition' ? 'cm_if' : command.id === 'pathCondition' ? 'cm_if_ahead' : command.id === 'while' ? 'cm_while' : command.id in CONDITION_NAMES ? CONDITION_BLOCKS[command.id as ConditionId] : 'cm_repeat', ...(command.id === 'while' ? { fields: { CONDITION: command.syntax(actor).match(/\.(\w+)/)?.[1] ?? 'pathAheadClear' } } : command.id === 'repeat' ? { fields: { COUNT: 2 } } : command.id === 'attack' ? { fields: { ABILITY: actionLabel('ATTACK', actor) } } : {}) };
    })],
  })), ...(!categories.some((category) => category.id === 'flow') ? [{ kind: 'category', name: 'Programmstart', colour: CATEGORY_COLORS.flow, contents: [{ kind: 'block', type: 'cm_start' }] }] : [])] };
}

/** Remove old display labels while retaining connections, positions and IDs. */
export function restoreWorkspaceState(saved: string): Record<string, unknown> {
  return JSON.parse(saved, (key, value: unknown) => {
    if (key === 'fields' && value && typeof value === 'object') {
      const { ACTOR: _oldLabel, ...fields } = value as Record<string, unknown>;
      return fields;
    }
    return value;
  }) as Record<string, unknown>;
}

/** Text edits replace the executable stack; unrelated scratch work stays untouched. */
export function mergeProgramWorkspace(saved: string, nodes: readonly ProgramNode[], actor: ArkanId): Record<string, unknown> {
  const workspace = new Blockly.Workspace();
  try {
    const original = restoreWorkspaceState(saved);
    Blockly.serialization.workspaces.load(original, workspace);
    if (JSON.stringify(workspaceNodes(workspace)) === JSON.stringify(nodes)) return original;
    const start = programStart(workspace);
    const blocks = Blockly.serialization.workspaces.save(workspace).blocks as { blocks?: Record<string, unknown>[] } | undefined;
    const roots = blocks?.blocks ?? [];
    const previous = roots.find((block) => block.id === start?.id);
    const unrelated = roots.filter((block) => block !== previous);
    loadNodes(workspace, nodes, actor);
    const updated = Blockly.serialization.workspaces.save(workspace);
    const fresh = updated.blocks as { blocks: Record<string, unknown>[] };
    const root = fresh.blocks[0];
    if (previous) { root.id = previous.id; root.x = previous.x; root.y = previous.y; }
    return { ...original, blocks: { ...blocks, ...fresh, blocks: [root, ...unrelated] } };
  } finally { workspace.dispose(); }
}

export class SnapEditor {
  readonly workspace: Blockly.WorkspaceSvg;
  private loading = false;
  private actor: ArkanId = 'moosling';
  constructor(host: HTMLElement, onChange: () => void) {
    this.workspace = Blockly.inject(host, {
      toolbox: snapToolbox('moosling', 1), renderer: 'zelos', sounds: false,
      maxBlocks: 150,
      media: new URL('./blockly-media/', document.baseURI).href,
      trashcan: true, move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: true, wheel: false, startScale: .85, minScale: .35, maxScale: 1.4 },
      grid: { spacing: 20, length: 2, colour: '#53716e', snap: false },
    });
    this.workspace.addChangeListener((event) => {
      if (categoryColorsNeedRefresh(event)) enforceBlockCategoryColors(this.workspace, arkanaBlockColor);
      if (!this.loading && !event.isUiEvent) onChange();
    });
  }
  load(nodes: readonly ProgramNode[], actor: ArkanId, mission: number, saved?: string, skills?: readonly SkillId[]): void {
    this.loading = true;
    try {
      this.actor = actor;
      const drafts = new Set<ConditionId>();
      const visit = (list: readonly ProgramNode[]): void => { for (const node of list) { if (node.kind === 'while') { drafts.add(node.condition); visit(node.body); } else if (node.kind === 'repeat') visit(node.body); else if (node.kind === 'if') { visit(node.then); visit(node.otherwise); } } };
      visit(nodes); whileMenus.set(this.workspace, { learned: skills ?? learnedSkills(actor, mission), drafts });
      this.workspace.updateToolbox(snapToolbox(actor, mission, skills));
      if (saved) Blockly.serialization.workspaces.load(mergeProgramWorkspace(saved, nodes, actor), this.workspace);
      else loadNodes(this.workspace, nodes, actor);
      labelAttacks(this.workspace, actor);
      enforceBlockCategoryColors(this.workspace, arkanaBlockColor);
      this.workspace.clearUndo();
    } finally { this.loading = false; }
    this.resize();
  }
  source(): string { return nodesToSource(workspaceNodes(this.workspace), this.actor); }
  save(): string { return JSON.stringify(Blockly.serialization.workspaces.save(this.workspace)); }
  hasLooseBlocks(): boolean {
    const top = this.workspace.getTopBlocks(false);
    return top.some((block) => block.type !== 'cm_start') || top.filter((block) => block.type === 'cm_start').length > 1;
  }
  resize(): void { enforceBlockCategoryColors(this.workspace, arkanaBlockColor); Blockly.svgResize(this.workspace); }
  closeTransientUi(): void { this.workspace.hideChaff(true); }
  setReadOnly(readOnly: boolean): void { this.workspace.setIsReadOnly(readOnly); }
  highlight(path?: string): void { this.workspace.highlightBlock(path ? blockAtPath(this.workspace, path)?.id ?? null : null); }
  showPath(path: string): void {
    const block = blockAtPath(this.workspace, path); if (!block) return;
    this.closeTransientUi(); this.workspace.highlightBlock(block.id); this.workspace.centerOnBlock(block.id);
  }
}
