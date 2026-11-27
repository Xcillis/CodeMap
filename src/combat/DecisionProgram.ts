import { isArkanId } from '../gameplay/ArkanaCatalog';
import type { ActionPlanResult, ArkanId, CombatAction, ProgramBlock, ProgramNode, ProgramStep } from './types';
import { actionForCommand, actionMethod } from './ActionCatalog';
import { tokenizeProgram } from '../programming/ProgramTokens';
import { MAX_PROGRAM_ACTIONS } from '../programming/ExecutionBudget';

export { MAX_PROGRAM_ACTIONS };

export function programCost(nodes: readonly ProgramNode[]): number {
  return nodes.reduce((sum, node) => sum + (node.kind === 'action' ? 1 : node.kind === 'repeat' ? node.count * programCost(node.body) : node.kind === 'while' ? Math.max(1, programCost(node.body)) : Math.max(programCost(node.then), programCost(node.otherwise))), 0);
}

function programWork(nodes: readonly ProgramNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + (node.kind === 'repeat' ? node.count * programWork(node.body) : node.kind === 'while' ? programWork(node.body) : node.kind === 'if' ? Math.max(programWork(node.then), programWork(node.otherwise)) : 0), 0);
}
export const hasWhile = (nodes: readonly ProgramNode[]): boolean => nodes.some((node) => node.kind === 'while' || (node.kind === 'repeat' && hasWhile(node.body)) || (node.kind === 'if' && (hasWhile(node.then) || hasWhile(node.otherwise))));

/** Parses a bounded grammar. No JavaScript evaluation or code generation runtime. */
export function compileActionPlan(source: string, expectedActor?: ArkanId): ActionPlanResult {
  let errorLine: number | undefined;
  try {
    if (source.length > 8000) throw new Error('Das Programm ist zu lang (maximal 8000 Zeichen).');
    const { tokens, positions } = tokenizeProgram(source, 'arkana');
    const sourceMap: Record<string, number> = {};
    let cursor = 0;
    let actor = expectedActor;
    const take = (value: string) => {
      if (tokens[cursor++] !== value) {
        errorLine = source.slice(0, positions[cursor - 1] ?? source.length).split('\n').length;
        throw new Error(`„${value}“ erwartet. Prüfe Klammern und Befehle.`);
      }
    };
    const owner = () => {
      const name = tokens[cursor++];
      if (!isArkanId(name)) throw new Error('Befehle müssen einem Arkan zugeordnet sein.');
      actor ??= name;
      if (name !== actor) throw new Error(`Dieses Programm gehört zu ${actor}. Befehle anderer Arkane sind hier nicht erlaubt.`);
      take('.');
    };
    const group = (depth: number, prefix: string): ProgramNode[] => { take('{'); const nodes = sequence(depth, prefix); take('}'); return nodes; };
    const sequence = (depth: number, prefix = ''): ProgramNode[] => {
      if (depth > 8) throw new Error('Maximal acht Verschachtelungsebenen.');
      const nodes: ProgramNode[] = [];
      while (cursor < tokens.length && tokens[cursor] !== '}') {
        const path = `${prefix}${nodes.length}`;
        sourceMap[path] = source.slice(0, positions[cursor]).split('\n').length;
        errorLine = sourceMap[path];
        if (tokens[cursor] === 'repeat') {
          cursor++; take('(');
          const count = Number(tokens[cursor++]);
          if (!Number.isInteger(count) || count < 1 || count > 6) throw new Error('Eine Schleife darf 1 bis 6 Wiederholungen enthalten.');
          take(','); take('('); take(')'); take('=>');
          const body = group(depth + 1, `${path}.body.`);
          take(')');
          nodes.push({ kind: 'repeat', count, body });
        } else if (tokens[cursor] === 'if' || tokens[cursor] === 'while') {
          const control = tokens[cursor++]; take('('); owner(); const condition = tokens[cursor++];
          if (!['enemyAdjacent', 'pathRightClear', 'pathAheadClear', 'allyInjured', 'enemyBurning', 'enemyAlive', 'enemyChilled', 'enemyFrozen', 'allyBurning', 'waterAhead', 'iceAhead'].includes(condition)) throw new Error('Unbekannte Bedingung. Nutze eine Abfrage aus der Bibliothek.');
          take(')');
          const then = group(depth + 1, `${path}.${control === 'while' ? 'body' : 'then'}.`);
          if (control === 'while') {
            const body = then;
            nodes.push({ kind: 'while', condition: condition as import('./types').ConditionId, body });
            if (tokens[cursor] === ';') cursor++;
            continue;
          }
          const otherwise = tokens[cursor] === 'else' ? (cursor++, group(depth + 1, `${path}.otherwise.`)) : [];
          nodes.push({ kind: 'if', ...(condition !== 'enemyAdjacent' ? { condition: condition as import('./types').ConditionId } : {}), then, otherwise });
        } else {
          owner();
          const command = tokens[cursor++];
          const action = actionForCommand(command, actor);
          if (!action) throw new Error('Unbekannter Arkan-Befehl. Nutze einen Befehl aus der Bibliothek.');
          take('('); take(')');
          nodes.push({ kind: 'action', action });
        }
        if (tokens[cursor] === ';') cursor++;
      }
      return nodes;
    };
    const nodes = sequence(0);
    if (cursor !== tokens.length) { errorLine = source.slice(0, positions[cursor]).split('\n').length; throw new Error('Unerwartete schließende Klammer.'); }
    if (programCost(nodes) > MAX_PROGRAM_ACTIONS) return { actor, nodes, error: 'Ein Programm darf höchstens 64 ausgeführte Aktionen (einschließlich Drehungen) enthalten.' };
    if (programWork(nodes) > 512) return { actor, nodes, error: 'Zu viele verschachtelte Kontrollschritte (maximal 512).' };
    const blocks = legacyBlocks(nodes);
    const steps: ProgramStep[] = [];
    for (const block of blocks) for (let index = 0; index < block.count; index++) steps.push(block.kind === 'action' ? { kind: 'action', action: block.action } : { kind: 'condition', ...(block.condition ? { condition: block.condition } : {}), whenTrue: block.whenTrue, whenFalse: block.whenFalse });
    return { actor, nodes, blocks, steps, sourceMap };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ungültiges Programm.';
    return { error: errorLine && !/Zeile\s+\d+/.test(message) ? `Zeile ${errorLine}: ${message}` : message };
  }
}

