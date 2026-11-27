import { ExecutionBudget } from './ExecutionBudget';
import type { Expression, HeroMethod, HeroQuery, PlayerNode, PlayerValue } from './PlayerProgram';

interface Scope { values: Map<string, PlayerValue>; parent?: Scope }
export type PlayerStep = { line: number } & (
  | { kind: 'variable'; name: string; value: PlayerValue; declaration: boolean }
  | { kind: 'condition'; control: 'while' | 'if'; text: string; value: boolean }
  | { kind: 'action'; method: HeroMethod; args: PlayerValue[] });

export class PlayerRunner {
  private readonly budget = new ExecutionBudget();
  private readonly root: Scope = { values: new Map() };
  private readonly iterator: Generator<PlayerStep>;
  private currentScope = this.root;
  private finished = false;
  private activeLine = 0;
  errorLine?: number;
  error?: string;
  readonly metrics = { whileTrue: 0, whileFalse: 0, ifTrue: 0, ifFalse: 0 };
  constructor(nodes: readonly PlayerNode[], private readonly query: (name: HeroQuery) => PlayerValue) { this.iterator = this.execute(nodes, this.root); }
  get variables(): Record<string, PlayerValue> {
    const values: Record<string, PlayerValue> = {}; const scopes: Scope[] = [];
    for (let scope: Scope | undefined = this.currentScope; scope; scope = scope.parent) scopes.unshift(scope);
    for (const scope of scopes) for (const [key, value] of scope.values) Object.defineProperty(values, key, { value, enumerable: true, configurable: true });
    return values;
  }
  get done(): boolean { return this.finished; }
  stop(): void { this.finished = true; this.iterator.return(undefined); }
  next(): PlayerStep | undefined {
    if (this.finished) return;
    try { const step = this.iterator.next(); this.finished = Boolean(step.done); return step.done ? undefined : step.value; }
    catch (error) {
      this.finished = true; this.errorLine = this.activeLine;
      this.error = `Zeile ${this.activeLine}: ${error instanceof Error ? error.message : 'Ausführung fehlgeschlagen.'}`; return;
    }
  }
  private owner(scope: Scope, name: string): Scope {
    if (scope.values.has(name)) return scope;
    if (scope.parent) return this.owner(scope.parent, name);
    throw new Error(`Variable „${name}“ ist nicht deklariert. Beginne mit let ${name} = 0;`);
  }
  private evaluate(expr: Expression, scope: Scope): PlayerValue {
    if (expr.kind === 'value') return expr.value;
    if (expr.kind === 'variable') return this.owner(scope, expr.name).values.get(expr.name)!;
    if (expr.kind === 'query') return this.query(expr.name);
    if (expr.kind === 'unary') {
      const value = this.evaluate(expr.value, scope);
      return expr.op === '!' ? !this.boolean(value) : -this.numeric(value);
    }
    const left = this.evaluate(expr.left, scope);
    if (expr.op === '&&') return this.boolean(left) && this.boolean(this.evaluate(expr.right, scope));
    if (expr.op === '||') return this.boolean(left) || this.boolean(this.evaluate(expr.right, scope));
    const right = this.evaluate(expr.right, scope);
    if (expr.op === '===' || expr.op === '==') return left === right;
    if (expr.op === '!==' || expr.op === '!=') return left !== right;
    const a = this.numeric(left); const b = this.numeric(right);
    if (expr.op === '+') return this.numeric(a + b);
    if (expr.op === '-') return this.numeric(a - b);
    if (expr.op === '<') return a < b;
    if (expr.op === '<=') return a <= b;
    if (expr.op === '>') return a > b;
    if (expr.op === '>=') return a >= b;
    throw new Error('Unbekannter Operator.');
  }
  private numeric(value: PlayerValue): number {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || Math.abs(value) > 10000) throw new Error('Ein ganzzahliger Wert zwischen -10000 und 10000 wird erwartet.');
    return value;
  }
  private boolean(value: PlayerValue): boolean { if (typeof value !== 'boolean') throw new Error('Eine Bedingung muss wahr oder falsch sein. Vergleiche zum Beispiel geliefert < benoetigt.'); return value; }
  private *execute(nodes: readonly PlayerNode[], scope: Scope): Generator<PlayerStep> {
    for (const node of nodes) {
      this.activeLine = node.line;
      const error = this.budget.control(); if (error) throw new Error(error);
      this.currentScope = scope;
      if (node.kind === 'let' || node.kind === 'assign') {
        const value = this.evaluate(node.value, scope);
        if (node.kind === 'let' && scope.values.has(node.name)) throw new Error(`„${node.name}“ wurde hier bereits mit let deklariert.`);
        (node.kind === 'let' ? scope : this.owner(scope, node.name)).values.set(node.name, value);
        yield { kind: 'variable', name: node.name, value, line: node.line, declaration: node.kind === 'let' };
      } else if (node.kind === 'action') {
        const actionError = this.budget.action(); if (actionError) throw new Error(actionError);
        yield { kind: 'action', method: node.method, args: node.args.map((arg) => this.evaluate(arg, scope)), line: node.line };
      } else if (node.kind === 'if') {
        const value = this.boolean(this.evaluate(node.condition, scope)); this.metrics[value ? 'ifTrue' : 'ifFalse']++;
        yield { kind: 'condition', control: 'if', text: node.text, value, line: node.line };
        yield* this.execute(value ? node.then : node.otherwise, { values: new Map(), parent: scope });
      } else {
        while (true) {
          this.activeLine = node.line;
          const loopError = this.budget.control(); if (loopError) throw new Error(loopError);
          this.currentScope = scope; const value = this.boolean(this.evaluate(node.condition, scope)); this.metrics[value ? 'whileTrue' : 'whileFalse']++;
          yield { kind: 'condition', control: 'while', text: node.text, value, line: node.line };
          if (!value) break;
          yield* this.execute(node.body, { values: new Map(), parent: scope });
        }
      }
    }
    this.currentScope = scope.parent ?? scope;
  }
}
