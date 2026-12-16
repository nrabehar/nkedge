import type { Value } from '../runtime/value';
import { SOURCE_NAMES } from '../stdlib/market';
import { findFunction, findValue, isNamespace } from '../stdlib/registry';
import type { FunctionSpec, ParamSpec } from '../stdlib/spec';
import type {
  AnchorDeclaration,
  Assignment,
  Block,
  CallExpression,
  Expression,
  HistoryExpression,
  IfExpression,
  MemberExpression,
  OnExpression,
  OutputStatement,
  ParamDeclaration,
  Program,
  Property,
  Qualifier,
  ScriptKind,
  Statement,
  VariableDeclaration,
} from '../syntax/ast';
import { DiagnosticBag } from '../syntax/diagnostics';
import { isEffectFree } from '../syntax/purity';
import type { SourceFile, Span } from '../syntax/source';
import {
  DEFAULT_STRATEGY,
  FILLS,
  SIZINGS,
  type StrategySettings,
} from './strategy-settings';
import { bindArguments, type FormalParameter } from './binder';
import { parseTimeframe } from '../runtime/timeframe';
import { evaluateConst, type ConstEnvironment } from './const-eval';
import {
  DRAW_SCHEMAS,
  HEADER_SCHEMAS,
  OUTPUT_SCHEMAS,
  PARAM_SCHEMAS,
  type PropertyType,
  type Schema,
} from './schemas';
import type {
  Analysis,
  CallInfo,
  ExprInfo,
  FunctionSymbol,
  OutputPlan,
  ParamDefinition,
  ParamKind,
  Resolution,
  ScriptInfo,
  VariableOrigin,
  VariableSymbol,
} from './symbols';
import {
  ANY,
  BOOL,
  COLOR,
  INT,
  NONE,
  NUMBER,
  QUALIFIER_LABEL,
  TEXT,
  VOID,
  compareQualifiers,
  isAssignable,
  isNumeric,
  isPrimitive,
  listOf,
  maxQualifier,
  minQualifier,
  resolveTypeNode,
  tupleOf,
  typeToString,
  unify,
  type Type,
} from './types';

interface FunctionFrame {
  symbol: FunctionSymbol;
  returns: ExprInfo[];
}

const PROPERTY_TYPES: Readonly<Record<PropertyType, Type | undefined>> = {
  color: COLOR,
  int: INT,
  number: NUMBER,
  bool: BOOL,
  text: TEXT,
  enum: undefined,
  texts: listOf(TEXT),
};

const PARAM_TYPES: Readonly<Record<ParamKind, Type>> = {
  int: INT,
  number: NUMBER,
  bool: BOOL,
  text: TEXT,
  choice: TEXT,
  color: COLOR,
  source: NUMBER,
};

const SOURCE_SET: ReadonlySet<string> = new Set(SOURCE_NAMES);

const kindOfType = (type: Type): ParamKind | undefined => {
  if (type.kind !== 'primitive') return undefined;
  switch (type.name) {
    case 'int':
    case 'number':
    case 'bool':
    case 'text':
    case 'color':
      return type.name;
    default:
      return undefined;
  }
};

const info = (
  type: Type,
  qualifier: Qualifier,
  params: readonly VariableSymbol[] = [],
): ExprInfo => ({
  type,
  qualifier,
  params,
});

const union = (
  lists: readonly (readonly VariableSymbol[])[],
): readonly VariableSymbol[] => [...new Set(lists.flat())];

const strongest = (
  items: readonly ExprInfo[],
  start: Qualifier = 'const',
): Qualifier =>
  items.reduce<Qualifier>(
    (acc, item) => maxQualifier(acc, item.qualifier),
    start,
  );

const strategySettings = (
  props: Readonly<Record<string, Value>>,
): StrategySettings => {
  const pickNumber = (key: string, fallback: number, minimum: number) => {
    const value = props[key];
    return typeof value === 'number' && value >= minimum ? value : fallback;
  };
  const sizing = SIZINGS.find((item) => item === props['sizing']);
  const fill = FILLS.find((item) => item === props['fill']);
  return {
    capital: pickNumber('capital', DEFAULT_STRATEGY.capital, 1),
    commission: pickNumber('commission', DEFAULT_STRATEGY.commission, 0),
    slippage: pickNumber('slippage', DEFAULT_STRATEGY.slippage, 0),
    size: pickNumber('size', DEFAULT_STRATEGY.size, 0),
    sizing: sizing ?? DEFAULT_STRATEGY.sizing,
    pyramiding: Math.trunc(
      pickNumber('pyramiding', DEFAULT_STRATEGY.pyramiding, 1),
    ),
    leverage: pickNumber('leverage', DEFAULT_STRATEGY.leverage, 0.01),
    fill: fill ?? DEFAULT_STRATEGY.fill,
  };
};

const dottedName = (node: Expression): string | undefined => {
  if (node.kind === 'identifier') return node.name;
  if (node.kind === 'member') {
    const base = dottedName(node.object);
    return base === undefined ? undefined : `${base}.${node.property}`;
  }
  return undefined;
};

class Checker {
  private readonly diagnostics = new DiagnosticBag();
  private readonly infos = new Map<number, ExprInfo>();
  private readonly resolutions = new Map<number, Resolution>();
  private readonly calls = new Map<number, CallInfo>();
  private readonly declarations = new Map<number, readonly VariableSymbol[]>();
  private readonly functions = new Map<number, FunctionSymbol>();
  private readonly userFunctions = new Map<string, FunctionSymbol>();
  private readonly paramDefinitions: ParamDefinition[] = [];
  private readonly outputPlans: OutputPlan[] = [];
  private readonly anchorNames: string[] = [];
  private readonly scopes: Map<string, VariableSymbol>[] = [new Map()];
  private readonly frames: FunctionFrame[] = [];
  private readonly environment: ConstEnvironment = {
    resolve: (node) => this.resolutions.get(node.id),
    call: (node) => this.calls.get(node.id),
  };
  private nextSymbol = 1;
  private conditional = 0;
  private loops = 0;
  private onScope = 0;
  private onOrigin = 0;
  private script: ScriptInfo = {
    kind: 'indicator',
    title: 'Untitled',
    short: '',
    overlay: false,
    precision: undefined,
    strategy: undefined,
  };

  private readonly source: SourceFile;
  private readonly program: Program;
  constructor(
    source: SourceFile,
    program: Program,
    diagnostics: DiagnosticBag,
  ) {
    this.source = source;
    this.program = program;
    for (const item of diagnostics.toArray()) {
      this.diagnostics.report(
        item.severity,
        item.code,
        item.message,
        item.span,
      );
    }
  }

