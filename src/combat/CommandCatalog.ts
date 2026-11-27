import type { ArkanId, ProgramBlock, ProgramNode } from './types';
import { blocksToNodes, nodesToSource } from './DecisionProgram';
import { ARKANA_SPECIES, ARKANA_TYPES, BASIC_MOVEMENT, type SkillId } from '../gameplay/ArkanaCatalog';
import { ACTIONS, actionLabel, actionMethod } from './ActionCatalog';
import { ABILITIES, type AbilityAction } from './Abilities';
import { CATEGORY_COLORS } from '../programming/CategoryColors';

export type { SkillId } from '../gameplay/ArkanaCatalog';
export type CommandCategory = 'movement' | 'combat' | 'senses' | 'flow';
export type CommandId = 'while' | 'enemyAlive' | 'chill' | 'extinguishEnemy' | 'extinguishAlly' | 'enemyChilled' | 'enemyFrozen' | 'allyBurning' | 'waterAhead' | 'iceAhead' | 'moveForward' | 'moveBackward' | 'turnLeft' | 'turnRight' | 'move' | 'attack' | 'condition' | 'pathCondition' | 'repeat' | 'moveRight' | 'moveLeft' | 'moveUp' | 'moveDown' | 'ignite' | 'vineSnare' | 'healingMoss' | 'barkGuard' | 'wait' | 'allyInjured' | 'enemyBurning' | 'stoneArmor' | 'coverAlly';

export const CONDITION_NAMES = { enemyAlive: 'Gegner lebt?', enemyChilled: 'Gegner gekühlt?', enemyFrozen: 'Gegner eingefroren?', allyBurning: 'Verbündeter brennt?', waterAhead: 'Wasser voraus?', iceAhead: 'Eis voraus?', enemyAdjacent: 'Gegner direkt daneben?', pathAheadClear: 'Weg voraus frei?', pathRightClear: 'Weg rechts frei?', allyInjured: 'Verbündeter verletzt?', enemyBurning: 'Gegner brennt?' };

export const COMMAND_CATEGORIES: readonly { id: CommandCategory; label: string; color: string }[] = [
  { id: 'movement', label: 'Bewegung', color: CATEGORY_COLORS.movement },
  { id: 'combat', label: 'Kampf', color: CATEGORY_COLORS.combat },
  { id: 'senses', label: 'Wahrnehmung', color: CATEGORY_COLORS.senses },
  { id: 'flow', label: 'Ablauf', color: CATEGORY_COLORS.flow },
];

export function attackDescription(actor: ArkanId): string {
  const species = ARKANA_SPECIES[actor]; const attack = species.basicAttack;
  return `${ARKANA_TYPES[attack.element].name} · ${attack.range > 1 ? `Fernangriff bis zu ${attack.range} Felder weit. Gezählt wird waagerecht und senkrecht, nicht diagonal.` : 'Nahkampf auf ein benachbartes Ziel.'} ${species.attack} Schaden.${attack.element === 'fire' ? ' Bei Brand: 3 Schaden (Testwert), Brand wird verbraucht.' : ''}`;
}

/** Species capabilities and training unlocks are deliberately separate. */
export const ARKAN_SKILLS: Record<ArkanId, {
  supported: readonly SkillId[];
  lessons: readonly { mission: number; skills: readonly SkillId[] }[];
}> = {
  moosling: {
    supported: ARKANA_SPECIES.moosling.supported,
    lessons: [
      { mission: 1, skills: ['moveTowardEnemy', 'attack', 'repeat'] },
      { mission: 2, skills: ['enemyAdjacent'] },
    ],
  },
  frostmolch: { supported: ARKANA_SPECIES.frostmolch.supported, lessons: [{ mission: 1, skills: ['attack', 'repeat', 'moveTowardEnemy'] }] },
  felsbock: { supported: ARKANA_SPECIES.felsbock.supported, lessons: [{ mission: 3, skills: ['moveTowardEnemy', 'attack', 'repeat'] }] },
  glutling: {
    supported: ARKANA_SPECIES.glutling.supported,
    lessons: [{ mission: 3, skills: ['moveTowardEnemy', 'attack', 'repeat'] }],
  },
};

export interface CommandDefinition {
  id: CommandId;
  category: CommandCategory;
  label: string;
  description: string;
  requires: readonly SkillId[];
  syntax: (actor: ArkanId) => string;
  block: () => ProgramBlock;
}