function legacyBlocks(nodes: readonly ProgramNode[]): ProgramBlock[] {
  const blocks: ProgramBlock[] = [];
  for (const node of nodes) {
    if (node.kind === 'action') blocks.push({ kind: 'action', count: 1, action: node.action });
    else if (node.kind === 'repeat' && node.body.length === 1 && node.body[0].kind === 'action') blocks.push({ kind: 'action', count: node.count, action: node.body[0].action });
    else if (node.kind === 'repeat' && node.body.length === 1 && node.body[0].kind === 'if') {
      const branch = node.body[0];
      if (branch.then.length !== 1 || branch.otherwise.length !== 1 || branch.then[0].kind !== 'action' || branch.otherwise[0].kind !== 'action') return [];
      blocks.push({ kind: 'condition', ...(branch.condition ? { condition: branch.condition } : {}), count: node.count, whenTrue: branch.then[0].action, whenFalse: branch.otherwise[0].action });
    } else return [];
  }
  return blocks;
}

export function blocksToNodes(blocks: readonly ProgramBlock[]): ProgramNode[] {
  return blocks.map((block) => ({ kind: 'repeat', count: block.count, body: block.kind === 'action' ? [{ kind: 'action', action: block.action }] : [{ kind: 'if', ...(block.condition ? { condition: block.condition } : {}), then: [{ kind: 'action', action: block.whenTrue }], otherwise: [{ kind: 'action', action: block.whenFalse }] }] }));
}

export function nodesToSource(nodes: readonly ProgramNode[], actor: ArkanId, indent = ''): string {
  return nodes.map((node) => {
    if (node.kind === 'action') return `${indent}${actor}.${actionMethod(node.action, actor)}();`;
    if (node.kind === 'repeat') return `${indent}repeat(${node.count}, () => {\n${nodesToSource(node.body, actor, indent + '  ')}\n${indent}});`;
    if (node.kind === 'while') return `${indent}while (${actor}.${node.condition}) {\n${nodesToSource(node.body, actor, indent + '  ')}\n${indent}}`;
    return `${indent}if (${actor}.${node.condition ?? 'enemyAdjacent'}) {\n${nodesToSource(node.then, actor, indent + '  ')}\n${indent}}${node.otherwise.length ? ` else {\n${nodesToSource(node.otherwise, actor, indent + '  ')}\n${indent}}` : ''}`;
  }).join('\n');
}

export function blocksToSource(blocks: readonly ProgramBlock[], actor: ArkanId = 'moosling'): string {
  return blocksToNodes(blocks).map((node) => nodesToSource([node], actor)).join('\n\n');
}

export const DEFAULT_PROGRAM = blocksToSource([{ kind: 'action', count: 3, action: 'MOVE_TOWARD' }, { kind: 'action', count: 3, action: 'ATTACK' }]);
export const CONDITION_PROGRAM = blocksToSource([{ kind: 'condition', count: 6, whenTrue: 'ATTACK', whenFalse: 'MOVE_TOWARD' }]);
export const FORMATION_PROGRAM = blocksToSource([{ kind: 'action', count: 4, action: 'MOVE_TOWARD' }, { kind: 'action', count: 3, action: 'ATTACK' }]);