  run(): Analysis {
    this.checkHeader();
    this.predeclareFunctions();
    for (const statement of this.program.body) this.checkTopLevel(statement);
    return {
      source: this.source,
      program: this.program,
      script: this.script,
      info: this.infos,
      resolutions: this.resolutions,
      calls: this.calls,
      declarations: this.declarations,
      functions: this.functions,
      params: this.paramDefinitions,
      outputs: this.outputPlans,
      anchors: this.anchorNames,
      diagnostics: this.diagnostics.toArray(),
    };
  }

  private error(code: string, message: string, span: Span): void {
    this.diagnostics.error(code, message, span);
  }

  private warn(code: string, message: string, span: Span): void {
    this.diagnostics.warning(code, message, span);
  }

  private constant(node: Expression): Value | undefined {
    return evaluateConst(node, this.environment)?.value;
  }

  private checkHeader(): void {
    const header = this.program.header;
    if (!header) return;
    const kind: ScriptKind = header.scriptKind;
    const titleInfo = this.check(header.title);
    const title = this.constant(header.title);
    if (!isPrimitive(titleInfo.type, 'text') || typeof title !== 'string') {
      this.error(
        'S002',
        'The script title must be a text literal',
        header.title.span,
      );
    }
    const { props } = this.checkProperties(
      header.properties,
      HEADER_SCHEMAS[kind],
      'the script',
      true,
    );
    const short = props['short'];
    const overlay = props['overlay'];
    const precision = props['precision'];
    this.script = {
      kind,
      title: typeof title === 'string' ? title : 'Untitled',
      short: typeof short === 'string' ? short : '',
      overlay: typeof overlay === 'boolean' ? overlay : kind !== 'indicator',
      precision: typeof precision === 'number' ? precision : undefined,
      strategy: kind === 'strategy' ? strategySettings(props) : undefined,
    };
  }

  private predeclareFunctions(): void {
    for (const statement of this.program.body) {
      if (statement.kind !== 'function') continue;
      if (statement.receiver) {
        this.error(
          'S900',
          'Methods on record types are not available yet',
          statement.span,
        );
        continue;
      }
      if (this.userFunctions.has(statement.name)) {
        this.error(
          'S003',
          `The function '${statement.name}' is already defined`,
          statement.span,
        );
        continue;
      }
      const symbol: FunctionSymbol = {
        kind: 'function',
        id: this.nextSymbol++,
        name: statement.name,
        declaration: statement,
        params: [],
        returnType: ANY,
        resultQualifier: 'const',
        resultParams: [],
        stateful: false,
        state: 'pending',
      };
      this.userFunctions.set(statement.name, symbol);
      this.functions.set(statement.id, symbol);
    }
  }

  private checkTopLevel(statement: Statement): void {
    switch (statement.kind) {
      case 'param':
        this.checkParam(statement);
        break;
      case 'declaration':
        this.checkTopLevelDeclaration(statement);
        break;
      case 'function': {
        const symbol = this.functions.get(statement.id);
        if (symbol) this.ensureChecked(symbol);
        break;
      }
      case 'anchor':
        this.checkAnchor(statement);
        break;
      case 'output':
        this.checkOutput(statement);
        break;
      case 'typeDeclaration':
        this.error(
          'S900',
          'Record types are not available yet',
          statement.span,
        );
        break;
      default:
        this.error(
          'S010',
          'Only param, anchor, let, fn and output statements are allowed at the top level',
          statement.span,
        );
    }
  }

  private pushScope(): void {
    this.scopes.push(new Map());
  }

  private popScope(): void {
    this.scopes.pop();
  }

  private lookup(name: string): VariableSymbol | undefined {
    for (let index = this.scopes.length - 1; index >= 0; index -= 1) {
      const found = this.scopes[index]?.get(name);
      if (found) return found;
    }
    return undefined;
  }

  private newSymbol(
    name: string,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
    polymorphic: boolean,
  ): VariableSymbol {
    return {
      kind: 'variable',
      id: this.nextSymbol++,
      name,
      origin,
      type,
      qualifier,
      global:
        this.frames.length === 0 &&
        (this.scopes.length === 1 || this.scopes.length === this.onScope),
      history: false,
      defining: false,
      polymorphic,
      requirement: undefined,
    };
  }

  private declare(
    name: string,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
    span: Span,
    polymorphic = false,
  ): VariableSymbol {
    const scope = this.scopes[this.scopes.length - 1];
    const symbol = this.newSymbol(name, origin, type, qualifier, polymorphic);
    if (scope?.has(name))
      this.error('S003', `'${name}' is already declared in this scope`, span);
    scope?.set(name, symbol);
    return symbol;
  }

  private requireQualifier(
    expression: ExprInfo,
    needs: Qualifier,
    span: Span,
    what: string,
  ): void {
    for (const symbol of expression.params) {
      symbol.requirement = symbol.requirement
        ? minQualifier(symbol.requirement, needs)
        : needs;
    }
    if (compareQualifiers(expression.qualifier, needs) > 0) {
      this.error(
        'S040',
        `${what} must be ${QUALIFIER_LABEL[needs]}, but this expression is ${QUALIFIER_LABEL[expression.qualifier]}`,
        span,
      );
    }
  }

  private expect(expected: Type, actual: Type, span: Span, what: string): void {
    if (!isAssignable(expected, actual)) {
      this.error(
        'S020',
        `${what} must be ${typeToString(expected)}, but this is ${typeToString(actual)}`,
        span,
      );
    }
  }

  private check(node: Expression): ExprInfo {
    const result = this.checkNode(node);
    this.infos.set(node.id, result);
    return result;
  }

  private checkNode(node: Expression): ExprInfo {
    switch (node.kind) {
      case 'number':
        return info(node.isInt ? INT : NUMBER, 'const');
      case 'string':
        return info(TEXT, 'const');
      case 'bool':
        return info(BOOL, 'const');
      case 'color':
        return info(COLOR, 'const');
      case 'none':
        return info(NONE, 'const');
      case 'identifier':
        return this.checkIdentifier(node.id, node.name, node.span);
      case 'member':
        return this.checkMember(node);
      case 'unary':
        return this.checkUnary(node.operator, node.operand);
      case 'binary':
        return this.checkBinary(node);
      case 'call':
        return this.checkCall(node);
      case 'index':
        return this.checkIndex(node);
      case 'history':
        return this.checkHistory(node);
      case 'if':
        return this.checkIf(node);
      case 'on':
        return this.checkOn(node);
      case 'array':
        return this.checkList(node.elements, node.span);
      default: {
        const elements = node.elements.map((element) => this.check(element));
        return info(
          tupleOf(elements.map((element) => element.type)),
          strongest(elements),
          union(elements.map((element) => element.params)),
        );
      }
    }
  }

