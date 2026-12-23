import { KEYWORDS, PYTHON_KEYWORDS } from '../syntax/tokens';
import { emitExpression, type EmitContext } from './pine-emit';
import { declareHeader, declareInput } from './pine-declare';
import { tail, type PendingOrder, type PineHost } from './pine-host';
import { buildTree, type PineNode } from './pine-lines';
import { assignmentStart, COMPOUND, parseTokens } from './pine-parse';
import { arrayType, mapTypes } from './pine-arrays';
import { DrawingBook } from './pine-drawings';
import { runLoop } from './pine-loops';
import { outputCall } from './pine-outputs';
import { strategyCall } from './pine-strategy';
import {
  dottedName,
  tokenizePine,
  type PineArgument,
  type PineExpression,
} from './pine-syntax';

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
  'table',
]);
const UNSUPPORTED = new Set(['switch', 'enum']);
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
    .replaceAll(/map\.new<(\w+),\s*(\w+)>/g, 'map.new_$1_$2')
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
  private readonly aliases = new Set<string>();
  private readonly maps = new Set<string>();
  private readonly types = new Map<string, string[]>();
  private readonly methods = new Set<string>();
  private readonly instances = new Map<string, string>();
  private exporting = false;
  private readonly drawings = new DrawingBook(this);
  readonly header: string[] = [];
  private readonly risk = new Map<string, string>();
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
    isAlias: (name) => this.aliases.has(name),
    isMap: (name) => this.maps.has(name),
    isMethod: (name) => this.methods.has(name),
    typeFields: (name) => this.types.get(name),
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
    this.applyRisk();
    return [...this.header, ...this.lines].join('\n');
  }

  private applyRisk(): void {
    if (this.risk.size === 0 || this.header.length === 0) return;
    const extra = [...this.risk].map(([key, value]) => `${key}: ${value}`);
    const head = this.header[0] ?? '';
    this.header[0] = head.endsWith(' }')
      ? `${head.slice(0, -2)}, ${extra.join(', ')} }`
      : `${head} { ${extra.join(', ')} }`;
  }

  private riskCall(name: string, args: PineArgument[]): boolean {
    const value = args[0]?.value;
    const table: Record<string, string> = {
      'strategy.risk.max_drawdown': 'maxDrawdown',
      'strategy.risk.max_intraday_loss': 'maxDailyLoss',
      'strategy.risk.max_intraday_filled_orders': 'maxDailyOrders',
    };
    const key = table[name];
    if (name === 'strategy.risk.allow_entry_in') {
      const side = tail(value);
      const allow = side === 'long' ? 'long' : side === 'short' ? 'short' : '';
      if (allow) this.risk.set('allow', allow);
      return true;
    }
    if (!key || !value) return false;
    this.risk.set(key, this.emit(value));
    return true;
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
        if (/^switch\b/.test(node.text) && node.children.length > 0) {
          this.branches(this.switchChain(node), scope);
        } else if (/^if\b/.test(node.text)) {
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

  private switchChain(node: PineNode): PineNode[] {
    const subject = node.text.replace(/^switch\s*/, '').trim();
    return node.children.map((arm, position) => {
      const at = arm.text.indexOf('=>');
      if (at < 0) throw new Error('A switch case must contain =>');
      const pattern = arm.text.slice(0, at).trim();
      const rest = arm.text.slice(at + 2).trim();
      const children: PineNode[] =
        rest === ''
          ? arm.children
          : [{ text: rest, line: arm.line, children: [] }];
      let text = 'else';
      if (pattern !== '') {
        const test = subject === '' ? pattern : `(${subject}) == (${pattern})`;
        text = position === 0 ? `if ${test}` : `else if ${test}`;
      } else if (position === 0) {
        text = 'if true';
      }
      return { text, line: arm.line, children };
    });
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

  private defineType(tokens: Token[], node: PineNode): void {
    const name = tokens[1]?.text;
    if (!name) throw new Error('Cannot read the type name');
    const scalars: Record<string, string> = {
      float: 'number',
      int: 'int',
      bool: 'bool',
      string: 'text',
      color: 'color',
    };
    const fields: string[] = [];
    const rows: string[] = [];
    for (const child of node.children) {
      this.current = child.line;
      const parts = tokenizePine(child.text).filter(
        (token) => token.type !== 'end',
      );
      let typeName = parts[0]?.text ?? '';
      let cursor = 1;
      if (typeName === 'array' && parts[1]?.text === '<') {
        const element = parts[2]?.text ?? 'float';
        typeName = `list<${scalars[element] ?? element}>`;
        cursor = 4;
      } else {
        typeName = scalars[typeName] ?? typeName;
      }
      const field = parts[cursor]?.text;
      if (!field) throw new Error('Cannot read the field');
      const equals = parts.findIndex((token) => token.text === '=');
      const fallback =
        equals >= 0
          ? ` = ${this.emit(parseTokens([...parts.slice(equals + 1), { type: 'end', text: '' }], 0))}`
          : '';
      fields.push(field);
      rows.push(`  ${safe(field)}: ${typeName}${fallback}`);
    }
    this.types.set(name, fields);
    this.lines.push(`type ${name} {\n${rows.join('\n')}\n}`);
  }

  private importLibrary(tokens: Token[]): void {
    const body = tokens.filter((token) => token.type !== 'end');
    const alias = body.at(-1)?.text;
    const path = body
      .slice(1, -2)
      .filter((token) => token.type === 'name')
      .map((token) => token.text);
    const library = path.length >= 2 ? path[1] : path[0];
    if (!alias || !library) {
      this.warn('Cannot read the library import');
      return;
    }
    this.aliases.add(alias);
    this.lines.push(`import ${JSON.stringify(library)} as ${alias}`);
  }

  private parseTail(text: string, skip: number): PineExpression {
    return parseTokens(tokenizePine(text), skip);
  }

  private statement(node: PineNode, scope: PineNode[]): void {
    const all = tokenizePine(node.text);
    this.exporting = all[0]?.text === 'export';
    const tokens = this.exporting ? all.slice(1) : all;
    const first = tokens[0];
    if (!first) return;
    if (first.type === 'name' && UNSUPPORTED.has(first.text)) {
      this.warn(`'${first.text}' is not supported and was skipped`);
      return;
    }
    if (first.type === 'name' && first.text === 'type') {
      this.defineType(tokens, node);
      return;
    }
    if (first.type === 'name' && first.text === 'method') {
      const rest = tokens.slice(1);
      const close = this.functionDefinition(rest);
      if (close < 0) throw new Error('Cannot read the method');
      this.methods.add(rest[0]?.text ?? '');
      this.defineFunction(rest, close, node);
      return;
    }
    if (first.type === 'name' && first.text === 'import') {
      this.importLibrary(tokens);
      return;
    }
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
    const exported = this.exporting ? 'export ' : '';
    const params: string[] = [];
    const labels: string[] = [];
    let segment: Token[] = [];
    const flush = () => {
      const names = segment.filter((token) => token.type === 'name');
      const last = names.at(-1);
      if (last) {
        params.push(last.text);
        const declared = names.length > 1 ? names.at(-2)?.text : undefined;
        const kind = declared
          ? (TYPE_NAMES[declared] ?? (this.types.has(declared) ? declared : ''))
          : '';
        labels.push(kind ? `${safe(last.text)}: ${kind}` : safe(last.text));
      }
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
      body = `${exported}fn ${name}(${labels.join(', ')}) = ${this.emit(parseTokens(rest, 0))}`;
    } else {
      const inner = node.children;
      const last = inner.at(-1);
      this.block(inner.slice(0, -1), inner);
      const result = last
        ? this.emit(parseTokens(tokenizePine(last.text), 0))
        : 'none';
      const statements = this.lines.splice(0, this.lines.length);
      body = `${exported}fn ${name}(${labels.join(', ')}) {\n${[...statements, result].map((line) => `  ${line}`).join('\n')}\n}`;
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
    if (left.length === 3 && left[1]?.text === '.') {
      this.assignField(left, operator, parseTokens(tokens, at + 1));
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
    if (right.form === 'call' && callee === 'table.new') {
      this.drawings.table(name, right.args);
      return;
    }
    if (right.form === 'call' && callee.startsWith('map.new')) {
      const annotation =
        mapTypes(callee.split('.')[1] ?? '') ?? 'map<any, any>';
      const target = this.fresh(name);
      this.maps.add(name);
      this.env.set(name, target);
      const suffix = persistent ? ` then ${target}.prev` : '';
      this.lines.push(`let ${target}: ${annotation} = map()${suffix}`);
      return;
    }
    if (right.form === 'call' && callee.endsWith('.new')) {
      const owner = callee.slice(0, -4);
      if (this.types.has(owner)) this.instances.set(name, owner);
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
    this.store(name, base ? `${previous} ${base} (${value})` : value);
  }

  private assignField(
    left: Token[],
    operator: string,
    right: PineExpression,
  ): void {
    const object = left[0]?.text ?? '';
    const field = left[2]?.text ?? '';
    const type = this.instances.get(object);
    const fields = type ? this.types.get(type) : undefined;
    if (!type || !fields || !this.env.has(object)) {
      this.warn(
        `'${object}.${field}' can only be changed on a '${object}' created with ${type ?? 'Type'}.new`,
      );
      return;
    }
    const current = this.env.get(object) ?? object;
    const base = COMPOUND[operator];
    const value = this.emit(right);
    const updated = base ? `${current}.${field} ${base} (${value})` : value;
    const parts = fields.map(
      (item) =>
        `${safe(item)}: ${item === field ? updated : `${current}.${safe(item)}`}`,
    );
    this.store(object, `${type}(${parts.join(', ')})`);
  }

  private store(name: string, next: string): void {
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
    if (name === 'table.cell') {
      this.drawings.cell(expression.args);
      return;
    }
    if (this.riskCall(name, expression.args)) return;
    if (this.drawings.update(name, expression.args)) return;
    if (
      ['label.new', 'line.new', 'box.new'].includes(name) &&
      this.drawings.create(name, expression.args, undefined, false)
    ) {
      return;
    }
    const receiver = name.split('.')[0] ?? '';
    if (
      name.startsWith('array.') ||
      name.startsWith('map.') ||
      this.arrays.has(receiver) ||
      this.maps.has(receiver)
    ) {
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
