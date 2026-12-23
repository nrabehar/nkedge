import { KEYWORDS, PYTHON_KEYWORDS } from '../syntax/tokens';
import { emitExpression, type EmitContext } from './pine-emit';
import { declareHeader, declareInput } from './pine-declare';
import type { PendingOrder, PineHost } from './pine-host';
import { buildTree, type PineNode } from './pine-lines';
import { assignmentStart, COMPOUND, parseTokens } from './pine-parse';
import { arrayType } from './pine-arrays';
import { DrawingBook } from './pine-drawings';
import { runLoop } from './pine-loops';
import { outputCall } from './pine-outputs';
import { strategyCall } from './pine-strategy';
import { dottedName, tokenizePine, type PineExpression } from './pine-syntax';

export interface PineWarning {
  line: number;
  message: string;
}

type Token = ReturnType<typeof tokenizePine>[number];

interface Pending {
  initial: string;
  annotation: string;
  remaining: number;
  current: string;
  persistent: boolean;
}

const TYPES = new Set([
  'int',
  'float',
  'bool',
  'string',
  'color',
  'series',
  'simple',
  'const',
  'label',
  'line',
  'box',
]);
const UNSUPPORTED = new Set(['switch', 'method', 'type', 'enum', 'export']);
const TYPE_NAMES: Readonly<Record<string, string>> = {
  int: 'int',
  float: 'number',
  bool: 'bool',
  string: 'text',
  color: 'color',
};
const prepare = (source: string): string =>
  source
    .replaceAll(/array\.new<(\w+)>/g, 'array.new_$1')
    .replaceAll(/\b(?:array|matrix|map)<[^>]*>\s+(?=\w+\s*=)/g, '');

const safe = (name: string): string =>
  KEYWORDS.has(name) || PYTHON_KEYWORDS.has(name) ? `${name}_` : name;

const usedLater = (nodes: PineNode[], name: string): boolean =>
  nodes.some(
    (node) =>
      new RegExp(`\\b(?:label|line|box)\\.\\w+\\(\\s*${name}\\b`).test(
        node.text,
      ) || usedLater(node.children, name),
  );

const mentions = (text: string, name: string): boolean =>
  new RegExp(`^${name}\\s*(?::=|[-+*/%]=)`).test(text);

const countReassignments = (nodes: PineNode[], name: string): number =>
  nodes.reduce(
    (total, node) =>
      total +
      (mentions(node.text, name) ? 1 : 0) +
      countReassignments(node.children, name),
    0,
  );

export class PineTranslator implements PineHost {
  readonly lines: string[] = [];
  readonly orders: PendingOrder[] = [];
  readonly plots = new Map<string, string>();
  private readonly arrays = new Map<string, string>();
  private readonly drawings = new DrawingBook(this);
  readonly header: string[] = [];
  readonly warnings: PineWarning[] = [];
  env = new Map<string, string>();
  private readonly functions = new Set<string>();
  private readonly used = new Set<string>();
  readonly pending = new Map<string, Pending>();
  private readonly conditions: string[] = [];
  private current = 0;
  private counter = 0;

  readonly context: EmitContext = {
    resolve: (name) => this.env.get(name),
    isFunction: (name) => this.functions.has(name),
    isArray: (name) => this.arrays.has(name),
    warn: (message) => this.warn(message),
  };

  warn(message: string): void {
    this.warnings.push({ line: this.current, message });
  }

  emit(expression: PineExpression): string {
    return emitExpression(expression, this.context);
  }

  condition(): string {
    return this.conditions.length === 0 ? 'true' : this.conditions.join(' && ');
  }

  withCondition(extra: PineExpression | undefined): string {
    const parts = [...this.conditions];
    if (extra) parts.push(`(${this.emit(extra)})`);
    return parts.length === 0 ? 'true' : parts.join(' && ');
  }

  translate(source: string): string {
    const tree = buildTree(prepare(source));
    this.block(tree, tree);
    this.flushOrders();
    return [...this.header, ...this.lines].join('\n');
  }

  private flushOrders(): void {
    for (const order of this.orders) {
      const props = [...order.properties]
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');
      this.lines.push(
        `enter ${order.side} when ${order.when} as ${JSON.stringify(order.id)}${props ? ` { ${props} }` : ''}`,
      );
    }
  }

  fresh(requested: string): string {
    const name = safe(requested);
    if (!this.used.has(name)) {
      this.used.add(name);
      return name;
    }
    this.counter += 1;
    const next = `${name}_${this.counter}`;
    this.used.add(next);
    return next;
  }

