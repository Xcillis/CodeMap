import { CATEGORY_COLORS } from '../programming/CategoryColors';
import * as Blockly from 'blockly/core';
import * as German from 'blockly/msg/de';
import { getVillageJob, JOB_STATIONS, type VillageJobId } from '../gameplay/VillageJobs';
import type { Expression, PlayerNode } from '../programming/PlayerProgram';
import { registerDuplicateMenu } from './DuplicateBlock';

Blockly.setLocale(Object.fromEntries(Object.entries(German).filter((entry): entry is [string, string] => typeof entry[1] === 'string')));
registerDuplicateMenu();
export const HERO_ACTION_LABELS = {
  goTo: 'gehe zu', pickUpFlour: 'Mehlsack aufnehmen', deliverFlour: 'Mehlsack abliefern', fillBucket: 'Wasser holen', waterGarden: 'Garten bewässern',
  takeGoods: 'Ware aufnehmen', storeFruit: 'Apfel ablegen', storeOther: 'Buch ablegen', nextLantern: 'nächste Laterne aufsuchen', lightLantern: 'Laterne anzünden',
};
export const HERO_QUERY_LABELS = { waterNeeded: 'benötigte Eimer', goodsAvailable: 'Waren vorhanden?', isApple: 'getragene Ware ist Apfel?', lanternOff: 'Laterne ist aus?', lanternCount: 'Anzahl der Laternen' };
const variableField = { type: 'field_variable', name: 'VAR', variable: 'geliefert' };
const valueInput = (name: string) => ({ type: 'input_value', name });
const statementInput = (name: string) => ({ type: 'input_statement', name, check: 'HeroAction' });
const statement = { previousStatement: 'HeroAction', nextStatement: 'HeroAction' };
const HERO_BLOCK_DEFINITIONS = [
  { type: 'cm_hero_start', message0: 'Wenn Programm ausgeführt wird', nextStatement: 'HeroAction', colour: CATEGORY_COLORS.flow },
  ...Object.entries(HERO_ACTION_LABELS).map(([method, label]) => ({ type: `cm_hero_${method}`, message0: method === 'goTo' ? `${label} %1` : label,
    ...(method === 'goTo' ? { args0: [valueInput('TARGET')] } : {}), ...statement, colour: method === 'goTo' || method === 'nextLantern' ? CATEGORY_COLORS.movement : CATEGORY_COLORS.work, tooltip: `hero.${method} · Steuert deine eigene Spielfigur.` })),
  ...Object.entries(HERO_QUERY_LABELS).map(([name, label]) => ({ type: `cm_hero_${name}`, message0: label, output: name === 'waterNeeded' || name === 'lanternCount' ? 'Number' : 'Boolean', colour: CATEGORY_COLORS.senses })),
  { type: 'cm_hero_let', message0: 'lege Variable %1 an mit %2', args0: [variableField, valueInput('VALUE')], ...statement, colour: CATEGORY_COLORS.variables, tooltip: 'Entspricht let: Eine Variable anlegen und ihr den Anfangswert geben.' },
  { type: 'cm_hero_set', message0: 'setze %1 auf %2', args0: [variableField, valueInput('VALUE')], ...statement, colour: CATEGORY_COLORS.variables, tooltip: 'Ändert den Wert einer bereits angelegten Variable.' },
  { type: 'cm_hero_change', message0: 'ändere %1 um %2', args0: [variableField, valueInput('VALUE')], ...statement, colour: CATEGORY_COLORS.variables, tooltip: 'Addiert den Wert zum bisherigen Variablenwert.' },
  { type: 'cm_hero_variable', message0: '%1', args0: [variableField], output: null, colour: CATEGORY_COLORS.variables },
  { type: 'cm_hero_number', message0: '%1', args0: [{ type: 'field_number', name: 'VALUE', value: 0, min: -10000, max: 10000, precision: 1 }], output: 'Number', colour: CATEGORY_COLORS.operators },
  { type: 'cm_hero_string', message0: '„%1“', args0: [{ type: 'field_input', name: 'VALUE', text: 'lager' }], output: 'String', colour: CATEGORY_COLORS.operators },
  { type: 'cm_hero_boolean', message0: '%1', args0: [{ type: 'field_dropdown', name: 'VALUE', options: [['wahr', 'true'], ['falsch', 'false']] }], output: 'Boolean', colour: CATEGORY_COLORS.operators },
  { type: 'cm_hero_binary', message0: '%1 %2 %3', args0: [valueInput('LEFT'), { type: 'field_dropdown', name: 'OP', options: [['+', '+'], ['−', '-'], ['<', '<'], ['≤', '<='], ['>', '>'], ['≥', '>='], ['=', '==='], ['≠', '!=='], ['und', '&&'], ['oder', '||']] }, valueInput('RIGHT')], inputsInline: true, output: null, colour: CATEGORY_COLORS.operators },
  { type: 'cm_hero_unary', message0: '%1 %2', args0: [{ type: 'field_dropdown', name: 'OP', options: [['nicht', '!'], ['minus', '-']] }, valueInput('VALUE')], output: null, colour: CATEGORY_COLORS.operators },
  { type: 'cm_hero_while', message0: 'solange %1', args0: [valueInput('CONDITION')], message1: '%1', args1: [statementInput('BODY')], ...statement, colour: CATEGORY_COLORS.flow, tooltip: 'Vor jedem Durchlauf prüfen. Bei falsch geht es unter der Schleife weiter.' },
  { type: 'cm_hero_if', message0: 'falls %1', args0: [valueInput('CONDITION')], message1: 'dann %1', args1: [statementInput('THEN')], ...statement, colour: CATEGORY_COLORS.flow },
  { type: 'cm_hero_if_else', message0: 'falls %1', args0: [valueInput('CONDITION')], message1: 'dann %1', args1: [statementInput('THEN')], message2: 'sonst %1', args2: [statementInput('ELSE')], ...statement, colour: CATEGORY_COLORS.flow },
];
Blockly.defineBlocksWithJsonArray(HERO_BLOCK_DEFINITIONS);
const heroColors = new Map(HERO_BLOCK_DEFINITIONS.map((definition) => [definition.type, definition.colour]));
export const heroBlockColor = (type: string): string | undefined => heroColors.get(type);

