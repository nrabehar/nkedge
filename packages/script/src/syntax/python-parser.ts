import type {
  Argument,
  BinaryOperator,
  Block,
  Expression,
  FunctionDeclaration,
  IfExpression,
  Identifier,
  Parameter,
  Pattern,
  Property,
  ScriptHeader,
  Statement,
  TypeDeclaration,
  TypeNode,
  VariableDeclaration,
} from './ast';
import { findIn, joinSpans, ParseAbort, SCRIPT_KINDS } from './parser-support';
import { Parser } from './parser';
import type { Span } from './source';
import type { Token } from './tokens';

interface Scope {
  barrier: boolean;
  names: Map<string, VariableDeclaration | undefined>;
}

const CLASSIC_WORDS: Readonly<Record<string, string>> = {
  let: 'write name = value',
  fn: 'write def name(...):',
  type: 'write class Name:',
  param: 'write name = input(default, ...)',
  input: 'write name = input(default, ...)',
};

const NOT_PRECEDENCE = 5;

export class PythonParser extends Parser {
  private scopes: Scope[] = [{ barrier: true, names: new Map() }];

  protected override binaryOperator(token: Token): BinaryOperator | undefined {
    if (token.kind === 'keyword') {
      if (token.text === 'and') return '&&';
      if (token.text === 'or') return '||';
    }
    return super.binaryOperator(token);
  }

  protected override parseHeader(): ScriptHeader | undefined {
    const token = this.current;
    const scriptKind =
      token.kind === 'identifier'
        ? findIn(SCRIPT_KINDS, token.text)
        : undefined;
    if (!scriptKind || !this.isOperator('(', this.peekToken(1))) {
      this.diagnostics.error(
        'P010',
        'A script must start with indicator("Name"), strategy("Name"), library("Name") or tool("Name")',
        token.span,
      );
      return undefined;
    }
    try {
      this.advance();
      this.expectOperator('(');
      const title = this.parseExpression();
      const properties = this.parseKeywordProperties(true);
      const close = this.expectOperator(')');
      this.expectStatementEnd();
      return {
        id: this.id(),
        span: joinSpans(token.span, close.span),
        scriptKind,
        title,
        properties,
      };
    } catch (error) {
      if (!(error instanceof ParseAbort)) throw error;
      this.recover();
      return undefined;
    }
  }

  private parseKeywordProperties(inParentheses: boolean): Property[] {
    const properties: Property[] = [];
    while (this.matchOperator(',')) {
      if (inParentheses && this.isOperator(')')) break;
      properties.push(this.parseKeywordProperty());
    }
    return properties;
  }

  private parseKeywordProperty(): Property {
    const key = this.current;
    if (key.kind !== 'identifier' && key.kind !== 'keyword') {
      this.fail('P002', 'Expected property name');
    }
    this.advance();
    this.expectOperator('=');
    const value = this.parseExpression();
    return {
      id: this.id(),
      span: joinSpans(key.span, value.span),
      key: key.text,
      keySpan: key.span,
      value,
    };
  }

  protected override parseOutputProperties(): Property[] {
    return this.parseKeywordProperties(false);
  }

  private lookup(name: string): Scope | undefined {
    for (let index = this.scopes.length - 1; index >= 0; index--) {
      const scope = this.scopes[index];
      if (scope?.names.has(name)) return scope;
      if (scope?.barrier) return undefined;
    }
    return undefined;
  }

  private declare(name: string, declaration?: VariableDeclaration): void {
    this.scopes[this.scopes.length - 1]?.names.set(name, declaration);
  }

  private within<T>(barrier: boolean, names: string[], run: () => T): T {
    const scope: Scope = { barrier, names: new Map() };
    for (const name of names) scope.names.set(name, undefined);
    this.scopes.push(scope);
    try {
      return run();
    } finally {
      this.scopes.pop();
    }
  }

  protected override parseBlock(): Block {
    const colon = this.expectOperator(':');
    return this.within(false, [], () => {
      if (this.isOperator('{')) return super.parseBlock();
      if (this.current.kind === 'newline' || this.atEnd()) {
        return this.fail('P005', 'Expected an indented block', colon.span);
      }
      const statement = this.parseStatement();
      return {
        id: this.id(),
        span: statement.span,
        kind: 'block',
        statements: [statement],
      };
    });
  }