  private checkIdentifier(
    id: number,
    name: string,
    span: Span,
    past = false,
  ): ExprInfo {
    const variable = this.lookup(name);
    if (variable) {
      this.resolutions.set(id, { kind: 'variable', symbol: variable });
      if (this.onScope > 0 && !this.visibleInOn(variable)) {
        this.error(
          'S061',
          `'${name}' changes from bar to bar outside the on block, so it is not visible inside. Only params and constants are shared; compute it again inside the block`,
          span,
        );
      }
      if (variable.defining && !past) {
        this.error(
          'S021',
          `Inside its own definition, '${name}' can only be read as ${name}.prev`,
          span,
        );
      }
      return info(
        variable.type,
        variable.polymorphic ? 'const' : variable.qualifier,
        variable.polymorphic ? [variable] : [],
      );
    }
    if (this.userFunctions.has(name) || findFunction(name)) {
      this.error(
        'S022',
        `'${name}' is a function; call it with parentheses`,
        span,
      );
      return info(ANY, 'const');
    }
    const value = findValue(name);
    if (value) {
      this.resolutions.set(id, { kind: 'value', spec: value });
      return info(value.type, value.qualifier);
    }
    if (isNamespace(name)) {
      this.error(
        'S023',
        `'${name}' is a group; pick one of its members, like ${name}.something`,
        span,
      );
      return info(ANY, 'const');
    }
    this.error('S001', `Unknown name '${name}'`, span);
    return info(ANY, 'const');
  }

  private checkMember(node: MemberExpression): ExprInfo {
    const name = dottedName(node);
    const root = dottedName(node.object)?.split('.')[0];
    if (name && root && !this.lookup(root) && isNamespace(root)) {
      const value = findValue(name);
      if (value) {
        this.resolutions.set(node.id, { kind: 'value', spec: value });
        return info(value.type, value.qualifier);
      }
      this.error('S001', `Unknown name '${name}'`, node.span);
      return info(ANY, 'const');
    }
    const object = this.check(node.object);
    this.error(
      'S024',
      `A value of type ${typeToString(object.type)} has no member '${node.property}'`,
      node.propertySpan,
    );
    return info(ANY, object.qualifier, object.params);
  }

  private checkUnary(operator: string, operandNode: Expression): ExprInfo {
    const operand = this.check(operandNode);
    if (operator === '!') {
      this.expect(BOOL, operand.type, operandNode.span, "The operand of '!'");
      return info(BOOL, operand.qualifier, operand.params);
    }
    if (!isNumeric(operand.type) && operand.type.kind !== 'any') {
      this.error(
        'S020',
        `'${operator}' needs a number, but this is ${typeToString(operand.type)}`,
        operandNode.span,
      );
    }
    return info(operand.type, operand.qualifier, operand.params);
  }

  private checkBinary(node: Expression & { kind: 'binary' }): ExprInfo {
    const left = this.check(node.left);
    const lazy =
      node.operator === '&&' ||
      node.operator === '||' ||
      node.operator === '??';
    const skipped = lazy && !isEffectFree(node.right);
    if (skipped) this.conditional += 1;
    const right = this.check(node.right);
    if (skipped) this.conditional -= 1;
    return info(
      this.binaryType(node, left.type, right.type),
      maxQualifier(left.qualifier, right.qualifier),
      union([left.params, right.params]),
    );
  }

  private binaryType(
    node: Expression & { kind: 'binary' },
    left: Type,
    right: Type,
  ): Type {
    const { operator } = node;
    const comparison = ['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(
      operator,
    );
    if (left.kind === 'any' || right.kind === 'any')
      return comparison ? BOOL : ANY;
    switch (operator) {
      case '&&':
      case '||':
        this.expect(
          BOOL,
          left,
          node.left.span,
          `The left side of '${operator}'`,
        );
        this.expect(
          BOOL,
          right,
          node.right.span,
          `The right side of '${operator}'`,
        );
        return BOOL;
      case '??': {
        if (isPrimitive(left, 'bool')) {
          this.error(
            'S025',
            'A bool is never none, so ?? has no effect here',
            node.left.span,
          );
          return left;
        }
        const merged = unify(left, right);
        if (!merged) {
          this.error(
            'S020',
            `'??' mixes ${typeToString(left)} and ${typeToString(right)}`,
            node.span,
          );
          return left;
        }
        return merged;
      }
      case '==':
      case '!=':
        if (!unify(left, right)) {
          this.error(
            'S020',
            `Cannot compare ${typeToString(left)} with ${typeToString(right)}`,
            node.span,
          );
        }
        return BOOL;
      case '<':
      case '<=':
      case '>':
      case '>=':
        this.expectNumeric(left, node.left.span, operator);
        this.expectNumeric(right, node.right.span, operator);
        return BOOL;
      case '+':
        if (isPrimitive(left, 'text') || isPrimitive(right, 'text'))
          return TEXT;
        return this.arithmetic(node, left, right);
      default:
        return this.arithmetic(node, left, right);
    }
  }

  private expectNumeric(type: Type, span: Span, operator: string): void {
    if (!isNumeric(type) && type.kind !== 'none') {
      this.error(
        'S020',
        `'${operator}' needs numbers, but this is ${typeToString(type)}`,
        span,
      );
    }
  }

  private arithmetic(
    node: Expression & { kind: 'binary' },
    left: Type,
    right: Type,
  ): Type {
    this.expectNumeric(left, node.left.span, node.operator);
    this.expectNumeric(right, node.right.span, node.operator);
    if (node.operator === '/') return NUMBER;
    return isPrimitive(left, 'int') && isPrimitive(right, 'int') ? INT : NUMBER;
  }

  private checkIndex(node: Expression & { kind: 'index' }): ExprInfo {
    const object = this.check(node.object);
    const index = this.check(node.index);
    this.expect(INT, index.type, node.index.span, 'A list position');
    if (object.type.kind !== 'list' && object.type.kind !== 'any') {
      this.error(
        'S020',
        `Only lists can be indexed with [], this is ${typeToString(object.type)}; use .prev for history`,
        node.span,
      );
      return info(ANY, 'bar');
    }
    return info(
      object.type.kind === 'list' ? object.type.element : ANY,
      maxQualifier(object.qualifier, index.qualifier),
      union([object.params, index.params]),
    );
  }

  private checkHistory(node: HistoryExpression): ExprInfo {
    const subject = node.object;
    const object =
      subject.kind === 'identifier'
        ? this.remember(
            subject,
            this.checkIdentifier(subject.id, subject.name, subject.span, true),
          )
        : this.check(subject);
    if (node.offset) {
      const offset = this.check(node.offset);
      this.expect(
        INT,
        offset.type,
        node.offset.span,
        'The number of bars back',
      );
    }
    const target =
      node.object.kind === 'identifier'
        ? this.resolutions.get(node.object.id)
        : undefined;
    if (target?.kind === 'variable') {
      this.markHistory(target.symbol, node.span);
    } else if (target?.kind === 'value' && !target.spec.history) {
      if (target.spec.qualifier !== 'bar') {
        this.error(
          'S026',
          `'${target.spec.name}' does not change from bar to bar, so it has no history`,
          node.span,
        );
      } else {
        this.noteAnonymousHistory(node.span);
      }
    } else if (!target) {
      this.noteAnonymousHistory(node.span);
    }
    return info(object.type, 'bar');
  }

