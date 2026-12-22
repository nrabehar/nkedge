import type {
  Argument,
  Block,
  Expression,
  FieldDeclaration,
  FunctionDeclaration,
  IfExpression,
  OnExpression,
  OutputStatement,
  Parameter,
  Pattern,
  Program,
  Property,
  Statement,
  TypeDeclaration,
  TypeNode,
} from './ast';

class UnsupportedConstruct extends Error {}

const INDENT = '    ';
const WRAP_AT = 96;

const NULLISH = 2;
const OR = 3;
const AND = 4;
const NOT = 5;
const UNARY = 9;
const POSTFIX = 10;

const BINARY: Readonly<Record<string, { level: number; text: string }>> = {
  '??': { level: NULLISH, text: '??' },
  '||': { level: OR, text: 'or' },
  '&&': { level: AND, text: 'and' },
  '==': { level: 5, text: '==' },
  '!=': { level: 5, text: '!=' },
  '<': { level: 6, text: '<' },
  '<=': { level: 6, text: '<=' },
  '>': { level: 6, text: '>' },
  '>=': { level: 6, text: '>=' },
  '+': { level: 7, text: '+' },
  '-': { level: 7, text: '-' },
  '*': { level: 8, text: '*' },
  '/': { level: 8, text: '/' },
  '%': { level: 8, text: '%' },
};

const ESCAPES: Readonly<Record<string, string>> = {
  '\\': '\\\\',
  '"': '\\"',
  '\n': '\\n',
  '\t': '\\t',
  '\r': '\\r',
  '\0': '\\0',
};

const quote = (value: string): string =>
  `"${value.replace(/[\\"\n\t\r\0]/g, (char) => ESCAPES[char] ?? char)}"`;

const numberText = (value: number, isInt: boolean): string => {
  const text = String(value);
  return !isInt && /^\d+$/.test(text) ? `${text}.0` : text;
};

const colorText = (rgba: number): string => {
  const hex = (rgba >>> 0).toString(16).padStart(8, '0').toUpperCase();
  return hex.endsWith('FF') ? `#${hex.slice(0, 6)}` : `#${hex}`;
};

const unsupported = (what: string): never => {
  throw new UnsupportedConstruct(what);
};

const singleExpression = (block: Block): Expression | undefined => {
  const [only] = block.statements;
  return block.statements.length === 1 && only?.kind === 'expressionStatement'
    ? only.expression
    : undefined;
};

const isTernary = (expression: IfExpression): boolean => {
  if (!singleExpression(expression.consequent)) return false;
  const otherwise = expression.otherwise;
  if (!otherwise) return false;
  if (otherwise.kind === 'block')
    return singleExpression(otherwise) !== undefined;
  return isTernary(otherwise);
};

const ORDERS: readonly string[] = ['enter', 'exit', 'cancel'];

const groupOf = (statement: Statement): string => {
  switch (statement.kind) {
    case 'param':
    case 'anchor':
      return 'input';
    case 'output':
      return ORDERS.includes(statement.output) ? 'order' : 'output';
    case 'function':
    case 'typeDeclaration':
      return 'definition';
    default:
      return 'code';
  }
};

const separated = (before: Statement, after: Statement): boolean => {
  const group = groupOf(before);
  return group !== groupOf(after) || group === 'definition';
};

interface Scope {
  barrier: boolean;
  names: Set<string>;
}

class Printer {
  private readonly lines: string[] = [];
  private depth = 0;
  private scopes: Scope[] = [{ barrier: true, names: new Set() }];

  print(program: Program): string {
    const header = program.header;
    if (header) {
      const props = header.properties.map((item) => this.keyword(item));
      this.emit(
        this.wrapCall(header.scriptKind, [
          this.expression(header.title),
          ...props,
        ]),
      );
    }
    this.blank();
    this.statements(program.body);
    return `${this.lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()}\n`;
  }

  private emit(text: string): void {
    this.lines.push(`${INDENT.repeat(this.depth)}${text}`);
  }

  private blank(): void {
    if (this.lines.length > 0) this.lines.push('');
  }

  private scoped<T>(barrier: boolean, names: string[], run: () => T): T {
    this.scopes.push({ barrier, names: new Set(names) });
    try {
      return run();
    } finally {
      this.scopes.pop();
    }
  }

  private indented<T>(run: () => T): T {
    this.depth += 1;
    try {
      return run();
    } finally {
      this.depth -= 1;
    }
  }

  private visible(name: string): boolean {
    for (let index = this.scopes.length - 1; index >= 0; index--) {
      const scope = this.scopes[index];
      if (scope?.names.has(name)) return true;
      if (scope?.barrier) return false;
    }
    return false;
  }