type State = Blockly.serialization.blocks.State;
const block = (type: string, fields?: State['fields']): State => ({ type: `cm_hero_${type}`, ...(fields ? { fields } : {}) });
const input = (state: State) => ({ block: state });
const number = (value: number) => block('number', { VALUE: value });
function selfIncrement(node: PlayerNode): Expression | undefined {
  if (node.kind !== 'assign' || node.value.kind !== 'binary' || node.value.op !== '+') return;
  return node.value.left.kind === 'variable' && node.value.left.name === node.name ? node.value.right : undefined;
}
/** Upgrade only x = x + value; retain IDs, following blocks and the value subtree. */
export function normalizeHeroChangeBlocks(state: State): void {
  for (const connection of Object.values(state.inputs ?? {})) { if (connection.block) normalizeHeroChangeBlocks(connection.block); if (connection.shadow) normalizeHeroChangeBlocks(connection.shadow); }
  if (state.next?.block) normalizeHeroChangeBlocks(state.next.block);
  const value = state.inputs?.VALUE?.block;
  const left = value?.inputs?.LEFT?.block;
  const identity = (field: unknown): string | undefined => {
    if (!field || typeof field !== 'object') return;
    const variable = field as { id?: string; name?: string }; return variable.id ?? variable.name;
  };
  if (state.type === 'cm_hero_set' && value?.type === 'cm_hero_binary' && value.fields?.OP === '+'
    && left?.type === 'cm_hero_variable' && identity(state.fields?.VAR) && identity(state.fields?.VAR) === identity(left.fields?.VAR) && value.inputs?.RIGHT) {
    state.type = 'cm_hero_change'; state.inputs = { VALUE: value.inputs.RIGHT };
  }
}
const varName = (b: Blockly.Block): string => {
  const name = (b.getField('VAR') as Blockly.FieldVariable).getVariable()?.getName();
  if (!name) throw new Error('Wähle zuerst eine Variable.');
  return name;
};