  private remember(node: Expression, result: ExprInfo): ExprInfo {
    this.infos.set(node.id, result);
    return result;
  }

  private noteAnonymousHistory(span: Span): void {
    if (this.conditional > 0) {
      this.warn(
        'S050',
        'The history of an expression is recorded on every bar; avoid conditions here',
        span,
      );
    }
    this.markStateful();
  }

  private markHistory(symbol: VariableSymbol, span: Span): void {
    if (!symbol.global) {
      this.error(
        'S027',
        `'${symbol.name}' is local to a function, so it has no history. Only top-level lets keep one`,
        span,
      );
      return;
    }
    symbol.history = true;
  }

  private markStateful(): void {
    const frame = this.frames[this.frames.length - 1];
    if (frame) frame.symbol.stateful = true;
  }

  private checkList(nodes: readonly Expression[], span: Span): ExprInfo {
    const elements = nodes.map((element) => this.check(element));
    let element: Type = ANY;
    for (const item of elements) {
      const merged = unify(element, item.type);
      if (!merged) {
        this.error('S020', 'A list holds one kind of value', span);
        break;
      }
      element = merged;
    }
    return info(
      listOf(element),
      strongest(elements),
      union(elements.map((item) => item.params)),
    );
  }

  private checkIf(node: IfExpression): ExprInfo {
    const condition = this.check(node.condition);
    this.expect(BOOL, condition.type, node.condition.span, 'The condition');
    const skipped = !isEffectFree(node);
    if (skipped) this.conditional += 1;
    const branches: ExprInfo[] = [this.checkBlockValue(node.consequent)];
    if (node.otherwise) {
      branches.push(
        node.otherwise.kind === 'block'
          ? this.checkBlockValue(node.otherwise)
          : this.check(node.otherwise),
      );
    }
    if (skipped) this.conditional -= 1;
    let type: Type = ANY;
    for (const branch of branches) {
      const merged = unify(type, branch.type);
      if (!merged) {
        this.error(
          'S020',
          'Both branches of an if must give the same kind of value',
          node.span,
        );
        break;
      }
      type = merged;
    }
    if (!node.otherwise && isPrimitive(type, 'bool')) {
      this.error(
        'S028',
        'An if without else cannot give a bool, because a bool is never none',
        node.span,
      );
    }
    return info(
      type,
      strongest(branches, condition.qualifier),
      union([condition.params, ...branches.map((branch) => branch.params)]),
    );
  }

  private visibleInOn(symbol: VariableSymbol): boolean {
    if (symbol.id >= this.onOrigin) return true;
    return (
      symbol.origin === 'parameter' ||
      compareQualifiers(symbol.qualifier, 'param') <= 0
    );
  }

  private checkOn(node: OnExpression): ExprInfo {
    const timeframe = this.check(node.timeframe);
    this.expect(TEXT, timeframe.type, node.timeframe.span, 'The timeframe');
    this.requireQualifier(
      timeframe,
      'param',
      node.timeframe.span,
      'The timeframe of an on block',
    );
    const named = this.constant(node.timeframe);
    if (typeof named === 'string' && !parseTimeframe(named)) {
      this.error(
        'S064',
        `'${named}' is not a timeframe. Use forms like 5m, 1H, 4H, 1D, 1W or 1M`,
        node.timeframe.span,
      );
    }
    if (this.frames.length > 0 || this.onScope > 0) {
      this.error(
        'S062',
        this.onScope > 0
          ? 'An on block cannot contain another on block'
          : 'An on block is only allowed outside functions',
        node.span,
      );
      return info(ANY, 'bar', timeframe.params);
    }
    const saved = { scope: this.onScope, origin: this.onOrigin };
    this.pushScope();
    this.onScope = this.scopes.length;
    this.onOrigin = this.nextSymbol;
    const value = this.checkOnBody(node);
    this.popScope();
    this.onScope = saved.scope;
    this.onOrigin = saved.origin;
    return info(value.type, 'bar', timeframe.params);
  }

  private checkOnBody(node: OnExpression): ExprInfo {
    const statements = node.body.statements;
    let value = info(ANY, 'bar');
    statements.forEach((statement, index) => {
      const last = index === statements.length - 1;
      if (statement.kind === 'declaration') {
        this.checkTopLevelDeclaration(statement);
        if (last) {
          this.error(
            'S060',
            'An on block must end with the value it gives back',
            statement.span,
          );
        }
        return;
      }
      if (statement.kind === 'expressionStatement' && last) {
        value = this.check(statement.expression);
        return;
      }
      this.error(
        'S060',
        'An on block only holds let declarations and a final value',
        statement.span,
      );
    });
    if (statements.length === 0) {
      this.error('S060', 'An on block must give back a value', node.span);
    }
    return value;
  }

  private checkBlockValue(block: Block): ExprInfo {
    this.pushScope();
    let value = info(VOID, 'const');
    for (const statement of block.statements) {
      value = this.checkLocalStatement(statement) ?? info(VOID, 'const');
    }
    this.popScope();
    return value;
  }

  private checkCall(node: CallExpression): ExprInfo {
    const callee = node.callee;
    let receiver: Expression | undefined;
    let name: string | undefined;
    let nameSpan = callee.span;
    if (callee.kind === 'identifier') {
      name = callee.name;
    } else if (callee.kind === 'member') {
      receiver = callee.object;
      name = callee.property;
      nameSpan = callee.propertySpan;
    }
    const checkArguments = (): void => {
      for (const argument of node.args) this.check(argument.value);
    };
    if (name === undefined) {
      this.error('S029', 'Only named functions can be called', callee.span);
      checkArguments();
      return info(ANY, 'bar');
    }
    if (callee.kind === 'identifier' && this.lookup(name)) {
      this.error('S029', `'${name}' is a value, not a function`, nameSpan);
      checkArguments();
      return info(ANY, 'bar');
    }
    const user = this.userFunctions.get(name);
    const builtin = user ? undefined : findFunction(name);
    if (!user && !builtin) {
      this.error('S001', `Unknown function '${name}'`, nameSpan);
      if (receiver) this.check(receiver);
      checkArguments();
      return info(ANY, 'bar');
    }
    const argumentInfos = new Map<Expression, ExprInfo>();
    if (receiver) argumentInfos.set(receiver, this.check(receiver));
    for (const argument of node.args)
      argumentInfos.set(argument.value, this.check(argument.value));
    if (user) return this.finishUserCall(node, user, receiver, argumentInfos);
    return builtin
      ? this.finishBuiltinCall(node, builtin, receiver, argumentInfos)
      : info(ANY, 'bar');
  }