export const COMMANDS: readonly CommandDefinition[] = [
  { id: 'while', category: 'flow', label: 'Solange ... wiederholen', description: 'Prüft die gewählte Frage vor jedem Durchlauf. Bei nein geht es unter der Schleife weiter. Auch null Durchläufe sind möglich.', requires: ['while'], syntax: (actor) => `while (${actor}.pathAheadClear) { ... }`, block: () => ({ kind: 'action', count: 1, action: 'MOVE_FORWARD' }) },

  { id: 'move', category: 'movement', label: 'Zum nächsten Gegner gehen', description: 'Ein Feld zum nächsten Gegner. Direkt daneben bleibt das Arkana stehen. Belegte Felder blockieren die Bewegung.', requires: ['moveTowardEnemy'], syntax: (actor) => `${actor}.moveTowardEnemy()`, block: () => ({ kind: 'action', count: 1, action: 'MOVE_TOWARD' }) },
  ...(['MOVE_FORWARD', 'MOVE_BACKWARD', 'TURN_LEFT', 'TURN_RIGHT'] as const).map((action): CommandDefinition => ({
    id: ACTIONS[action].method, category: 'movement', label: ACTIONS[action].label,
    description: action === 'TURN_LEFT' || action === 'TURN_RIGHT' ? 'Dreht auf demselben Feld um 90°. Jede Drehung zählt als Aktion.' : action === 'MOVE_BACKWARD' ? 'Ein Feld entgegen der Blickrichtung, ohne sich umzudrehen.' : 'Ein Feld in Blickrichtung. Hindernisse und andere Wesen blockieren die Bewegung.',
    requires: [ACTIONS[action].method], syntax: (actor) => `${actor}.${ACTIONS[action].method}()`,
    block: () => ({ kind: 'action', count: 1, action }),
  })),
  { id: 'attack', category: 'combat', label: 'Angreifen', description: 'Ein Basisangriff. Reichweite und Schaden hängen von der Art ab.', requires: ['attack'], syntax: (actor) => `${actor}.attack()`, block: () => ({ kind: 'action', count: 1, action: 'ATTACK' }) },
  { id: 'condition', category: 'senses', label: 'Gegner direkt daneben?', description: 'Fragt, ob der Gegner direkt neben dir steht. Bei ja wird der dann-Teil ausgeführt, bei nein der sonst-Teil.', requires: ['enemyAdjacent', 'attack', 'moveTowardEnemy'], syntax: (actor) => `${actor}.enemyAdjacent`, block: () => ({ kind: 'condition', count: 1, whenTrue: 'ATTACK', whenFalse: 'MOVE_TOWARD' }) },
  { id: 'pathCondition', category: 'senses', label: 'Weg voraus frei?', description: 'Prüft das Feld in Blickrichtung. Stein, Kartenrand oder ein anderes Wesen bedeuten nein.', requires: ['pathAheadClear'], syntax: (actor) => `${actor}.pathAheadClear`, block: () => ({ kind: 'condition', condition: 'pathAheadClear', count: 1, whenTrue: 'MOVE_FORWARD', whenFalse: 'TURN_LEFT' }) },
  { id: 'repeat', category: 'flow', label: 'Wiederhole … mal', description: 'Führt die Befehle im Inneren 1 bis 6 Mal aus. Lege zum Beispiel einen Bewegungsbefehl hinein und wähle die Anzahl.', requires: ['repeat'], syntax: () => 'repeat(2, () => { … });', block: () => ({ kind: 'action', count: 2, action: 'MOVE_FORWARD' }) },
  ...(Object.keys(ABILITIES) as AbilityAction[]).map((action): CommandDefinition => {
    const rule = ABILITIES[action];
    return { id: rule.skill as CommandId, category: 'combat',
      label: ACTIONS[action].label, description: rule.description, requires: [rule.skill], syntax: (actor) => `${actor}.${ACTIONS[action].method}()`, block: () => ({ kind: 'action', count: 1, action }) };
  }),
  { id: 'wait', category: 'flow', label: 'Einen Schritt warten', description: 'Wartet einen Programmschritt. Zustände und Abklingzeiten laufen weiter; Gegner handeln weiterhin.', requires: ['wait'], syntax: (actor) => `${actor}.wait()`, block: () => ({ kind: 'action', count: 1, action: 'WAIT' }) },
  ...(['allyInjured', 'enemyBurning', 'enemyAlive', 'enemyChilled', 'enemyFrozen', 'allyBurning', 'waterAhead', 'iceAhead'] as const).map((condition): CommandDefinition => ({ id: condition, category: 'senses', label: CONDITION_NAMES[condition], description: `${CONDITION_NAMES[condition]} Liest den aktuellen Zustand vor der Entscheidung. Wasser und Eis beziehen sich auf das Feld direkt in Blickrichtung; Verbündete müssen leben und in Reichweite 3 sein.`, requires: [condition], syntax: (actor) => `${actor}.${condition}`, block: () => ({ kind: 'condition', condition, count: 1, whenTrue: 'WAIT', whenFalse: 'WAIT' }) })),
];

