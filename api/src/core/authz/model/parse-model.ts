import type {
  AuthzModel,
  Definition,
  Expr,
  RelationDef,
  SubjectRef,
} from './model.types';

type TokenKind = 'name' | 'symbol' | 'end';

interface Token {
  kind: TokenKind;
  value: string;
  line: number;
}

const SYMBOLS = [
  '->',
  '{',
  '}',
  ':',
  '|',
  '#',
  '*',
  '=',
  '+',
  '&',
  '-',
  '(',
  ')',
  '@',
];
const NAME = /^[a-z][a-z0-9_]*/;

export class ModelError extends Error {
  constructor(message: string, line?: number) {
    super(line === undefined ? message : `line ${line}: ${message}`);
    this.name = 'ModelError';
  }
}

const tokenize = (source: string): Token[] => {
  const tokens: Token[] = [];
  let line = 1;
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const char = rest[0] ?? '';
    if (char === '\n') {
      line += 1;
      index += 1;
      continue;
    }
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    const name = NAME.exec(rest);
    if (name) {
      tokens.push({ kind: 'name', value: name[0], line });
      index += name[0].length;
      continue;
    }
    const symbol = SYMBOLS.find((item) => rest.startsWith(item));
    if (!symbol) throw new ModelError(`unexpected character "${char}"`, line);
    tokens.push({ kind: 'symbol', value: symbol, line });
    index += symbol.length;
  }
  tokens.push({ kind: 'end', value: '', line });
  return tokens;
};

class Parser {
  private position = 0;

  constructor(private readonly tokens: Token[]) {}

  private peek(): Token {
    return this.tokens[this.position] ?? { kind: 'end', value: '', line: 0 };
  }

  private next(): Token {
    const token = this.peek();
    this.position += 1;
    return token;
  }

  private accept(value: string): boolean {
    const token = this.peek();
    if (token.kind === 'symbol' && token.value === value) {
      this.position += 1;
      return true;
    }
    return false;
  }

  private expect(value: string): void {
    const token = this.next();
    if (token.value !== value || token.kind === 'end') {
      throw new ModelError(
        `expected "${value}" but found "${token.value || 'end'}"`,
        token.line,
      );
    }
  }

  private name(): string {
    const token = this.next();
    if (token.kind !== 'name') {
      throw new ModelError(
        `expected a name but found "${token.value || 'end'}"`,
        token.line,
      );
    }
    return token.value;
  }

  parse(): AuthzModel {
    const definitions = new Map<string, Definition>();
    while (this.peek().kind !== 'end') {
      const keyword = this.peek();
      if (this.name() !== 'definition') {
        throw new ModelError('expected "definition"', keyword.line);
      }
      const definition = this.definition();
      if (definitions.has(definition.name)) {
        throw new ModelError(
          `definition "${definition.name}" is declared twice`,
          keyword.line,
        );
      }
      definitions.set(definition.name, definition);
    }
    return { definitions };
  }

  private definition(): Definition {
    const name = this.name();
    const definition: Definition = {
      name,
      relations: new Map(),
      permissions: new Map(),
    };
    this.expect('{');
    while (!this.accept('}')) {
      const token = this.peek();
      const keyword = this.name();
      const member = this.name();
      if (
        definition.relations.has(member) ||
        definition.permissions.has(member)
      ) {
        throw new ModelError(
          `"${name}#${member}" is declared twice`,
          token.line,
        );
      }
      if (keyword === 'relation') {
        definition.relations.set(member, this.relation(member));
      } else if (keyword === 'permission') {
        this.expect('=');
        definition.permissions.set(member, {
          name: member,
          expr: this.expression(),
        });
      } else {
        throw new ModelError(
          `expected "relation" or "permission" but found "${keyword}"`,
          token.line,
        );
      }
    }
    return definition;
  }

  private relation(name: string): RelationDef {
    this.expect(':');
    const subjects: SubjectRef[] = [this.subject()];
    while (this.accept('|')) subjects.push(this.subject());
    let derived = false;
    if (this.accept('@')) {
      const token = this.peek();
      if (this.name() !== 'derived') {
        throw new ModelError('only "@derived" is supported', token.line);
      }
      derived = true;
    }
    return { name, subjects, derived };
  }

  private subject(): SubjectRef {
    const type = this.name();
    if (this.accept(':')) {
      this.expect('*');
      return { type, relation: '', wildcard: true };
    }
    if (this.accept('#')) {
      return { type, relation: this.name(), wildcard: false };
    }
    return { type, relation: '', wildcard: false };
  }