  private finishBuiltinCall(
    node: CallExpression,
    spec: FunctionSpec,
    receiver: Expression | undefined,
    argumentInfos: ReadonlyMap<Expression, ExprInfo>,
  ): ExprInfo {
    const bound = bindArguments(
      spec.name,
      spec.params,
      spec.rest,
      receiver,
      node.args,
      node.span,
      this.diagnostics,
    );
    if (!bound) return info(ANY, 'bar');
    this.calls.set(node.id, {
      callee: { kind: 'builtin', spec },
      args: bound.ordered,
      rest: bound.rest,
    });
    const provided: ExprInfo[] = [];
    const types: Type[] = [];
    let lastProvided = -1;
    spec.params.forEach((param, index) => {
      const expression = bound.ordered[index];
      const argument = expression ? argumentInfos.get(expression) : undefined;
      if (expression && argument) {
        this.checkArgument(param, expression, argument);
        provided.push(argument);
        types[index] = argument.type;
        lastProvided = index;
      } else {
        types[index] = ANY;
      }
    });
    for (const expression of bound.rest) {
      const argument = argumentInfos.get(expression);
      if (argument && spec.rest) {
        this.checkArgument(spec.rest, expression, argument);
        provided.push(argument);
      }
    }
    if (spec.stateful) this.noteStateful(spec.name, node.span);
    const returns =
      typeof spec.returns === 'function'
        ? spec.returns(types.slice(0, lastProvided + 1))
        : spec.returns;
    if (spec.result === 'args') {
      return info(
        returns,
        strongest(provided),
        union(provided.map((argument) => argument.params)),
      );
    }
    return info(returns, spec.result);
  }

  private noteStateful(name: string, span: Span): void {
    if (this.conditional > 0) {
      this.warn(
        'S050',
        `'${name}' keeps a memory of past bars; inside a condition or a loop it can miss bars. Compute it first, then use the result`,
        span,
      );
    }
    this.markStateful();
  }

  private checkArgument(
    param: ParamSpec,
    expression: Expression,
    argument: ExprInfo,
  ): void {
    this.expect(
      param.type,
      argument.type,
      expression.span,
      `The argument '${param.name}'`,
    );
    if (param.needs !== 'bar') {
      this.requireQualifier(
        argument,
        param.needs,
        expression.span,
        `The argument '${param.name}'`,
      );
    }
  }

  private finishUserCall(
    node: CallExpression,
    symbol: FunctionSymbol,
    receiver: Expression | undefined,
    argumentInfos: ReadonlyMap<Expression, ExprInfo>,
  ): ExprInfo {
    this.ensureChecked(symbol);
    if (symbol.state === 'checking') {
      this.error(
        'S031',
        `'${symbol.name}' calls itself; recursion is not allowed`,
        node.span,
      );
      return info(ANY, 'bar');
    }
    const formal: FormalParameter[] = symbol.params.map((param, index) => ({
      name: param.name,
      optional: symbol.declaration.params[index]?.defaultValue !== undefined,
    }));
    const bound = bindArguments(
      symbol.name,
      formal,
      undefined,
      receiver,
      node.args,
      node.span,
      this.diagnostics,
    );
    if (!bound) return info(symbol.returnType, 'bar');
    this.calls.set(node.id, {
      callee: { kind: 'function', symbol },
      args: bound.ordered,
      rest: [],
    });
    const dependencies: (readonly VariableSymbol[])[] = [];
    let qualifier = symbol.resultQualifier;
    symbol.params.forEach((param, index) => {
      const expression = bound.ordered[index];
      const argument = expression ? argumentInfos.get(expression) : undefined;
      if (!expression || !argument) return;
      this.expect(
        param.type,
        argument.type,
        expression.span,
        `The argument '${param.name}'`,
      );
      if (param.requirement) {
        this.requireQualifier(
          argument,
          param.requirement,
          expression.span,
          `The argument '${param.name}'`,
        );
      }
      if (symbol.resultParams.includes(param)) {
        qualifier = maxQualifier(qualifier, argument.qualifier);
        dependencies.push(argument.params);
      }
    });
    if (symbol.stateful) this.noteStateful(symbol.name, node.span);
    return info(symbol.returnType, qualifier, union(dependencies));
  }

  private ensureChecked(symbol: FunctionSymbol): void {
    if (symbol.state !== 'pending') return;
    symbol.state = 'checking';
    const declaration = symbol.declaration;
    const frame: FunctionFrame = { symbol, returns: [] };
    const savedConditional = this.conditional;
    const savedLoops = this.loops;
    this.conditional = 0;
    this.loops = 0;
    this.frames.push(frame);
    this.pushScope();
    symbol.params = declaration.params.map((param) => {
      const annotated = param.typeAnnotation
        ? resolveTypeNode(param.typeAnnotation)
        : undefined;
      if (param.typeAnnotation && !annotated) {
        this.error(
          'S004',
          `Unknown type '${param.typeAnnotation.name}'`,
          param.typeAnnotation.span,
        );
      }
      const fromDefault = param.defaultValue
        ? this.check(param.defaultValue).type
        : NUMBER;
      const widened = isPrimitive(fromDefault, 'int') ? NUMBER : fromDefault;
      const type = annotated ?? (widened.kind === 'any' ? NUMBER : widened);
      return this.declare(
        param.name,
        'argument',
        type,
        'const',
        param.span,
        true,
      );
    });
    let last: ExprInfo | undefined;
    for (const statement of declaration.body.statements)
      last = this.checkLocalStatement(statement);
    const returned = [...frame.returns, ...(last ? [last] : [])];
    this.settleFunction(symbol, returned);
    this.popScope();
    this.frames.pop();
    this.conditional = savedConditional;
    this.loops = savedLoops;
    symbol.state = 'done';
  }

  private settleFunction(
    symbol: FunctionSymbol,
    returned: readonly ExprInfo[],
  ): void {
    const declaration = symbol.declaration;
    const declared = declaration.returnType
      ? resolveTypeNode(declaration.returnType)
      : undefined;
    let type: Type = declared ?? ANY;
    for (const item of returned) {
      if (declared) {
        this.expect(
          declared,
          item.type,
          declaration.span,
          'The returned value',
        );
        continue;
      }
      const merged = unify(type, item.type);
      if (!merged) {
        this.error(
          'S020',
          'A function must always return the same kind of value',
          declaration.span,
        );
        break;
      }
      type = merged;
    }
    symbol.returnType =
      type.kind === 'any' && returned.length === 0 ? VOID : type;
    symbol.resultQualifier = strongest(returned);
    symbol.resultParams = union(returned.map((item) => item.params)).filter(
      (param) => symbol.params.includes(param),
    );
  }