  private block(nodes: PineNode[], scope: PineNode[]): void {
    for (let index = 0; index < nodes.length; index += 1) {
      const node = nodes[index];
      if (!node) continue;
      this.current = node.line;
      try {
        if (/^if\b/.test(node.text)) {
          const chain = [node];
          while (/^else\b/.test(nodes[index + 1]?.text ?? '')) {
            index += 1;
            const next = nodes[index];
            if (next) chain.push(next);
          }
          this.branches(chain, scope);
        } else {
          this.statement(node, scope);
        }
      } catch (error) {
        this.warn(
          `Line not translated: ${error instanceof Error ? error.message : 'syntax error'}`,
        );
      }
      if (this.conditions.length === 0) this.settle();
    }
  }

  private settle(): void {
    for (const [name, state] of this.pending) {
      if (state.remaining > 0) continue;
      this.pending.delete(name);
      const keyword = state.persistent ? 'let varip' : 'let';
      this.lines.push(
        `${keyword} ${safe(name)}${state.annotation} = ${state.initial} then ${state.current}`,
      );
      this.env.set(name, safe(name));
    }
  }

  private branches(chain: PineNode[], scope: PineNode[]): void {
    const outer = new Map(this.env);
    const guards: string[] = [];
    const results: { guard: string; env: Map<string, string> }[] = [];
    for (const node of chain) {
      this.current = node.line;
      let own: string | undefined;
      if (/^if\b/.test(node.text)) {
        own = this.emit(this.parseTail(node.text, 1));
      } else if (/^else\s+if\b/.test(node.text)) {
        own = this.emit(this.parseTail(node.text, 2));
      }
      const parts = guards.map((guard) => `!(${guard})`);
      if (own !== undefined) parts.push(`(${own})`);
      const guard = parts.length === 0 ? 'true' : parts.join(' && ');
      if (own !== undefined) guards.push(own);
      this.conditions.push(guard);
      this.env = new Map(outer);
      this.block(node.children, scope);
      results.push({ guard, env: this.env });
      this.conditions.pop();
    }
    this.env = new Map(outer);
    for (const [name, before] of outer) {
      let value = before;
      let changed = false;
      for (const result of results.toReversed()) {
        const next = result.env.get(name);
        if (next === undefined || next === before) continue;
        changed = true;
        value = `if ${result.guard} { ${next} } else { ${value} }`;
      }
      if (!changed) continue;
      const state = this.pending.get(name);
      if (state) {
        state.current = value;
        this.env.set(name, value);
        continue;
      }
      const target = this.fresh(name);
      this.lines.push(`let ${target} = ${value}`);
      this.env.set(name, target);
    }
  }

  private parseTail(text: string, skip: number): PineExpression {
    return parseTokens(tokenizePine(text), skip);
  }

  private statement(node: PineNode, scope: PineNode[]): void {
    const tokens = tokenizePine(node.text);
    const first = tokens[0];
    if (!first) return;
    if (first.type === 'name' && UNSUPPORTED.has(first.text)) {
      this.warn(`'${first.text}' is not supported and was skipped`);
      return;
    }
    if (first.type === 'name' && first.text === 'import') return;
    if (
      first.type === 'name' &&
      (first.text === 'for' || first.text === 'while')
    ) {
      runLoop(this, node);
      return;
    }
    const functionIndex = this.functionDefinition(tokens);
    if (functionIndex >= 0) {
      this.defineFunction(tokens, functionIndex, node);
      return;
    }
    const at = assignmentStart(tokens);
    if (at >= 0) {
      this.assignment(tokens, at, node, scope);
      return;
    }
    const expression = parseTokens(tokens, 0);
    this.expressionStatement(expression);
  }

  private functionDefinition(tokens: Token[]): number {
    if (tokens[0]?.type !== 'name' || tokens[1]?.text !== '(') return -1;
    let depth = 0;
    for (const [index, token] of tokens.entries()) {
      if (token.type !== 'operator') continue;
      if (token.text === '(') depth += 1;
      else if (token.text === ')') {
        depth -= 1;
        if (depth === 0) {
          return tokens[index + 1]?.text === '=>' ? index : -1;
        }
      }
    }
    return -1;
  }