export function expressionSource(expression: Expression): string {
  if (expression.kind === 'value') return typeof expression.value === 'string' ? JSON.stringify(expression.value) : String(expression.value);
  if (expression.kind === 'variable') return expression.name;
  if (expression.kind === 'query') return `hero.${expression.name}`;
  if (expression.kind === 'unary') return `(${expression.op}${expressionSource(expression.value)})`;
  const op = expression.op === '==' ? '===' : expression.op === '!=' ? '!==' : expression.op;
  return `(${expressionSource(expression.left)} ${op} ${expressionSource(expression.right)})`;
}
export function playerNodesSource(nodes: readonly PlayerNode[], indent = ''): string {
  return nodes.map((node) => {
    if (node.kind === 'action') return `${indent}hero.${node.method}(${node.args.map(expressionSource).join(', ')});`;
    if (node.kind === 'let' || node.kind === 'assign') return `${indent}${node.kind === 'let' ? 'let ' : ''}${node.name} = ${expressionSource(node.value)};`;
    const body = playerNodesSource(node.kind === 'while' ? node.body : node.then, indent + '  ');
    return `${indent}${node.kind === 'while' ? 'while' : 'if'} (${expressionSource(node.condition)}) {\n${body}\n${indent}}${node.kind === 'if' && node.otherwise.length ? ` else {\n${playerNodesSource(node.otherwise, indent + '  ')}\n${indent}}` : ''}`;
  }).join('\n');
}
function programStart(workspace: Blockly.Workspace): Blockly.Block | undefined {
  const starts = workspace.getTopBlocks(false).filter((b) => b.type === 'cm_hero_start' && b.isEnabled());
  const connected = starts.filter((b) => b.getNextBlock());
  if (connected.length > 1) throw new Error('Verbinde dein Programm mit genau einem Startblock. Lose Blöcke werden ignoriert.');
  return connected[0] ?? starts[0];
}
export function heroWorkspaceSource(workspace: Blockly.Workspace): string {
  const expr = (b: Blockly.Block | null): string => {
    if (!b || !b.isEnabled()) throw new Error('Fülle die leere Wert- oder Bedingungslücke mit einem Block.');
    const type = b.type.replace('cm_hero_', '');
    if (type === 'variable') return varName(b);
    if (type === 'number' || type === 'boolean') return String(b.getFieldValue('VALUE'));
    if (type === 'string') return JSON.stringify(b.getFieldValue('VALUE'));
    if (type in HERO_QUERY_LABELS) return `hero.${type}`;
    if (type === 'binary') return `(${expr(b.getInputTargetBlock('LEFT'))} ${b.getFieldValue('OP')} ${expr(b.getInputTargetBlock('RIGHT'))})`;
    if (type === 'unary') return `(${b.getFieldValue('OP')}${expr(b.getInputTargetBlock('VALUE'))})`;
    throw new Error('Dieser Block ist kein Wert.');
  };
  const chain = (first: Blockly.Block | null, indent = ''): string => {
    const lines: string[] = [];
    for (let b = first; b; b = b.getNextBlock()) {
      if (!b.isEnabled()) continue;
      const type = b.type.replace('cm_hero_', '');
      if (type in HERO_ACTION_LABELS) lines.push(`${indent}hero.${type}(${type === 'goTo' ? expr(b.getInputTargetBlock('TARGET')) : ''});`);
      else if (['let', 'set', 'change'].includes(type)) lines.push(`${indent}${type === 'let' ? 'let ' : ''}${varName(b)} ${type === 'change' ? '+=' : '='} ${expr(b.getInputTargetBlock('VALUE'))};`);
      else if (type === 'while' || type === 'if' || type === 'if_else') lines.push(`${indent}${type === 'while' ? 'while' : 'if'} (${expr(b.getInputTargetBlock('CONDITION'))}) {\n${chain(b.getInputTargetBlock(type === 'while' ? 'BODY' : 'THEN'), indent + '  ')}\n${indent}}${type === 'if_else' ? ` else {\n${chain(b.getInputTargetBlock('ELSE'), indent + '  ')}\n${indent}}` : ''}`);
      else throw new Error('Unbekannter Programmblock.');
    }
    return lines.join('\n');
  };
  return chain(programStart(workspace)?.getNextBlock() ?? null);
}