  private checkLocalStatement(statement: Statement): ExprInfo | undefined {
    switch (statement.kind) {
      case 'declaration':
        this.checkLocalDeclaration(statement);
        return undefined;
      case 'assignment':
        this.checkAssignment(statement);
        return undefined;
      case 'expressionStatement':
        return this.check(statement.expression);
      case 'for':
      case 'forIn':
      case 'while':
        this.checkLoop(statement);
        return undefined;
      case 'break':
      case 'continue':
        if (this.loops === 0) {
          this.error(
            'S032',
            `'${statement.kind}' is only valid inside a loop`,
            statement.span,
          );
        }
        return undefined;
      case 'return': {
        const frame = this.frames[this.frames.length - 1];
        if (!frame) {
          this.error(
            'S033',
            "'return' is only valid inside a function",
            statement.span,
          );
          return undefined;
        }
        frame.returns.push(
          statement.value ? this.check(statement.value) : info(VOID, 'const'),
        );
        return undefined;
      }
      default:
        this.error(
          'S011',
          'This statement is only allowed at the top level of a script',
          statement.span,
        );
        return undefined;
    }
  }

  private checkLoop(
    statement: Statement & { kind: 'for' | 'forIn' | 'while' },
  ): void {
    this.conditional += 1;
    this.loops += 1;
    this.pushScope();
    if (statement.kind === 'for') {
      this.checkForHead(statement);
    } else if (statement.kind === 'forIn') {
      this.checkForInHead(statement);
    } else {
      const condition = this.check(statement.condition);
      this.expect(
        BOOL,
        condition.type,
        statement.condition.span,
        'The condition',
      );
    }
    for (const inner of statement.body.statements)
      this.checkLocalStatement(inner);
    this.popScope();
    this.loops -= 1;
    this.conditional -= 1;
  }

  private checkForHead(statement: Statement & { kind: 'for' }): void {
    const from = this.check(statement.from);
    const to = this.check(statement.to);
    this.expect(NUMBER, from.type, statement.from.span, 'A loop bound');
    this.expect(NUMBER, to.type, statement.to.span, 'A loop bound');
    if (statement.step) {
      const step = this.check(statement.step);
      this.expect(NUMBER, step.type, statement.step.span, 'A loop step');
    }
    const integral =
      isPrimitive(from.type, 'int') && isPrimitive(to.type, 'int');
    const variable = this.declare(
      statement.variable.name,
      'loop',
      integral ? INT : NUMBER,
      'bar',
      statement.variable.span,
    );
    this.declarations.set(statement.id, [variable]);
  }

  private checkForInHead(statement: Statement & { kind: 'forIn' }): void {
    const iterable = this.check(statement.iterable);
    const element = iterable.type.kind === 'list' ? iterable.type.element : ANY;
    if (iterable.type.kind !== 'list' && iterable.type.kind !== 'any') {
      this.error(
        'S020',
        `Only lists can be looped over, this is ${typeToString(iterable.type)}`,
        statement.iterable.span,
      );
    }
    const symbols: VariableSymbol[] = [];
    if (statement.indexVariable) {
      symbols.push(
        this.declare(
          statement.indexVariable.name,
          'loop',
          INT,
          'bar',
          statement.indexVariable.span,
        ),
      );
    }
    symbols.push(
      this.declare(
        statement.variable.name,
        'loop',
        element,
        'bar',
        statement.variable.span,
      ),
    );
    this.declarations.set(statement.id, symbols);
  }

  private checkLocalDeclaration(statement: VariableDeclaration): void {
    if (statement.recurrence) {
      this.error(
        'S012',
        "'then' defines a series over time and is only allowed at the top level",
        statement.recurrence.span,
      );
    }
    this.bindDeclaration(statement, statement.mutable ? 'mut' : 'let');
  }

  private checkTopLevelDeclaration(statement: VariableDeclaration): void {
    if (statement.mutable) {
      this.error(
        'S013',
        'Mutable variables are only allowed inside functions. At the top level, use let ... then ...',
        statement.span,
      );
    }
    this.bindDeclaration(statement, 'let');
  }

  private bindDeclaration(
    statement: VariableDeclaration,
    origin: VariableOrigin,
  ): void {
    const initializer = this.check(statement.initializer);
    const annotated = statement.typeAnnotation
      ? resolveTypeNode(statement.typeAnnotation)
      : undefined;
    if (statement.typeAnnotation && !annotated) {
      this.error(
        'S004',
        `Unknown type '${statement.typeAnnotation.name}'`,
        statement.typeAnnotation.span,
      );
    }
    const type = annotated ?? initializer.type;
    if (annotated)
      this.expect(
        annotated,
        initializer.type,
        statement.initializer.span,
        'The initial value',
      );
    if (type.kind === 'none') {
      this.error(
        'S005',
        'A variable that starts as none needs a type, for example let x: number = none',
        statement.span,
      );
    }
    const qualifier: Qualifier = statement.recurrence
      ? 'bar'
      : initializer.qualifier;
    const symbols = this.declarePattern(statement, origin, type, qualifier);
    this.declarations.set(statement.id, symbols);
    if (!statement.recurrence) return;
    for (const symbol of symbols) symbol.defining = true;
    const recurrence = this.check(statement.recurrence);
    for (const symbol of symbols) symbol.defining = false;
    this.expect(
      type,
      recurrence.type,
      statement.recurrence.span,
      'The recurrence',
    );
  }

  private declarePattern(
    statement: VariableDeclaration,
    origin: VariableOrigin,
    type: Type,
    qualifier: Qualifier,
  ): VariableSymbol[] {
    const pattern = statement.pattern;
    if (pattern.kind === 'identifier') {
      return [
        this.declare(pattern.name, origin, type, qualifier, pattern.span),
      ];
    }
    if (type.kind !== 'tuple' && type.kind !== 'any') {
      this.error(
        'S020',
        `Cannot unpack ${typeToString(type)} into ${pattern.elements.length} names`,
        pattern.span,
      );
    } else if (
      type.kind === 'tuple' &&
      type.elements.length !== pattern.elements.length
    ) {
      this.error(
        'S020',
        `Expected ${type.elements.length} names but found ${pattern.elements.length}`,
        pattern.span,
      );
    }
    if (statement.recurrence) {
      this.error(
        'S014',
        'A recurrence defines a single series, not a tuple',
        pattern.span,
      );
    }
    return pattern.elements.map((element, index) =>
      this.declare(
        element.name,
        origin,
        type.kind === 'tuple' ? (type.elements[index] ?? ANY) : ANY,
        qualifier,
        element.span,
      ),
    );
  }