  private defineFunction(tokens: Token[], close: number, node: PineNode): void {
    const name = tokens[0]?.text ?? 'fn';
    const params: string[] = [];
    let segment: Token[] = [];
    const flush = () => {
      const names = segment.filter((token) => token.type === 'name');
      const last = names.at(-1);
      if (last) params.push(last.text);
      segment = [];
    };
    for (const token of tokens.slice(2, close)) {
      if (token.text === ',' && token.type === 'operator') flush();
      else segment.push(token);
    }
    flush();
    const saved = new Map(this.env);
    const savedLines = this.lines.splice(0, this.lines.length);
    for (const param of params) this.env.set(param, safe(param));
    const savedUsed = new Set(this.used);
    const rest = tokens.slice(close + 2);
    let body: string;
    if (rest.length > 1) {
      body = `fn ${name}(${params.map(safe).join(', ')}) = ${this.emit(parseTokens(rest, 0))}`;
    } else {
      const inner = node.children;
      const last = inner.at(-1);
      this.block(inner.slice(0, -1), inner);
      const result = last
        ? this.emit(parseTokens(tokenizePine(last.text), 0))
        : 'none';
      const statements = this.lines.splice(0, this.lines.length);
      body = `fn ${name}(${params.map(safe).join(', ')}) {\n${[...statements, result].map((line) => `  ${line}`).join('\n')}\n}`;
    }
    this.lines.push(...savedLines);
    this.env = saved;
    this.used.clear();
    for (const entry of savedUsed) this.used.add(entry);
    this.lines.push(body);
    this.functions.add(name);
  }

  private assignment(
    tokens: Token[],
    at: number,
    node: PineNode,
    scope: PineNode[],
  ): void {
    const operator = tokens[at]?.text ?? '=';
    const left = tokens.slice(0, at);
    if (left[0]?.text === '[' && left[0].type === 'operator') {
      const names = left.filter((token) => token.type === 'name');
      this.tuple(
        names.map((token) => token.text),
        parseTokens(tokens, at + 1),
      );
      return;
    }
    const words = left.filter((token) => token.type === 'name');
    const modifier = words[0]?.text;
    const persistentKind =
      modifier === 'var' ? 'var' : modifier === 'varip' ? 'varip' : undefined;
    const names = words.filter(
      (token, position) =>
        !(
          (position === 0 && persistentKind) ||
          (TYPES.has(token.text) && position < words.length - 1)
        ),
    );
    const name = names.at(-1)?.text;
    const typeWord = words.find((token) => TYPE_NAMES[token.text]);
    if (!name) throw new Error('Cannot read the variable name');
    const right =
      tokens[at + 1]?.text === 'switch'
        ? this.switchExpression(tokens, at + 2, node)
        : parseTokens(tokens, at + 1);
    if (operator === ':=' || operator in COMPOUND) {
      this.reassign(name, operator, right);
      return;
    }
    this.declare(name, right, persistentKind, node, scope, typeWord?.text);
  }

  private switchExpression(
    tokens: Token[],
    start: number,
    node: PineNode,
  ): PineExpression {
    const subject =
      tokens.length > start + 1 ? parseTokens(tokens, start) : undefined;
    let result: PineExpression = { form: 'name', name: 'na' };
    for (const arm of node.children.toReversed()) {
      this.current = arm.line;
      const armTokens = tokenizePine(arm.text);
      const arrow = armTokens.findIndex((token) => token.text === '=>');
      if (arrow < 0 || arm.children.length > 0) {
        throw new Error('A switch case must be a single pattern => value line');
      }
      const value = parseTokens(armTokens.slice(arrow + 1), 0);
      if (arrow === 0) {
        result = value;
        continue;
      }
      const pattern = parseTokens(
        [...armTokens.slice(0, arrow), { type: 'end', text: '' }],
        0,
      );
      const test: PineExpression = subject
        ? { form: 'binary', operator: '==', left: subject, right: pattern }
        : pattern;
      result = { form: 'ternary', test, yes: value, no: result };
    }
    return result;
  }

  private tuple(names: string[], right: PineExpression): void {
    const emitted = this.emit(right);
    const targets = names.map((name) => {
      const target = this.fresh(name);
      this.env.set(name, target);
      return target;
    });
    this.lines.push(`let (${targets.join(', ')}) = ${emitted}`);
  }