  private declare(name: string): void {
    if (this.visible(name)) {
      unsupported(`'${name}' is declared twice in the same function`);
    }
    this.scopes[this.scopes.length - 1]?.names.add(name);
  }

  private keyword(property: Property): string {
    return `${property.key}=${this.expression(property.value)}`;
  }

  private statements(statements: readonly Statement[]): void {
    let previous: Statement | undefined;
    for (const statement of statements) {
      if (this.depth === 0 && previous && separated(previous, statement)) {
        this.blank();
      }
      this.statement(statement);
      previous = statement;
    }
  }

  private blockBody(block: Block, names: string[] = []): void {
    if (block.statements.length === 0) unsupported('an empty block');
    this.indented(() =>
      this.scoped(false, names, () => this.statements(block.statements)),
    );
  }

  private statement(statement: Statement): void {
    switch (statement.kind) {
      case 'declaration':
        this.declaration(statement);
        return;
      case 'param':
        this.declare(statement.name.name);
        this.emit(
          `${statement.name.name}${this.annotation(statement.typeAnnotation)} = ${this.inputCall(statement.defaultValue, statement.properties)}`,
        );
        return;
      case 'anchor':
        this.declare(statement.name.name);
        this.emit(`anchor ${statement.name.name}`);
        return;
      case 'output':
        this.output(statement);
        return;
      case 'assignment':
        this.emit(
          `${this.expression(statement.target)} ${statement.operator} ${this.expression(statement.value)}`,
        );
        return;
      case 'expressionStatement':
        this.expressionStatement(statement.expression);
        return;
      case 'for':
        this.forLoop(statement);
        return;
      case 'forIn':
        this.emit(
          statement.indexVariable
            ? `for ${statement.indexVariable.name}, ${statement.variable.name} in enumerate(${this.expression(statement.iterable)}):`
            : `for ${statement.variable.name} in ${this.expression(statement.iterable)}:`,
        );
        this.blockBody(
          statement.body,
          statement.indexVariable
            ? [statement.indexVariable.name, statement.variable.name]
            : [statement.variable.name],
        );
        return;
      case 'while':
        this.emit(`while ${this.expression(statement.condition)}:`);
        this.blockBody(statement.body);
        return;
      case 'break':
        this.emit('break');
        return;
      case 'continue':
        this.emit('continue');
        return;
      case 'return':
        this.emit(
          statement.value
            ? `return ${this.expression(statement.value)}`
            : 'return',
        );
        return;
      case 'function':
        this.functionDeclaration(statement);
        return;
      case 'typeDeclaration':
        this.typeDeclaration(statement);
        return;
      case 'import':
        this.emit(
          `import ${JSON.stringify(statement.library)} as ${statement.alias.name}`,
        );
        return;
    }
  }

  private annotation(type: TypeNode | undefined): string {
    return type ? `: ${this.type(type)}` : '';
  }

  private type(type: TypeNode): string {
    const args =
      type.typeArgs.length > 0
        ? `[${type.typeArgs.map((item) => this.type(item)).join(', ')}]`
        : '';
    return `${type.name}${args}${'[]'.repeat(type.arrayDepth)}`;
  }

  private inputCall(
    defaultValue: Expression,
    properties: readonly Property[],
  ): string {
    const rest = properties.map((item) => this.keyword(item));
    return this.wrapCall('input', [this.expression(defaultValue), ...rest]);
  }

  private wrapCall(name: string, parts: string[]): string {
    const flat = `${name}(${parts.join(', ')})`;
    if (INDENT.repeat(this.depth).length + flat.length + 12 <= WRAP_AT) {
      return flat;
    }
    const inner = INDENT.repeat(this.depth + 1);
    return `${name}(\n${parts.map((part) => `${inner}${part}`).join(',\n')},\n${INDENT.repeat(this.depth)})`;
  }

  private pattern(pattern: Pattern): string {
    if (pattern.kind === 'identifier') {
      this.declare(pattern.name);
      return pattern.name;
    }
    return pattern.elements
      .map((item) => {
        this.declare(item.name);
        return item.name;
      })
      .join(', ');
  }

  private declaration(
    statement: Extract<Statement, { kind: 'declaration' }>,
  ): void {
    const target = this.pattern(statement.pattern);
    const prefix = `${statement.exported ? 'export ' : ''}${statement.persistent ? 'varip ' : ''}${target}${this.annotation(statement.typeAnnotation)} = `;
    const value = statement.initializer;
    if (statement.recurrence) {
      this.emit(
        `${prefix}${this.expression(value)} then ${this.expression(statement.recurrence)}`,
      );
    } else if (value.kind === 'if' && !isTernary(value)) {
      this.ifBlocks(value, 'if', prefix);
    } else if (value.kind === 'on' && !singleExpression(value.body)) {
      this.onBlock(value, prefix);
    } else {
      this.emit(`${prefix}${this.expression(value)}`);
    }
  }