  private checkAssignment(statement: Assignment): void {
    const target = statement.target;
    const value = this.check(statement.value);
    if (target.kind === 'identifier') {
      const symbol = this.lookup(target.name);
      if (!symbol) {
        this.error('S001', `Unknown name '${target.name}'`, target.span);
        return;
      }
      this.resolutions.set(target.id, { kind: 'variable', symbol });
      this.infos.set(target.id, info(symbol.type, 'bar'));
      if (symbol.origin !== 'mut') {
        this.error(
          'S015',
          `'${target.name}' cannot be reassigned. Declare it with let mut inside a function`,
          target.span,
        );
        return;
      }
      this.expectAssignable(statement, symbol.type, value.type);
      return;
    }
    if (target.kind === 'index') {
      this.expectAssignable(statement, this.check(target).type, value.type);
      return;
    }
    this.error(
      'S015',
      'Only mutable variables and list elements can be assigned',
      target.span,
    );
  }

  private expectAssignable(
    statement: Assignment,
    target: Type,
    value: Type,
  ): void {
    if (statement.operator === '=') {
      this.expect(target, value, statement.value.span, 'The assigned value');
    } else if (!isNumeric(target) || !isNumeric(value)) {
      this.error(
        'S020',
        `'${statement.operator}' needs numbers`,
        statement.span,
      );
    }
  }

  private checkParam(statement: ParamDeclaration): void {
    const name = statement.name.name;
    const defaultInfo = this.check(statement.defaultValue);
    const constant = this.constant(statement.defaultValue);
    const kind = this.paramKind(statement, defaultInfo.type);
    if (constant === undefined && kind !== 'source') {
      this.error(
        'S041',
        'The default value of a param must be a constant',
        statement.defaultValue.span,
      );
    }
    const schema = PARAM_SCHEMAS[kind === 'choice' ? 'text' : kind] ?? {};
    const { props } = this.checkProperties(
      statement.properties,
      schema,
      'a param',
      true,
    );
    let defaultValue: Value = constant;
    if (kind === 'source') {
      const word =
        statement.defaultValue.kind === 'identifier'
          ? statement.defaultValue.name
          : '';
      if (!SOURCE_SET.has(word)) {
        this.error(
          'S042',
          `A source param defaults to one of: ${[...SOURCE_SET].join(', ')}`,
          statement.defaultValue.span,
        );
      }
      defaultValue = word;
    }
    const label = props['label'];
    const definition: ParamDefinition = {
      name,
      label: typeof label === 'string' && label !== '' ? label : name,
      kind,
      defaultValue,
    };
    this.applyParamProps(definition, props, statement);
    if (this.paramDefinitions.some((existing) => existing.name === name)) {
      this.error(
        'S003',
        `The param '${name}' is already defined`,
        statement.name.span,
      );
    }
    this.paramDefinitions.push(definition);
    const symbol = this.declare(
      name,
      'parameter',
      PARAM_TYPES[kind],
      kind === 'source' ? 'bar' : 'param',
      statement.name.span,
    );
    this.declarations.set(statement.id, [symbol]);
  }

  private paramKind(statement: ParamDeclaration, inferred: Type): ParamKind {
    const hasOptions = statement.properties.some(
      (property) => property.key === 'options',
    );
    const annotation = statement.typeAnnotation;
    if (annotation?.name === 'source') return 'source';
    if (annotation) {
      const resolved = resolveTypeNode(annotation);
      const kind = resolved ? kindOfType(resolved) : undefined;
      if (!resolved || !kind) {
        this.error(
          'S004',
          `A param cannot have the type '${annotation.name}'`,
          annotation.span,
        );
        return 'number';
      }
      this.expect(
        resolved,
        inferred,
        statement.defaultValue.span,
        'The default value',
      );
      return kind === 'text' && hasOptions ? 'choice' : kind;
    }
    if (
      statement.defaultValue.kind === 'identifier' &&
      SOURCE_SET.has(statement.defaultValue.name)
    ) {
      return 'source';
    }
    const kind = kindOfType(inferred);
    if (kind) return kind === 'text' && hasOptions ? 'choice' : kind;
    this.error(
      'S004',
      'Cannot infer the type of this param; add one, for example param x: number = 1',
      statement.span,
    );
    return 'number';
  }

  private applyParamProps(
    definition: ParamDefinition,
    props: Record<string, Value>,
    statement: ParamDeclaration,
  ): void {
    for (const key of ['min', 'max', 'step'] as const) {
      const value = props[key];
      if (typeof value === 'number') definition[key] = value;
    }
    for (const key of ['group', 'inline', 'tooltip'] as const) {
      const value = props[key];
      if (typeof value === 'string' && value !== '') definition[key] = value;
    }
    const options = props['options'];
    if (Array.isArray(options)) {
      definition.options = options.filter(
        (option): option is string => typeof option === 'string',
      );
      if (
        typeof definition.defaultValue === 'string' &&
        !definition.options.includes(definition.defaultValue)
      ) {
        this.error(
          'S043',
          `The default '${definition.defaultValue}' is not one of the options`,
          statement.defaultValue.span,
        );
      }
    }
    if (
      definition.min !== undefined &&
      definition.max !== undefined &&
      definition.min > definition.max
    ) {
      this.error('S044', 'min cannot be greater than max', statement.span);
    }
    const value = definition.defaultValue;
    if (
      typeof value === 'number' &&
      ((definition.min !== undefined && value < definition.min) ||
        (definition.max !== undefined && value > definition.max))
    ) {
      this.error(
        'S045',
        'The default value is outside of min and max',
        statement.defaultValue.span,
      );
    }
  }

  private checkProperties(
    properties: readonly Property[],
    schema: Schema,
    owner: string,
    constantOnly: boolean,
    dynamicChoices = false,
  ): { props: Record<string, Value>; dynamic: Record<string, Expression> } {
    const props: Record<string, Value> = {};
    const dynamic: Record<string, Expression> = {};
    const seen = new Set<string>();
    for (const property of properties) {
      const definition = schema[property.key];
      if (!definition) {
        const valid = Object.keys(schema).join(', ');
        this.error(
          'S046',
          `Unknown property '${property.key}' for ${owner}${valid ? `. Available: ${valid}` : ''}`,
          property.keySpan,
        );
        continue;
      }
      if (seen.has(property.key)) {
        this.error(
          'S003',
          `Property '${property.key}' is given twice`,
          property.keySpan,
        );
      }
      seen.add(property.key);
      if (definition.type === 'enum') {
        this.checkEnumProperty(
          property,
          definition.values ?? [],
          props,
          dynamicChoices && !constantOnly ? dynamic : undefined,
        );
        continue;
      }
      const expected = PROPERTY_TYPES[definition.type];
      const value = this.check(property.value);
      if (expected)
        this.expect(
          expected,
          value.type,
          property.value.span,
          `The property '${property.key}'`,
        );
      const needs = constantOnly ? 'const' : definition.needs;
      this.requireQualifier(
        value,
        needs,
        property.value.span,
        `The property '${property.key}'`,
      );
      const evaluated = this.constant(property.value);
      if (evaluated !== undefined) props[property.key] = evaluated;
      else dynamic[property.key] = property.value;
    }
    return { props, dynamic };
  }