  private expression(): Expr {
    const first = this.term();
    const operator = this.peek();
    if (
      operator.kind !== 'symbol' ||
      !['+', '&', '-'].includes(operator.value)
    ) {
      return first;
    }
    const items = [first];
    const op = operator.value;
    while (this.accept(op)) items.push(this.term());
    const after = this.peek();
    if (after.kind === 'symbol' && ['+', '&', '-'].includes(after.value)) {
      throw new ModelError(
        'mixing "+", "&" and "-" needs parentheses',
        after.line,
      );
    }
    if (op === '+') return { op: 'union', children: items };
    if (op === '&') return { op: 'intersection', children: items };
    let expr = first;
    for (const subtract of items.slice(1))
      expr = { op: 'exclusion', base: expr, subtract };
    return expr;
  }

  private term(): Expr {
    if (this.accept('(')) {
      const inner = this.expression();
      this.expect(')');
      return inner;
    }
    const name = this.name();
    if (this.accept('->')) {
      return { op: 'arrow', relation: name, permission: this.name() };
    }
    return { op: 'ref', name };
  }
}

const memberExists = (definition: Definition, name: string): boolean =>
  definition.relations.has(name) || definition.permissions.has(name);

const refsOf = (expr: Expr): string[] => {
  switch (expr.op) {
    case 'ref':
      return [expr.name];
    case 'arrow':
      return [];
    case 'union':
    case 'intersection':
      return expr.children.flatMap(refsOf);
    default:
      return [...refsOf(expr.base), ...refsOf(expr.subtract)];
  }
};

const arrowsOf = (expr: Expr): { relation: string; permission: string }[] => {
  switch (expr.op) {
    case 'ref':
      return [];
    case 'arrow':
      return [expr];
    case 'union':
    case 'intersection':
      return expr.children.flatMap(arrowsOf);
    default:
      return [...arrowsOf(expr.base), ...arrowsOf(expr.subtract)];
  }
};

const checkSubjects = (model: AuthzModel, definition: Definition): void => {
  for (const relation of definition.relations.values()) {
    for (const subject of relation.subjects) {
      const target = model.definitions.get(subject.type);
      const where = `${definition.name}#${relation.name}`;
      if (!target) {
        throw new ModelError(
          `${where} refers to unknown type "${subject.type}"`,
        );
      }
      if (subject.relation && !memberExists(target, subject.relation)) {
        throw new ModelError(
          `${where} refers to unknown "${subject.type}#${subject.relation}"`,
        );
      }
      if (relation.derived && (subject.relation || subject.wildcard)) {
        throw new ModelError(`${where} is derived and must list plain types`);
      }
    }
  }
};

const checkPermissions = (model: AuthzModel, definition: Definition): void => {
  for (const permission of definition.permissions.values()) {
    const where = `${definition.name}#${permission.name}`;
    for (const ref of refsOf(permission.expr)) {
      if (!memberExists(definition, ref)) {
        throw new ModelError(`${where} refers to unknown "${ref}"`);
      }
    }
    for (const arrow of arrowsOf(permission.expr)) {
      const relation = definition.relations.get(arrow.relation);
      if (!relation) {
        throw new ModelError(
          `${where} walks "${arrow.relation}" which is not a relation`,
        );
      }
      for (const subject of relation.subjects) {
        if (subject.relation || subject.wildcard) {
          throw new ModelError(
            `${where} walks "${arrow.relation}" which allows usersets or wildcards`,
          );
        }
        const target = model.definitions.get(subject.type);
        if (!target || !memberExists(target, arrow.permission)) {
          throw new ModelError(
            `${where} needs "${subject.type}#${arrow.permission}"`,
          );
        }
      }
    }
  }
};

const checkLocalCycles = (definition: Definition): void => {
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (name: string, trail: string[]): void => {
    const permission = definition.permissions.get(name);
    if (!permission) return;
    const current = state.get(name);
    if (current === 'done') return;
    if (current === 'visiting') {
      throw new ModelError(
        `${definition.name} has a cycle: ${[...trail, name].join(' -> ')}`,
      );
    }
    state.set(name, 'visiting');
    for (const ref of refsOf(permission.expr)) visit(ref, [...trail, name]);
    state.set(name, 'done');
  };
  for (const name of definition.permissions.keys()) visit(name, []);
};

const checkGrantRules = (definition: Definition): void => {
  for (const relation of definition.relations.values()) {
    if (relation.derived) continue;
    const specific = `grant_${relation.name}`;
    if (
      !definition.permissions.has(specific) &&
      !definition.permissions.has('grant')
    ) {
      throw new ModelError(
        `${definition.name}#${relation.name} can be granted but neither "grant" nor "${specific}" is defined`,
      );
    }
  }
};

const validateModel = (model: AuthzModel): AuthzModel => {
  for (const definition of model.definitions.values()) {
    checkSubjects(model, definition);
    checkPermissions(model, definition);
    checkLocalCycles(definition);
    checkGrantRules(definition);
  }
  return model;
};

export const parseModel = (source: string): AuthzModel =>
  validateModel(new Parser(tokenize(source)).parse());

export const grantPermissionFor = (
  definition: Definition,
  relation: string,
): string => {
  const specific = `grant_${relation}`;
  return definition.permissions.has(specific) ? specific : 'grant';
};