  private declare(
    name: string,
    right: PineExpression,
    persistent: 'var' | 'varip' | undefined,
    node: PineNode,
    scope: PineNode[],
    typeWord?: string,
  ): void {
    const callee =
      right.form === 'call' ? (dottedName(right.callee) ?? '') : '';
    if (callee === 'input' || callee.startsWith('input.')) {
      if (right.form === 'call') {
        const target = this.fresh(name);
        const line = declareInput(this, target, callee, right.args);
        if (line) this.lines.push(line);
        this.env.set(name, target);
      }
      return;
    }
    if (
      right.form === 'call' &&
      ['plot', 'hline'].includes(callee) &&
      this.outputHandle(callee, right, name)
    ) {
      return;
    }
    if (
      right.form === 'call' &&
      ['label.new', 'line.new', 'box.new'].includes(callee)
    ) {
      const later = scope.slice(scope.indexOf(node) + 1);
      const keyed = persistent !== undefined || usedLater(later, name);
      this.drawings.create(callee, right.args, name, keyed);
      return;
    }
    if (
      right.form === 'call' &&
      (callee === 'array.from' || callee.startsWith('array.new'))
    ) {
      this.declareArray(name, callee, persistent !== undefined, right);
      return;
    }
    const value = this.emit(right);
    const annotation =
      value === 'none' ? `: ${TYPE_NAMES[typeWord ?? ''] ?? 'number'}` : '';
    if (persistent) {
      const after = scope.slice(scope.indexOf(node) + 1);
      const count = countReassignments(after, name);
      if (count > 0) {
        this.used.add(safe(name));
        this.pending.set(name, {
          initial: value,
          annotation,
          remaining: count,
          current: `${safe(name)}.prev`,
          persistent: persistent === 'varip',
        });
        this.env.set(name, `${safe(name)}.prev`);
        return;
      }
    }
    const target = this.fresh(name);
    this.lines.push(`let ${target}${annotation} = ${value}`);
    this.env.set(name, target);
  }

  private declareArray(
    name: string,
    callee: string,
    persistent: boolean,
    right: PineExpression,
  ): void {
    const property = callee.split('.')[1] ?? '';
    const element = arrayType(property) ?? 'number';
    const literal = this.emit(right);
    const target = this.fresh(name);
    this.arrays.set(name, element);
    this.env.set(name, target);
    const suffix = persistent ? ` then ${target}.prev` : '';
    this.lines.push(`let ${target}: list<${element}> = ${literal}${suffix}`);
  }

  private sideEffect(text: string): void {
    const guard = this.condition();
    this.lines.push(guard === 'true' ? text : `if ${guard} { ${text} }`);
  }

  private outputHandle(
    callee: string,
    right: PineExpression,
    name: string,
  ): boolean {
    if (right.form !== 'call') return false;
    return outputCall(this, callee, right.args, name);
  }

  private reassign(
    name: string,
    operator: string,
    right: PineExpression,
  ): void {
    if (!this.env.has(name)) {
      this.warn(`'${name}' is reassigned before it is declared`);
      return;
    }
    const base = COMPOUND[operator];
    const previous = this.env.get(name) ?? name;
    const value = this.emit(right);
    const next = base ? `${previous} ${base} (${value})` : value;
    const state = this.pending.get(name);
    if (state) {
      state.current = next;
      state.remaining -= 1;
      this.env.set(name, state.current);
      return;
    }
    const target = this.fresh(name);
    this.lines.push(`let ${target} = ${next}`);
    this.env.set(name, target);
  }

  private expressionStatement(expression: PineExpression): void {
    if (expression.form !== 'call') {
      this.warn('This statement has no effect and was skipped');
      return;
    }
    const name = dottedName(expression.callee) ?? '';
    if (name === 'indicator' || name === 'strategy' || name === 'library') {
      declareHeader(this, name, expression.args);
      return;
    }
    if (outputCall(this, name, expression.args)) return;
    if (this.drawings.update(name, expression.args)) return;
    if (
      ['label.new', 'line.new', 'box.new'].includes(name) &&
      this.drawings.create(name, expression.args, undefined, false)
    ) {
      return;
    }
    const receiver = name.split('.')[0] ?? '';
    if (name.startsWith('array.') || this.arrays.has(receiver)) {
      this.sideEffect(this.emit(expression));
      return;
    }
    if (strategyCall(this, name, expression.args)) return;
    if (name.startsWith('strategy.') || name.startsWith('alert')) {
      this.warn(`'${name}' is not supported`);
      return;
    }
    if (this.functions.has(name)) {
      this.warn(`The call to '${name}' has no visible effect`);
      return;
    }
    this.warn(`'${name || 'call'}' is not supported and was skipped`);
  }
}