  private output(statement: OutputStatement): void {
    const kind = statement.output;
    const parts: string[] = [kind];
    if (kind === 'draw') parts.push(statement.shape ?? 'line');
    if (statement.side) parts.push(statement.side);
    if (statement.subject) parts.push(this.expression(statement.subject));
    if (statement.target) {
      parts.push('to', this.expression(statement.target));
    }
    if (statement.condition) {
      parts.push('when', this.expression(statement.condition));
    }
    if (statement.title) parts.push('as', this.expression(statement.title));
    const head = parts.join(' ');
    const props = statement.properties.map((item) => this.keyword(item));
    if (props.length === 0) {
      this.emit(head);
      return;
    }
    const flat = `${head}, ${props.join(', ')}`;
    if (INDENT.repeat(this.depth).length + flat.length <= WRAP_AT) {
      this.emit(flat);
      return;
    }
    this.emit(`${head},`);
    props.forEach((prop, index) => {
      this.emit(`${INDENT}${prop}${index < props.length - 1 ? ',' : ''}`);
    });
  }

  private forLoop(statement: Extract<Statement, { kind: 'for' }>): void {
    const step = statement.step;
    const descending =
      step?.kind === 'unary' &&
      step.operator === '-' &&
      step.operand.kind === 'number';
    if (step && !descending && !(step.kind === 'number')) {
      unsupported('a loop step that is not a number');
    }
    const end = this.exclusive(statement.to, descending);
    const parts = [this.expression(statement.from), end];
    if (step) parts.push(this.expression(step));
    this.emit(`for ${statement.variable.name} in range(${parts.join(', ')}):`);
    this.blockBody(statement.body, [statement.variable.name]);
  }

  private exclusive(to: Expression, descending: boolean): string {
    if (to.kind === 'number') {
      return numberText(to.value + (descending ? -1 : 1), to.isInt);
    }
    return `${this.expression(to, 7)} ${descending ? '-' : '+'} 1`;
  }

  private functionDeclaration(statement: FunctionDeclaration): void {
    const params = statement.params.map((item) => this.parameter(item));
    const owner = statement.receiver ? `${statement.receiver}.` : '';
    const returns = statement.returnType
      ? ` -> ${this.type(statement.returnType)}`
      : '';
    const prefix = statement.exported ? 'export ' : '';
    this.emit(
      `${prefix}def ${owner}${statement.name}(${params.join(', ')})${returns}:`,
    );
    const names = statement.params.map((item) => item.name);
    this.indented(() =>
      this.scoped(true, names, () =>
        this.scoped(false, [], () => this.body(statement.body)),
      ),
    );
  }

  private body(block: Block): void {
    if (block.statements.length === 0) unsupported('an empty function');
    const last = block.statements[block.statements.length - 1];
    this.statements(block.statements.slice(0, -1));
    if (
      last?.kind === 'expressionStatement' &&
      !(last.expression.kind === 'if' && !isTernary(last.expression)) &&
      last.expression.kind !== 'on'
    ) {
      this.emit(`return ${this.expression(last.expression)}`);
      return;
    }
    if (last) this.statement(last);
  }

  private parameter(parameter: Parameter): string {
    const typed = this.annotation(parameter.typeAnnotation);
    const value = parameter.defaultValue
      ? ` = ${this.expression(parameter.defaultValue)}`
      : '';
    return `${parameter.name}${typed}${value}`;
  }

  private typeDeclaration(statement: TypeDeclaration): void {
    const prefix = statement.exported ? 'export ' : '';
    if (statement.members) {
      this.emit(`${prefix}enum ${statement.name}:`);
      this.indented(() => {
        for (const member of statement.members ?? []) this.emit(member);
      });
      return;
    }
    this.emit(`${prefix}class ${statement.name}:`);
    this.indented(() => {
      for (const field of statement.fields) this.emit(this.field(field));
    });
  }

  private field(field: FieldDeclaration): string {
    const value = field.defaultValue
      ? ` = ${this.expression(field.defaultValue)}`
      : '';
    return `${field.name}: ${this.type(field.typeAnnotation)}${value}`;
  }

  private expressionStatement(expression: Expression): void {
    if (expression.kind === 'if' && !isTernary(expression)) {
      this.ifBlocks(expression, 'if');
      return;
    }
    if (expression.kind === 'on' && !singleExpression(expression.body)) {
      this.onBlock(expression);
      return;
    }
    this.emit(this.expression(expression));
  }

