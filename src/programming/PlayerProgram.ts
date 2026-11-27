import { tokenizeProgram } from './ProgramTokens';

export const HERO_METHODS = ['goTo', 'pickUpFlour', 'deliverFlour', 'fillBucket', 'waterGarden', 'takeGoods', 'storeFruit', 'storeOther', 'nextLantern', 'lightLantern'] as const;
export type HeroMethod = typeof HERO_METHODS[number];
export const HERO_QUERIES = ['waterNeeded', 'goodsAvailable', 'isApple', 'lanternOff', 'lanternCount'] as const;
export type HeroQuery = typeof HERO_QUERIES[number];
export type PlayerValue = number | boolean | string;
export type Expression = { kind: 'value'; value: PlayerValue } | { kind: 'variable'; name: string } | { kind: 'query'; name: HeroQuery }
  | { kind: 'unary'; op: '!' | '-'; value: Expression } | { kind: 'binary'; op: string; left: Expression; right: Expression };
type Located = { line: number };
export type PlayerNode = Located & (
  | { kind: 'let'; name: string; value: Expression } | { kind: 'assign'; name: string; value: Expression }
  | { kind: 'action'; method: HeroMethod; args: Expression[] }
  | { kind: 'while'; condition: Expression; text: string; body: PlayerNode[] }
  | { kind: 'if'; condition: Expression; text: string; then: PlayerNode[]; otherwise: PlayerNode[] });
export interface PlayerCompilation { nodes?: PlayerNode[]; error?: string }
const precedence: Record<string, number> = { '||': 1, '&&': 2, '===': 3, '!==': 3, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5 };
const reserved = new Set(['hero', 'let', 'const', 'var', 'while', 'if', 'else', 'true', 'false', 'window', 'document', 'globalThis', '__proto__', 'constructor', 'prototype', 'eval']);

/** A small JavaScript subset; no functions, arbitrary properties, imports, or host objects. */
export function compilePlayerProgram(source: string): PlayerCompilation {
  let line = 1;
  try {
    const { tokens, positions } = tokenizeProgram(source, 'hero'); let cursor = 0;
    const peek = () => tokens[cursor];
    const here = () => source.slice(0, positions[cursor] ?? source.length).split('\n').length;
    const take = (expected: string) => { if (tokens[cursor++] !== expected) throw new Error(`„${expected}“ erwartet. Prüfe Klammern und Semikolon.`); };
    const identifier = () => {
      const name = tokens[cursor++];
      if (!name || !/^[a-zA-Z_]\w*$/.test(name) || reserved.has(name)) throw new Error('Nutze einen einfachen Variablennamen, z. B. geliefert.');
      return name;
    };
    const expression = (min = 0, depth = 0): Expression => {
      if (depth > 16) throw new Error('Der Ausdruck ist zu tief verschachtelt.');
      let left: Expression; const token = tokens[cursor++];
      if (token === '(') { left = expression(0, depth + 1); take(')'); }
      else if (token === '!' || token === '-') left = { kind: 'unary', op: token, value: expression(6, depth + 1) };
      else if (token && /^\d+$/.test(token)) {
        const value = Number(token); if (value > 10000) throw new Error('Zahlen dürfen höchstens 10000 sein.');
        left = { kind: 'value', value };
      } else if (token === 'true' || token === 'false') left = { kind: 'value', value: token === 'true' };
      else if (token?.startsWith('"') || token?.startsWith("'")) left = { kind: 'value', value: token.slice(1, -1) };
      else if (token === 'hero') {
        take('.'); const name = tokens[cursor++];
        if (!HERO_QUERIES.some((query) => query === name)) throw new Error('Unbekannte hero-Abfrage. Nutze die Befehlsbibliothek.');
        left = { kind: 'query', name: name as HeroQuery };
      } else if (token && /^[a-zA-Z_]\w*$/.test(token) && !reserved.has(token)) left = { kind: 'variable', name: token };
      else throw new Error('Ein Variablenwert oder eine erlaubte hero-Abfrage wird erwartet.');
      while (peek() in precedence && precedence[peek()] >= min) {
        const op = tokens[cursor++]; left = { kind: 'binary', op, left, right: expression(precedence[op] + 1, depth + 1) };
      }
      return left;
    };
    const group = (depth: number): PlayerNode[] => { take('{'); const body = sequence(depth); take('}'); return body; };
    const sequence = (depth: number): PlayerNode[] => {
      if (depth > 8) throw new Error('Maximal acht Verschachtelungsebenen.');
      const nodes: PlayerNode[] = [];
      while (cursor < tokens.length && peek() !== '}') {
        line = here(); const startLine = line; const token = tokens[cursor++];
        if (token === ';') continue;
        if (token === 'let') {
          const name = identifier(); take('='); const value = expression(); take(';');
          nodes.push({ kind: 'let', name, value, line: startLine });
        } else if (token === 'while' || token === 'if') {
          take('('); const begin = cursor; const condition = expression(); const text = tokens.slice(begin, cursor).join(' '); take(')');
          const body = group(depth + 1);
          if (token === 'while') nodes.push({ kind: 'while', condition, text, body, line: startLine });
          else { const otherwise = peek() === 'else' ? (cursor++, group(depth + 1)) : []; nodes.push({ kind: 'if', condition, text, then: body, otherwise, line: startLine }); }
        } else if (token === 'hero') {
          take('.'); const method = tokens[cursor++];
          if (!HERO_METHODS.some((name) => name === method)) throw new Error('Unbekannter hero-Befehl. Nutze die Befehlsbibliothek.');
          take('('); const args: Expression[] = [];
          if (peek() !== ')') { args.push(expression()); while (peek() === ',') { cursor++; args.push(expression()); } }
          take(')'); take(';');
          if (args.length !== (method === 'goTo' ? 1 : 0)) throw new Error('Nur goTo erwartet ein Ziel in Anführungszeichen; andere Befehle haben keine Parameter.');
          nodes.push({ kind: 'action', method: method as HeroMethod, args, line: startLine });
        } else {
          cursor--; const name = identifier(); const op = tokens[cursor++]; let value: Expression;
          if (op === '++' || op === '--') value = { kind: 'binary', op: op === '++' ? '+' : '-', left: { kind: 'variable', name }, right: { kind: 'value', value: 1 } };
          else if (op === '=') value = expression();
          else if (op === '+=' || op === '-=') value = { kind: 'binary', op: op[0], left: { kind: 'variable', name }, right: expression() };
          else throw new Error('Erwartet wird eine Zuweisung, z. B. geliefert = geliefert + 1;');
          take(';'); nodes.push({ kind: 'assign', name, value, line: startLine });
        }
      }
      return nodes;
    };
    const nodes = sequence(0); if (cursor !== tokens.length) throw new Error('Unerwartete schließende Klammer.');
    return { nodes };
  } catch (error) { return { error: `Zeile ${line}: ${error instanceof Error ? error.message : 'Programm konnte nicht gelesen werden.'}` }; }
}