  private checkEnumProperty(
    property: Property,
    values: readonly string[],
    props: Record<string, Value>,
    dynamic: Record<string, Expression> | undefined,
  ): void {
    const node = property.value;
    const variable =
      node.kind === 'identifier' ? this.lookup(node.name) : undefined;
    const word =
      node.kind === 'identifier'
        ? node.name
        : node.kind === 'string'
          ? node.value
          : undefined;
    if (
      dynamic &&
      (variable || (node.kind !== 'identifier' && node.kind !== 'string'))
    ) {
      const found = this.check(node);
      this.expect(
        TEXT,
        found.type,
        node.span,
        `The property '${property.key}'`,
      );
      this.requireQualifier(
        found,
        'param',
        node.span,
        `The property '${property.key}'`,
      );
      dynamic[property.key] = node;
      return;
    }
    if (word === undefined || !values.includes(word)) {
      this.error(
        'S047',
        `'${property.key}' must be one of: ${values.join(', ')}`,
        node.span,
      );
      return;
    }
    props[property.key] = word;
  }

  private checkAnchor(statement: AnchorDeclaration): void {
    const name = statement.name.name;
    if (this.script.kind !== 'tool') {
      this.error(
        'S051',
        "An anchor is a point placed by the user; only 'tool' scripts have anchors",
        statement.span,
      );
    }
    if (this.anchorNames.includes(name)) {
      this.error(
        'S003',
        `The anchor '${name}' is already defined`,
        statement.name.span,
      );
    }
    this.anchorNames.push(name);
    const symbol = this.declare(
      name,
      'parameter',
      tupleOf([NUMBER, NUMBER]),
      'param',
      statement.name.span,
    );
    this.declarations.set(statement.id, [symbol]);
  }

  private expectPoint(node: Expression, found: ExprInfo, what: string): void {
    const type = found.type;
    const valid =
      type.kind === 'any' ||
      (type.kind === 'tuple' &&
        type.elements.length === 2 &&
        type.elements.every((item) => item.kind === 'any' || isNumeric(item)));
    if (!valid) {
      this.error(
        'S052',
        `${what} must be a point (time, price), found ${typeToString(type)}`,
        node.span,
      );
    }
  }

  private checkDraw(statement: OutputStatement): void {
    const shape = statement.shape ?? 'line';
    if (statement.subject) {
      this.expectPoint(
        statement.subject,
        this.check(statement.subject),
        'The first point',
      );
    }
    if (statement.target) {
      this.expectPoint(
        statement.target,
        this.check(statement.target),
        'The second point',
      );
    }
    if (statement.condition) {
      this.expect(
        BOOL,
        this.check(statement.condition).type,
        statement.condition.span,
        'The condition',
      );
    }
    const title = this.outputTitle(statement);
    const { props, dynamic } = this.checkProperties(
      statement.properties,
      DRAW_SCHEMAS[shape],
      `'draw ${shape}'`,
      false,
      true,
    );
    this.outputPlans.push({
      id: this.outputPlans.length,
      kind: 'draw',
      statement,
      title,
      props,
      dynamic,
    });
  }

  private checkOutput(statement: OutputStatement): void {
    if (statement.output === 'draw') {
      this.checkDraw(statement);
      return;
    }
    if (
      (statement.output === 'enter' ||
        statement.output === 'exit' ||
        statement.output === 'cancel') &&
      this.script.kind !== 'strategy'
    ) {
      this.error(
        'S070',
        `'${statement.output}' places an order and is only valid in a strategy`,
        statement.span,
      );
    }
    const subject = statement.subject
      ? this.check(statement.subject)
      : undefined;
    const target = statement.target ? this.check(statement.target) : undefined;
    const condition = statement.condition
      ? this.check(statement.condition)
      : undefined;
    if (statement.subject && subject) {
      this.expect(
        NUMBER,
        subject.type,
        statement.subject.span,
        `The value of '${statement.output}'`,
      );
    }
    if (statement.target && target) {
      this.expect(
        NUMBER,
        target.type,
        statement.target.span,
        "The second series of 'fill'",
      );
    }
    if (statement.condition && condition) {
      this.expect(
        BOOL,
        condition.type,
        statement.condition.span,
        'The condition',
      );
    }
    if (statement.output === 'level' && statement.subject && subject) {
      this.requireQualifier(subject, 'run', statement.subject.span, 'A level');
    }
    const title = this.outputTitle(statement);
    const { props, dynamic } = this.checkProperties(
      statement.properties,
      OUTPUT_SCHEMAS[statement.output],
      `'${statement.output}'`,
      false,
    );
    this.outputPlans.push({
      id: this.outputPlans.length,
      kind: statement.output,
      statement,
      title,
      props,
      dynamic,
    });
  }

  private outputTitle(statement: OutputStatement): string {
    if (statement.title) {
      const titleInfo = this.check(statement.title);
      const text = this.constant(statement.title);
      if (isPrimitive(titleInfo.type, 'text') && typeof text === 'string')
        return text;
      this.error(
        'S002',
        'A title must be a text literal',
        statement.title.span,
      );
    } else if (statement.output === 'alert') {
      this.error(
        'S048',
        '\'alert\' needs a message: alert when condition as "message"',
        statement.span,
      );
    }
    return this.defaultTitle(statement);
  }

  private defaultTitle(statement: OutputStatement): string {
    const subject = statement.subject
      ? dottedName(statement.subject)
      : undefined;
    switch (statement.output) {
      case 'show':
        return subject ?? `Series ${this.outputPlans.length + 1}`;
      case 'level':
        return subject ?? 'Level';
      case 'fill':
        return subject ?? 'Band';
      case 'shade':
        return 'Shade';
      case 'mark':
        return 'Mark';
      case 'enter':
        return statement.side === 'short' ? 'Short' : 'Long';
      case 'exit':
        return statement.side ? `Exit ${statement.side}` : 'Exit';
      case 'cancel':
        return statement.side ? `Cancel ${statement.side}` : 'Cancel';
      case 'draw':
        return statement.shape === 'box'
          ? 'Box'
          : statement.shape === 'ellipse'
            ? 'Ellipse'
            : statement.shape === 'note'
              ? 'Note'
              : 'Line';
      default:
        return 'Alert';
    }
  }
}

export const checkProgram = (
  source: SourceFile,
  program: Program,
  diagnostics: DiagnosticBag,
): Analysis => new Checker(source, program, diagnostics).run();