  protected override parseStatement(): Statement {
    const token = this.current;
    if (token.kind === 'keyword') {
      const hint = CLASSIC_WORDS[token.text];
      if (hint) {
        return this.fail(
          'P020',
          `'${token.text}' is not used in Python style: ${hint}`,
        );
      }
      switch (token.text) {
        case 'def':
          return this.parseDef(false);
        case 'class':
          return this.parseClass(false);
        case 'export':
          return this.parseExport();
        default:
          break;
      }
    }
    if (token.kind === 'identifier') {
      const declaration = this.tryParseBinding();
      if (declaration) return declaration;
    }
    return super.parseStatement();
  }

  private parseExport(): Statement {
    this.expectKeyword('export');
    if (this.isKeyword('def')) return this.parseDef(true);
    if (this.isKeyword('class')) return this.parseClass(true);
    return this.fail('P004', "Expected 'def' or 'class' after 'export'");
  }

  private tupleTargetAhead(): boolean {
    let offset = 0;
    for (;;) {
      if (this.peekToken(offset).kind !== 'identifier') return false;
      const next = this.peekToken(offset + 1);
      if (this.isOperator('=', next)) return offset > 0;
      if (!this.isOperator(',', next)) return false;
      offset += 2;
    }
  }

  private tryParseBinding(): Statement | undefined {
    const next = this.peekToken(1);
    if (this.isOperator(':', next)) return this.parseBinding();
    if (this.isOperator('=', next)) return this.parseBinding();
    if (this.isOperator(',', next) && this.tupleTargetAhead()) {
      return this.parseBinding();
    }
    return undefined;
  }

  private parsePythonPattern(): Pattern {
    const first = this.expectIdentifier('variable name');
    if (!this.isOperator(',')) return first;
    const elements = [first];
    while (this.matchOperator(',')) {
      elements.push(this.expectIdentifier('variable name'));
    }
    return {
      id: this.id(),
      span: joinSpans(first.span, this.previousSpan(first.span)),
      kind: 'tuplePattern',
      elements,
    };
  }

  private parseBinding(): Statement {
    const start = this.current;
    const pattern = this.parsePythonPattern();
    const typeAnnotation = this.matchOperator(':')
      ? this.parseType()
      : undefined;
    this.expectOperator('=');
    const initializer = this.parseExpression();
    const recurrence = this.matchKeyword('then')
      ? this.parseExpression()
      : undefined;
    const end = recurrence ?? initializer;
    const span = joinSpans(start.span, end.span);
    if (pattern.kind === 'identifier') {
      if (!typeAnnotation && !recurrence) {
        const scope = this.lookup(pattern.name);
        if (scope) return this.reassign(scope, pattern, initializer, span);
      }
      const input = this.inputCall(initializer);
      if (input) {
        this.declare(pattern.name);
        return this.parseInput(pattern, typeAnnotation, input, span);
      }
    }
    const declaration: VariableDeclaration = {
      id: this.id(),
      span,
      kind: 'declaration',
      mutable: false,
      pattern,
      initializer,
    };
    if (typeAnnotation) declaration.typeAnnotation = typeAnnotation;
    if (recurrence) declaration.recurrence = recurrence;
    if (pattern.kind === 'identifier') this.declare(pattern.name, declaration);
    else for (const item of pattern.elements) this.declare(item.name);
    return declaration;
  }

  private reassign(
    scope: Scope,
    target: Identifier,
    value: Expression,
    span: Span,
  ): Statement {
    const declaration = scope.names.get(target.name);
    if (declaration) declaration.mutable = true;
    return {
      id: this.id(),
      span,
      kind: 'assignment',
      operator: '=',
      target,
      value,
    };
  }

  private inputCall(
    expression: Expression,
  ): Extract<Expression, { kind: 'call' }> | undefined {
    return expression.kind === 'call' &&
      expression.callee.kind === 'identifier' &&
      expression.callee.name === 'input'
      ? expression
      : undefined;
  }

  private parseInput(
    name: Identifier,
    typeAnnotation: TypeNode | undefined,
    call: Extract<Expression, { kind: 'call' }>,
    span: Span,
  ): Statement {
    const [first, ...rest] = call.args;
    if (!first || first.name !== undefined) {
      return this.fail(
        'P021',
        'input needs a default value first: input(14, min=1)',
        call.span,
      );
    }
    const properties: Property[] = [];
    for (const argument of rest) {
      if (argument.name === undefined) {
        return this.fail(
          'P021',
          'Options of input are written name=value',
          argument.span,
        );
      }
      properties.push({
        id: this.id(),
        span: argument.span,
        key: argument.name,
        keySpan: argument.span,
        value: argument.value,
      });
    }
    const declaration: Statement = {
      id: this.id(),
      span,
      kind: 'param',
      name,
      defaultValue: first.value,
      properties,
    };
    if (typeAnnotation) declaration.typeAnnotation = typeAnnotation;
    return declaration;
  }