/** Match the executed AST to connected statements; loose/disabled blocks do not count. */
export function heroBlockAtLine(workspace: Blockly.Workspace, nodes: readonly PlayerNode[], line: number): Blockly.Block | undefined {
  const chain = (first: Blockly.Block | null, statements: readonly PlayerNode[]): Blockly.Block | undefined => {
    let block = first;
    for (const node of statements) {
      while (block && !block.isEnabled()) block = block.getNextBlock();
      if (!block) return;
      if (node.line === line) return block;
      if (node.kind === 'while') {
        const found = chain(block.getInputTargetBlock('BODY'), node.body); if (found) return found;
      } else if (node.kind === 'if') {
        const found = chain(block.getInputTargetBlock('THEN'), node.then) ?? chain(block.getInputTargetBlock('ELSE'), node.otherwise); if (found) return found;
      }
      block = block.getNextBlock();
    }
  };
  return chain(programStart(workspace)?.getNextBlock() ?? null, nodes);
}

export function loadHeroNodes(workspace: Blockly.Workspace, nodes: readonly PlayerNode[]): void {
  // FieldVariable serializes IDs while the safe program continues to use readable names.
  const variable = (name: string) => ({ id: workspace.getVariableMap().getVariable(name)?.getId() ?? workspace.getVariableMap().createVariable(name).getId() });
  const expr = (e: Expression): State => {
    if (e.kind === 'value') return typeof e.value === 'number' ? number(e.value) : block(typeof e.value === 'boolean' ? 'boolean' : 'string', { VALUE: String(e.value) });
    if (e.kind === 'variable') return block('variable', { VAR: variable(e.name) });
    if (e.kind === 'query') return block(e.name);
    if (e.kind === 'unary') return { ...block('unary', { OP: e.op }), inputs: { VALUE: input(expr(e.value)) } };
    return { ...block('binary', { OP: e.op === '==' ? '===' : e.op === '!=' ? '!==' : e.op }), inputs: { LEFT: input(expr(e.left)), RIGHT: input(expr(e.right)) } };
  };
  const chain = (list: readonly PlayerNode[]): State | undefined => {
    const states = list.map((n): State => {
      if (n.kind === 'action') return { ...block(n.method), ...(n.args.length ? { inputs: { TARGET: input(expr(n.args[0])) } } : {}) };
      if (n.kind === 'let' || n.kind === 'assign') {
        const change = selfIncrement(n);
        return { ...block(n.kind === 'let' ? 'let' : change ? 'change' : 'set', { VAR: variable(n.name) }), inputs: { VALUE: input(expr(change ?? n.value)) } };
      }
      const body = chain(n.kind === 'while' ? n.body : n.then); const other = n.kind === 'if' ? chain(n.otherwise) : undefined;
      return { ...block(n.kind === 'while' ? 'while' : other ? 'if_else' : 'if'), inputs: { CONDITION: input(expr(n.condition)), ...(body ? { [n.kind === 'while' ? 'BODY' : 'THEN']: input(body) } : {}), ...(other ? { ELSE: input(other) } : {}) } };
    });
    states.forEach((state, index) => { if (states[index + 1]) state.next = input(states[index + 1]); });
    return states[0];
  };
  workspace.clear();
  const first = chain(nodes); const start = { ...block('start'), x: 32, y: 32, ...(first ? { next: input(first) } : {}) };
  Blockly.serialization.blocks.append(start, workspace);
}