  private ifBlocks(expression: IfExpression, word: string, prefix = ''): void {
    this.emit(`${prefix}${word} ${this.expression(expression.condition)}:`);
    this.blockBody(expression.consequent);
    const otherwise = expression.otherwise;
    if (!otherwise) return;
    if (otherwise.kind === 'if') {
      this.ifBlocks(otherwise, 'elif');
      return;
    }
    this.emit('else:');
    this.blockBody(otherwise);
  }

  private onBlock(expression: OnExpression, prefix = ''): void {
    this.emit(`${prefix}${this.onHead(expression)}:`);
    this.blockBody(expression.body);
  }

  private onHead(expression: OnExpression): string {
    return `on ${this.expression(expression.timeframe)}${expression.live ? ' live' : ''}`;
  }

  expression(expression: Expression, parent = 0): string {
    const text = this.expressionText(expression);
    return parent > this.levelOf(expression) ? `(${text})` : text;
  }

  private levelOf(expression: Expression): number {
    switch (expression.kind) {
      case 'binary':
        return BINARY[expression.operator]?.level ?? 0;
      case 'unary':
        return expression.operator === '!' ? NOT - 0.5 : UNARY;
      case 'if':
      case 'on':
        return 0;
      default:
        return POSTFIX;
    }
  }

  private expressionText(expression: Expression): string {
    switch (expression.kind) {
      case 'number':
        return numberText(expression.value, expression.isInt);
      case 'string':
        return quote(expression.value);
      case 'bool':
        return expression.value ? 'True' : 'False';
      case 'none':
        return 'None';
      case 'color':
        return colorText(expression.rgba);
      case 'identifier':
        return expression.name;
      case 'unary':
        return expression.operator === '!'
          ? `not ${this.expression(expression.operand, NOT)}`
          : `${expression.operator}${this.expression(expression.operand, UNARY)}`;
      case 'binary': {
        const entry = BINARY[expression.operator];
        if (!entry) return unsupported(expression.operator);
        const logical = entry.level === AND || entry.level === OR;
        const side = (child: Expression, level: number): string =>
          this.expression(
            child,
            logical && child.kind === 'unary' && child.operator === '!'
              ? 0
              : level,
          );
        return `${side(expression.left, entry.level)} ${entry.text} ${side(expression.right, entry.level + 1)}`;
      }
      case 'call':
        return `${this.expression(expression.callee, POSTFIX)}(${expression.args.map((item) => this.argument(item)).join(', ')})`;
      case 'member':
        return `${this.expression(expression.object, POSTFIX)}.${expression.property}`;
      case 'index':
        return `${this.expression(expression.object, POSTFIX)}[${this.expression(expression.index)}]`;
      case 'history':
        return expression.offset
          ? `${this.expression(expression.object, POSTFIX)}.prev(${this.expression(expression.offset)})`
          : `${this.expression(expression.object, POSTFIX)}.prev`;
      case 'array':
        return `[${expression.elements.map((item) => this.expression(item)).join(', ')}]`;
      case 'tuple':
        return expression.elements.length === 1 && expression.elements[0]
          ? `(${this.expression(expression.elements[0])},)`
          : `(${expression.elements.map((item) => this.expression(item)).join(', ')})`;
      case 'if':
        return this.ternary(expression);
      case 'on': {
        const only = singleExpression(expression.body);
        if (!only)
          return unsupported('a multi-line on block inside an expression');
        return `${this.onHead(expression)}: ${this.expression(only)}`;
      }
      default:
        return unsupported('an expression');
    }
  }

  private ternary(expression: IfExpression): string {
    if (!isTernary(expression)) {
      return unsupported('an if block inside an expression');
    }
    const value = singleExpression(expression.consequent);
    const otherwise = expression.otherwise;
    if (!value || !otherwise) return unsupported('an if block');
    const alternative =
      otherwise.kind === 'block' ? singleExpression(otherwise) : undefined;
    if (otherwise.kind === 'block' && !alternative) {
      return unsupported('an if block');
    }
    const rest =
      otherwise.kind === 'if'
        ? this.ternary(otherwise)
        : this.expression(alternative ?? value, 1);
    return `${this.expression(value, 1)} if ${this.expression(expression.condition, 1)} else ${rest}`;
  }

  private argument(argument: Argument): string {
    const value = this.expression(argument.value);
    return argument.name ? `${argument.name}=${value}` : value;
  }
}

export const toPython = (program: Program): string =>
  new Printer().print(program);