  protected override parseExpressionOrAssignment(): Statement {
    const statement = super.parseExpressionOrAssignment();
    if (
      statement.kind === 'assignment' &&
      statement.target.kind === 'identifier'
    ) {
      const scope = this.lookup(statement.target.name);
      const declaration = scope?.names.get(statement.target.name);
      if (declaration) declaration.mutable = true;
    }
    return statement;
  }

  override parseExpression(minPrecedence = 0): Expression {
    const value = super.parseExpression(minPrecedence);
    if (minPrecedence !== 0 || !this.isKeyword('if')) return value;
    this.advance();
    const condition = super.parseExpression(1);
    this.expectKeyword('else');
    const otherwise = this.parseExpression();
    return this.ternary(value, condition, otherwise);
  }

  private single(expression: Expression): Block {
    return {
      id: this.id(),
      span: expression.span,
      kind: 'block',
      statements: [
        {
          id: this.id(),
          span: expression.span,
          kind: 'expressionStatement',
          expression,
        },
      ],
    };
  }

  private ternary(
    value: Expression,
    condition: Expression,
    otherwise: Expression,
  ): IfExpression {
    return {
      id: this.id(),
      span: joinSpans(value.span, otherwise.span),
      kind: 'if',
      condition,
      consequent: this.single(value),
      otherwise:
        otherwise.kind === 'if' && otherwise.otherwise
          ? otherwise
          : this.single(otherwise),
    };
  }

  protected override parseUnary(): Expression {
    const token = this.current;
    if (this.isKeyword('not')) {
      this.advance();
      const operand = this.parseExpression(NOT_PRECEDENCE);
      return {
        id: this.id(),
        span: joinSpans(token.span, operand.span),
        kind: 'unary',
        operator: '!',
        operand,
      };
    }
    return super.parseUnary();
  }