/** Text replaces only the executable stack. Loose or temporarily incomplete work is retained. */
export function mergeHeroWorkspace(workspace: Blockly.Workspace, nodes: readonly PlayerNode[], source: string, saved?: string): void {
  if (saved) {
    try {
      const state = JSON.parse(saved) as Record<string, unknown>;
      const roots = (state.blocks as { blocks?: State[] } | undefined)?.blocks ?? [];
      roots.forEach(normalizeHeroChangeBlocks);
      Blockly.serialization.workspaces.load(state, workspace);
      if (state.cmHeroSource === source) return;
      const oldSource = heroWorkspaceSource(workspace);
      if (oldSource === playerNodesSource(nodes)) return;
    } catch { /* Corrupt or incomplete connected programs cannot replace edited text. */ }
  }
  const loose = workspace.getTopBlocks(false).filter((b) => b.type !== 'cm_hero_start')
    .map((b) => Blockly.serialization.blocks.save(b, { doFullSerialization: true })).filter((b): b is NonNullable<typeof b> => Boolean(b));
  loadHeroNodes(workspace, nodes);
  for (const state of loose) Blockly.serialization.blocks.append(state, workspace);
}

export function heroToolbox(id: VillageJobId): Blockly.utils.toolbox.ToolboxDefinition {
  const job = getVillageJob(id);
  const entry = (state: State) => ({ kind: 'block', ...state });
  const actions = job.methods.filter((method) => method !== 'goTo' && method !== 'nextLantern').map((method) => entry(block(method)));
  const categories = [
    { kind: 'category', name: 'Bewegung', colour: CATEGORY_COLORS.movement, contents: [...job.stations.map((station) => ({ ...entry(block('goTo')), inputs: { TARGET: { shadow: block('string', { VALUE: station }) } }, tooltip: JOB_STATIONS[station].label })), ...(job.methods.includes('nextLantern') ? [entry(block('nextLantern'))] : [])] },
    { kind: 'category', name: 'Arbeit', colour: CATEGORY_COLORS.work, contents: actions },
    ...(job.queries.length ? [{ kind: 'category', name: 'Wahrnehmung', colour: CATEGORY_COLORS.senses, contents: job.queries.map((query) => entry(block(query))) }] : []),
    { kind: 'category', name: 'Ablauf', colour: CATEGORY_COLORS.flow, contents: [entry(block('start')), ...(id !== 'v01-baker' ? [entry(block('while'))] : []), ...(['v03-market', 'v04-lanterns'].includes(id) ? [entry(block('if')), entry(block('if_else'))] : [])] },
    { kind: 'category', name: 'Variablen', colour: CATEGORY_COLORS.variables, custom: 'HERO_VARIABLES' },
    { kind: 'category', name: 'Operatoren', colour: CATEGORY_COLORS.operators, contents: [entry(number(0)), entry(block('binary', { OP: '+' })), entry(block('binary', { OP: '<' })), entry(block('boolean', { VALUE: 'true' })), entry(block('unary', { OP: '!' }))] },
  ];
  return { kind: 'categoryToolbox', contents: categories };
}
export function heroVariables(workspace: Blockly.Workspace): Blockly.utils.toolbox.FlyoutItemInfo[] {
  const variables = workspace.getVariableMap().getAllVariables();
  const name = variables[0]?.getName() ?? 'geliefert';
  return [
    { kind: 'button', text: 'Neue Variable', callbackkey: 'HERO_NEW_VARIABLE' },
    ...variables.map((v) => ({ kind: 'block', ...block('variable', { VAR: { id: v.getId() } }) })),
    ...['let', 'set', 'change'].map((type) => ({ kind: 'block', ...block(type, { VAR: { name } }), inputs: { VALUE: { shadow: number(type === 'change' ? 1 : 0) } } })),
  ];
}