export function learnedSkills(actor: ArkanId, mission: number): readonly SkillId[] {
  return [...BASIC_MOVEMENT, ...ARKAN_SKILLS[actor].lessons.filter((lesson) => lesson.mission <= mission).flatMap((lesson) => lesson.skills)];
}

export function availableCommands(actor: ArkanId, mission: number, learned = learnedSkills(actor, mission)): readonly CommandDefinition[] {
  const supported = ARKAN_SKILLS[actor].supported;
  return COMMANDS.filter((command) => command.requires.every((skill) => supported.includes(skill) && learned.includes(skill))).map((command) => command.id === 'while'
    ? { ...command, syntax: (id: ArkanId) => `while (${id}.${learned.includes('pathAheadClear') ? 'pathAheadClear' : learned.includes('enemyAlive') ? 'enemyAlive' : 'enemyAdjacent'}) {\n\n}` }
    : command.id === 'attack'
    ? { ...command, label: actionLabel('ATTACK', actor), description: attackDescription(actor), syntax: (id) => `${id}.${actionMethod('ATTACK', id)}()` } : command);
}

export function programCapabilityError(blocks: readonly ProgramBlock[], actor: ArkanId, mission: number): string | undefined {
  return nodesCapabilityError(blocksToNodes(blocks), actor, mission);
}

export function nodesCapabilityError(nodes: readonly ProgramNode[], actor: ArkanId, mission: number, learned = learnedSkills(actor, mission)): string | undefined {
  const supported = ARKAN_SKILLS[actor].supported;
  const required = new Set<SkillId>();
  const visit = (list: readonly ProgramNode[]): void => {
    for (const node of list) {
      if (node.kind === 'action') required.add(['MOVE_RIGHT', 'MOVE_LEFT', 'MOVE_UP', 'MOVE_DOWN'].includes(node.action) ? 'moveForward' : ACTIONS[node.action].method);
      else if (node.kind === 'repeat') { required.add('repeat'); visit(node.body); }
      else if (node.kind === 'while') { required.add('while'); required.add(node.condition); visit(node.body); }
      else { required.add(node.condition === 'pathRightClear' ? 'pathAheadClear' : node.condition ?? 'enemyAdjacent'); visit(node.then); visit(node.otherwise); }
    }
  };
  visit(nodes);
  for (const skill of required) {
    if (skill === 'extinguishEnemy') return 'Gegner löschen wird nicht mehr verwendet. Ersetze den alten Befehl durch frostmolch.extinguishAlly(), um einen brennenden Verbündeten zu schützen.';
    if (actor === 'moosling' && skill === 'barkGuard') return 'Rindenwacht ist für Moosling nicht mehr freigegeben. Entferne diesen alten Befehl; Moosling nutzt Rankenfessel und Heilmoos. Schutz übernimmt Felsbock.';
    if (!supported.includes(skill) || !learned.includes(skill)) return `${actor}: „${skill}“ ist hier noch nicht gelernt oder für diese Aufgabe nicht freigegeben.`;
  }
}

export function commandSource(command: CommandDefinition, actor: ArkanId): string {
  if (command.id === 'while') return command.syntax(actor);
  if (command.id === 'repeat') return nodesToSource([{ kind: 'repeat', count: 2, body: [] }], actor);
  if (command.id === 'condition') return `if (${actor}.enemyAdjacent) {\n\n} else {\n\n}`;
  if (command.id === 'pathCondition') return `if (${actor}.pathAheadClear) {\n\n} else {\n\n}`;
  if (command.id in CONDITION_NAMES) return `if (${actor}.${command.id}) {\n\n} else {\n\n}`;
  const block = command.block();
  return nodesToSource(blocksToNodes([block]).flatMap((node) => node.kind === 'repeat' && node.count === 1 ? node.body : [node]), actor);
}