  protected override parseKeywordPrimary(token: Token): Expression {
    switch (token.text) {
      case 'True':
      case 'False':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'bool',
          value: token.text === 'True',
        };
      case 'None':
        this.advance();
        return { id: this.id(), span: token.span, kind: 'none' };
      case 'input':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'identifier',
          name: 'input',
        };
      default:
        return super.parseKeywordPrimary(token);
    }
  }

  protected override parseArgument(): Argument {
    const token = this.current;
    const isNamed =
      (token.kind === 'identifier' || token.kind === 'keyword') &&
      this.isOperator('=', this.peekToken(1));
    if (!isNamed) return super.parseArgument();
    this.advance();
    this.advance();
    const value = this.parseExpression();
    return {
      id: this.id(),
      span: joinSpans(token.span, value.span),
      name: token.text,
      value,
    };
  }

  protected override parseIf(): IfExpression {
    const keyword = this.advance();
    const condition = this.parseExpression();
    const consequent = this.parseBlock();
    let otherwise: Block | IfExpression | undefined;
    if (this.isKeyword('elif')) {
      otherwise = this.parseIf();
    } else if (this.matchKeyword('else')) {
      otherwise = this.parseBlock();
    }
    const expression: IfExpression = {
      id: this.id(),
      span: joinSpans(keyword.span, otherwise?.span ?? consequent.span),
      kind: 'if',
      condition,
      consequent,
    };
    if (otherwise) expression.otherwise = otherwise;
    return expression;
  }

  protected override parseType(): TypeNode {
    const start = this.current;
    const name = this.expectIdentifier('type name');
    const typeArgs: TypeNode[] = [];
    if (this.isOperator('[') && !this.isOperator(']', this.peekToken(1))) {
      this.advance();
      do {
        typeArgs.push(this.parseType());
      } while (this.matchOperator(','));
      this.expectOperator(']');
    }
    let arrayDepth = 0;
    while (this.isOperator('[') && this.isOperator(']', this.peekToken(1))) {
      this.advance();
      this.advance();
      arrayDepth++;
    }
    return {
      id: this.id(),
      span: joinSpans(start.span, this.previousSpan(start.span)),
      name: name.name,
      typeArgs,
      arrayDepth,
    };
  }

  protected override parseFor(): Statement {
    const keyword = this.expectKeyword('for');
    const first = this.expectIdentifier('loop variable');
    const second = this.matchOperator(',')
      ? this.expectIdentifier('loop variable')
      : undefined;
    this.expectKeyword('in');
    const iterable = this.parseExpression();
    const names = second ? [first.name, second.name] : [first.name];
    const body = this.within(false, names, () => this.parseBlock());
    const span = joinSpans(keyword.span, body.span);
    const call = iterable.kind === 'call' ? iterable : undefined;
    const callee = call?.callee.kind === 'identifier' ? call.callee.name : '';
    if (call && callee === 'range' && !second) {
      return this.rangeLoop(span, first, call.args, body);
    }
    if (call && callee === 'enumerate' && second) {
      const [subject] = call.args;
      if (call.args.length !== 1 || !subject || subject.name !== undefined) {
        return this.fail(
          'P022',
          'enumerate takes one list: for i, x in enumerate(values)',
          call.span,
        );
      }
      return {
        id: this.id(),
        span,
        kind: 'forIn',
        variable: second,
        indexVariable: first,
        iterable: subject.value,
        body,
      };
    }
    if (second) {
      return this.fail(
        'P022',
        'Two loop variables need enumerate(values)',
        second.span,
      );
    }
    return {
      id: this.id(),
      span,
      kind: 'forIn',
      variable: first,
      iterable,
      body,
    };
  }

  private rangeLoop(
    span: Span,
    variable: Identifier,
    args: Argument[],
    body: Block,
  ): Statement {
    if (
      args.length < 2 ||
      args.length > 3 ||
      args.some((argument) => argument.name !== undefined)
    ) {
      return this.fail(
        'P022',
        'range takes a start, an end and an optional step: range(1, n + 1)',
        span,
      );
    }
    const [first, second, third] = args;
    if (!first || !second) return this.fail('P022', 'range needs bounds', span);
    const from = first.value;
    const end = second.value;
    const step = third?.value;
    const statement: Statement = {
      id: this.id(),
      span,
      kind: 'for',
      variable,
      from,
      to: this.inclusive(end, step),
      body,
    };
    if (step) statement.step = step;
    return statement;
  }

  private inclusive(end: Expression, step: Expression | undefined): Expression {
    const descending =
      step?.kind === 'unary' &&
      step.operator === '-' &&
      step.operand.kind === 'number';
    const delta = descending ? 1 : -1;
    if (end.kind === 'number') {
      return { ...end, id: this.id(), value: end.value + delta };
    }
    if (
      end.kind === 'unary' &&
      end.operator === '-' &&
      end.operand.kind === 'number' &&
      descending
    ) {
      return {
        ...end.operand,
        id: this.id(),
        value: delta - end.operand.value,
      };
    }
    if (
      end.kind === 'binary' &&
      end.operator === (descending ? '-' : '+') &&
      end.right.kind === 'number' &&
      end.right.value === 1
    ) {
      return end.left;
    }
    return {
      id: this.id(),
      span: end.span,
      kind: 'binary',
      operator: descending ? '+' : '-',
      left: end,
      right: {
        id: this.id(),
        span: end.span,
        kind: 'number',
        value: 1,
        isInt: true,
      },
    };
  }

  protected override parseWhile(): Statement {
    const keyword = this.expectKeyword('while');
    const condition = this.parseExpression();
    const body = this.parseBlock();
    return {
      id: this.id(),
      span: joinSpans(keyword.span, body.span),
      kind: 'while',
      condition,
      body,
    };
  }

  private parseDef(exported: boolean): FunctionDeclaration {
    const keyword = this.expectKeyword('def');
    let name = this.expectIdentifier('function name').name;
    let receiver: string | undefined;
    if (this.matchOperator('.')) {
      receiver = name;
      name = this.expectIdentifier('method name').name;
    }
    this.expectOperator('(');
    const params: Parameter[] = [];
    if (!this.isOperator(')')) {
      do {
        if (this.isOperator(')')) break;
        params.push(this.parseParameter());
      } while (this.matchOperator(','));
    }
    this.expectOperator(')');
    const returnType = this.matchOperator('->') ? this.parseType() : undefined;
    const body = this.within(
      true,
      params.map((item) => item.name),
      () => this.parseBlock(),
    );
    const declaration: FunctionDeclaration = {
      id: this.id(),
      span: joinSpans(keyword.span, body.span),
      kind: 'function',
      name,
      params,
      body,
      exported,
    };
    if (receiver) declaration.receiver = receiver;
    if (returnType) declaration.returnType = returnType;
    return declaration;
  }

  private parseClass(exported: boolean): TypeDeclaration {
    const keyword = this.expectKeyword('class');
    const name = this.expectIdentifier('type name');
    this.expectOperator(':');
    this.expectOperator('{');
    const fields = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      fields.push(this.parseField());
      this.skipNewlines();
    }
    const close = this.expectOperator('}');
    return {
      id: this.id(),
      span: joinSpans(keyword.span, close.span),
      kind: 'typeDeclaration',
      name: name.name,
      fields,
      exported,
    };
  }
}
