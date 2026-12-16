import type {
  Argument,
  AssignmentOperator,
  BinaryOperator,
  Block,
  DrawShape,
  Expression,
  FieldDeclaration,
  FunctionDeclaration,
  Identifier,
  IfExpression,
  OnExpression,
  Parameter,
  Pattern,
  Program,
  OutputKind,
  Property,
  ScriptHeader,
  ScriptKind,
  Statement,
  TypeDeclaration,
  TypeNode,
} from './ast';
import { DiagnosticBag } from './diagnostics';
import type { Span } from './source';
import type { Token } from './tokens';

export const SCRIPT_KINDS: readonly ScriptKind[] = [
  'indicator',
  'strategy',
  'library',
  'tool',
];
const OUTPUT_KINDS: readonly OutputKind[] = [
  'show',
  'level',
  'fill',
  'shade',
  'mark',
  'alert',
  'draw',
  'enter',
  'exit',
  'cancel',
];
const DRAW_SHAPES: readonly DrawShape[] = ['line', 'box', 'ellipse', 'note'];
const ASSIGNMENT_OPERATORS: readonly AssignmentOperator[] = [
  '=',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
];

const PIPE_PRECEDENCE = 1;
const BINARY_PRECEDENCE: Readonly<Record<BinaryOperator, number>> = {
  '??': 2,
  '||': 3,
  '&&': 4,
  '==': 5,
  '!=': 5,
  '<': 6,
  '<=': 6,
  '>': 6,
  '>=': 6,
  '+': 7,
  '-': 7,
  '*': 8,
  '/': 8,
  '%': 8,
};

export const findIn = <T extends string>(
  values: readonly T[],
  text: string,
): T | undefined => values.find((value) => value === text);

const isBinaryOperator = (text: string): text is BinaryOperator =>
  text in BINARY_PRECEDENCE;
const UNARY_PRECEDENCE = 9;

export class ParseAbort extends Error {}

export const joinSpans = (first: Span, last: Span): Span => ({
  start: first.start,
  end: last.end,
});

const parseColor = (digits: string): number => {
  const expanded =
    digits.length === 3
      ? digits
          .split('')
          .map((digit) => digit + digit)
          .join('')
      : digits;
  const withAlpha = expanded.length === 6 ? `${expanded}ff` : expanded;
  return Number.parseInt(withAlpha, 16) >>> 0;
};

export class Parser {
  protected index = 0;
  protected nextId = 1;

  protected readonly tokens: Token[];
  protected readonly diagnostics: DiagnosticBag;
  constructor(tokens: Token[], diagnostics: DiagnosticBag) {
    this.tokens = tokens;
    this.diagnostics = diagnostics;
  }

  parseProgram(): Program {
    this.skipNewlines();
    const start = this.current.span;
    const header = this.parseHeader();
    const body = this.parseStatementList(() => this.atEnd());
    const end = this.previousSpan(start);
    return { id: this.id(), span: joinSpans(start, end), header, body };
  }

  protected id(): number {
    return this.nextId++;
  }

  protected get current(): Token {
    return this.tokens[this.index] ?? this.tokens[this.tokens.length - 1]!;
  }

  protected peekToken(offset: number): Token {
    return (
      this.tokens[this.index + offset] ?? this.tokens[this.tokens.length - 1]!
    );
  }

  protected previousSpan(fallback: Span): Span {
    return this.tokens[this.index - 1]?.span ?? fallback;
  }

  protected atEnd(): boolean {
    return this.current.kind === 'eof';
  }

  protected isOperator(text: string, token: Token = this.current): boolean {
    return token.kind === 'operator' && token.text === text;
  }

  protected isKeyword(text: string, token: Token = this.current): boolean {
    return token.kind === 'keyword' && token.text === text;
  }

  protected advance(): Token {
    const token = this.current;
    if (token.kind !== 'eof') this.index++;
    return token;
  }

  protected matchOperator(text: string): Token | undefined {
    return this.isOperator(text) ? this.advance() : undefined;
  }

  protected matchKeyword(text: string): Token | undefined {
    return this.isKeyword(text) ? this.advance() : undefined;
  }

  protected fail(
    code: string,
    message: string,
    span: Span = this.current.span,
  ): never {
    this.diagnostics.error(code, message, span);
    throw new ParseAbort();
  }

  protected expectOperator(text: string): Token {
    const token = this.matchOperator(text);
    if (!token) this.fail('P001', `Expected '${text}'`);
    return token;
  }

  protected expectKeyword(text: string): Token {
    const token = this.matchKeyword(text);
    if (!token) this.fail('P001', `Expected '${text}'`);
    return token;
  }

  protected expectIdentifier(what = 'identifier'): Identifier {
    const token = this.current;
    if (token.kind !== 'identifier') this.fail('P002', `Expected ${what}`);
    this.advance();
    return {
      id: this.id(),
      span: token.span,
      kind: 'identifier',
      name: token.text,
    };
  }

  protected skipNewlines(): void {
    while (this.current.kind === 'newline') this.advance();
  }

  protected parseHeader(): ScriptHeader | undefined {
    const token = this.current;
    const scriptKind =
      token.kind === 'identifier'
        ? findIn(SCRIPT_KINDS, token.text)
        : undefined;
    if (!scriptKind) {
      this.diagnostics.error(
        'P010',
        'A script must start with indicator "Name", strategy "Name", library "Name" or tool "Name"',
        token.span,
      );
      return undefined;
    }
    try {
      this.advance();
      const title = this.parseExpression();
      const properties = this.isOperator('{') ? this.parseProperties() : [];
      this.expectStatementEnd();
      return {
        id: this.id(),
        span: joinSpans(token.span, this.previousSpan(token.span)),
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

  protected parseProperties(): Property[] {
    this.expectOperator('{');
    const properties: Property[] = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      const key = this.current;
      if (key.kind !== 'identifier' && key.kind !== 'keyword') {
        this.fail('P002', 'Expected property name');
      }
      this.advance();
      this.expectOperator(':');
      const value = this.parseExpression();
      properties.push({
        id: this.id(),
        span: joinSpans(key.span, value.span),
        key: key.text,
        keySpan: key.span,
        value,
      });
      if (this.current.kind === 'newline') this.skipNewlines();
      else if (!this.isOperator('}')) this.expectOperator(',');
      this.skipNewlines();
    }
    this.expectOperator('}');
    return properties;
  }

  protected parseStatementList(isDone: () => boolean): Statement[] {
    const statements: Statement[] = [];
    this.skipNewlines();
    while (!isDone() && !this.atEnd()) {
      const before = this.index;
      try {
        statements.push(this.parseStatement());
        if (!isDone()) this.expectStatementEnd();
      } catch (error) {
        if (!(error instanceof ParseAbort)) throw error;
        this.recover();
        if (this.index === before && !isDone() && !this.atEnd()) this.advance();
      }
      this.skipNewlines();
    }
    return statements;
  }

  protected expectStatementEnd(): void {
    if (this.current.kind === 'newline') {
      this.skipNewlines();
      return;
    }
    if (this.atEnd() || this.isOperator('}')) return;
    this.fail('P003', 'Expected end of statement');
  }

  protected recover(): void {
    let depth = 0;
    while (!this.atEnd()) {
      if (this.isOperator('{')) depth++;
      if (this.isOperator('}')) {
        if (depth === 0) return;
        depth--;
      }
      if (this.current.kind === 'newline' && depth === 0) return;
      this.advance();
    }
  }

  protected parseBlock(): Block {
    const open = this.expectOperator('{');
    const statements = this.parseStatementList(() => this.isOperator('}'));
    const close = this.expectOperator('}');
    return {
      id: this.id(),
      span: joinSpans(open.span, close.span),
      kind: 'block',
      statements,
    };
  }

  protected parseStatement(): Statement {
    const token = this.current;
    if (token.kind === 'keyword') {
      switch (token.text) {
        case 'let':
          return this.parseDeclaration();
        case 'param':
        case 'input':
          return this.parseParam();
        case 'show':
        case 'level':
        case 'fill':
        case 'shade':
        case 'mark':
        case 'alert':
        case 'draw':
        case 'enter':
        case 'exit':
        case 'cancel':
          return this.parseOutput();
        case 'anchor':
          return this.parseAnchor();
        case 'fn':
          return this.parseFunction(false);
        case 'type':
          return this.parseTypeDeclaration(false);
        case 'export':
          return this.parseExported();
        case 'for':
          return this.parseFor();
        case 'while':
          return this.parseWhile();
        case 'break':
          this.advance();
          return { id: this.id(), span: token.span, kind: 'break' };
        case 'continue':
          this.advance();
          return { id: this.id(), span: token.span, kind: 'continue' };
        case 'return':
          return this.parseReturn();
        default:
          break;
      }
    }
    return this.parseExpressionOrAssignment();
  }

  protected parseExported(): Statement {
    this.expectKeyword('export');
    if (this.isKeyword('fn')) return this.parseFunction(true);
    if (this.isKeyword('type')) return this.parseTypeDeclaration(true);
    return this.fail('P004', "Expected 'fn' or 'type' after 'export'");
  }

  protected parseDeclaration(): Statement {
    const keyword = this.expectKeyword('let');
    const mutable = this.matchKeyword('mut') !== undefined;
    const pattern = this.parsePattern();
    const typeAnnotation = this.matchOperator(':')
      ? this.parseType()
      : undefined;
    this.expectOperator('=');
    const initializer = this.parseExpression();
    const recurrence = this.matchKeyword('then')
      ? this.parseExpression()
      : undefined;
    const declaration: Statement = {
      id: this.id(),
      span: joinSpans(keyword.span, recurrence?.span ?? initializer.span),
      kind: 'declaration',
      mutable,
      pattern,
      initializer,
    };
    if (typeAnnotation) declaration.typeAnnotation = typeAnnotation;
    if (recurrence) declaration.recurrence = recurrence;
    return declaration;
  }

  protected parseParam(): Statement {
    const keyword = this.advance();
    const name = this.expectIdentifier('parameter name');
    const typeAnnotation = this.matchOperator(':')
      ? this.parseType()
      : undefined;
    this.expectOperator('=');
    const defaultValue = this.parseExpression();
    const properties = this.isOperator('{') ? this.parseProperties() : [];
    const declaration: Statement = {
      id: this.id(),
      span: joinSpans(keyword.span, this.previousSpan(keyword.span)),
      kind: 'param',
      name,
      defaultValue,
      properties,
    };
    if (typeAnnotation) declaration.typeAnnotation = typeAnnotation;
    return declaration;
  }

  protected parseOutput(): Statement {
    const keyword = this.advance();
    const output = findIn(OUTPUT_KINDS, keyword.text);
    if (!output)
      return this.fail(
        'P004',
        `Unknown statement '${keyword.text}'`,
        keyword.span,
      );
    const statement: Statement = {
      id: this.id(),
      span: keyword.span,
      kind: 'output',
      output,
      properties: [],
    };
    if (output === 'draw') {
      const shape = this.expectIdentifier('shape: line, box, ellipse or note');
      const known = findIn(DRAW_SHAPES, shape.name);
      if (!known) {
        return this.fail(
          'P005',
          'A drawing is a line, a box, an ellipse or a note',
          shape.span,
        );
      }
      statement.shape = known;
      statement.subject = this.parseExpression();
      if (known !== 'note') {
        this.expectKeyword('to');
        statement.target = this.parseExpression();
      }
      if (this.matchKeyword('when'))
        statement.condition = this.parseExpression();
    } else if (output === 'enter' || output === 'exit' || output === 'cancel') {
      if (this.current.kind === 'identifier') {
        const side = this.advance();
        if (side.text !== 'long' && side.text !== 'short') {
          return this.fail(
            'P005',
            "An order side is 'long' or 'short'",
            side.span,
          );
        }
        statement.side = side.text;
      } else if (output === 'enter') {
        return this.fail(
          'P005',
          "'enter' needs a side: enter long when ... or enter short when ...",
          this.current.span,
        );
      }
      this.expectKeyword('when');
      statement.condition = this.parseExpression();
    } else if (output === 'show' || output === 'level' || output === 'fill') {
      statement.subject = this.parseExpression();
      if (output === 'fill') {
        this.expectKeyword('to');
        statement.target = this.parseExpression();
      }
    } else {
      this.expectKeyword('when');
      statement.condition = this.parseExpression();
    }
    if (this.matchKeyword('as')) statement.title = this.parseExpression();
    statement.properties = this.parseOutputProperties();
    statement.span = joinSpans(keyword.span, this.previousSpan(keyword.span));
    return statement;
  }

  protected parseOutputProperties(): Property[] {
    return this.isOperator('{') ? this.parseProperties() : [];
  }

  protected parseAnchor(): Statement {
    const keyword = this.expectKeyword('anchor');
    const name = this.expectIdentifier('anchor name');
    return {
      id: this.id(),
      span: joinSpans(keyword.span, name.span),
      kind: 'anchor',
      name,
    };
  }

  protected parsePattern(): Pattern {
    if (!this.isOperator('(')) return this.expectIdentifier('variable name');
    const open = this.advance();
    const elements: Identifier[] = [];
    do {
      elements.push(this.expectIdentifier('variable name'));
    } while (this.matchOperator(','));
    const close = this.expectOperator(')');
    return {
      id: this.id(),
      span: joinSpans(open.span, close.span),
      kind: 'tuplePattern',
      elements,
    };
  }

  protected parseType(): TypeNode {
    const start = this.current;
    const name = this.expectIdentifier('type name');
    const typeArgs: TypeNode[] = [];
    if (this.matchOperator('<')) {
      do {
        typeArgs.push(this.parseType());
      } while (this.matchOperator(','));
      this.expectOperator('>');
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

  protected parseFunction(exported: boolean): FunctionDeclaration {
    const keyword = this.expectKeyword('fn');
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
        params.push(this.parseParameter());
      } while (this.matchOperator(','));
    }
    this.expectOperator(')');
    const returnType = this.matchOperator('->') ? this.parseType() : undefined;
    const body = this.parseFunctionBody();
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

  protected parseFunctionBody(): Block {
    if (this.isOperator('{')) return this.parseBlock();
    const arrow = this.expectOperator('=');
    const expression = this.parseExpression();
    const statement: Statement = {
      id: this.id(),
      span: expression.span,
      kind: 'expressionStatement',
      expression,
    };
    return {
      id: this.id(),
      span: joinSpans(arrow.span, expression.span),
      kind: 'block',
      statements: [statement],
    };
  }

  protected parseParameter(): Parameter {
    const name = this.expectIdentifier('parameter name');
    const parameter: Parameter = {
      id: this.id(),
      span: name.span,
      name: name.name,
    };
    if (this.matchOperator(':')) parameter.typeAnnotation = this.parseType();
    if (this.matchOperator('='))
      parameter.defaultValue = this.parseExpression();
    parameter.span = joinSpans(name.span, this.previousSpan(name.span));
    return parameter;
  }

  protected parseTypeDeclaration(exported: boolean): TypeDeclaration {
    const keyword = this.expectKeyword('type');
    const name = this.expectIdentifier('type name');
    this.expectOperator('{');
    const fields: FieldDeclaration[] = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      fields.push(this.parseField());
      if (this.current.kind === 'newline') this.skipNewlines();
      else if (!this.isOperator('}')) this.matchOperator(',');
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

  protected parseField(): FieldDeclaration {
    const name = this.expectIdentifier('field name');
    this.expectOperator(':');
    const typeAnnotation = this.parseType();
    const field: FieldDeclaration = {
      id: this.id(),
      span: joinSpans(name.span, typeAnnotation.span),
      name: name.name,
      typeAnnotation,
    };
    if (this.matchOperator('=')) field.defaultValue = this.parseExpression();
    return field;
  }

  protected parseFor(): Statement {
    const keyword = this.expectKeyword('for');
    const variable = this.expectIdentifier('loop variable');
    if (this.matchKeyword('in')) {
      const iterable = this.parseExpression();
      const body = this.parseBlock();
      return {
        id: this.id(),
        span: joinSpans(keyword.span, body.span),
        kind: 'forIn',
        variable,
        iterable,
        body,
      };
    }
    if (this.matchOperator(',')) {
      const second = this.expectIdentifier('loop variable');
      this.expectKeyword('in');
      const iterable = this.parseExpression();
      const body = this.parseBlock();
      return {
        id: this.id(),
        span: joinSpans(keyword.span, body.span),
        kind: 'forIn',
        variable: second,
        indexVariable: variable,
        iterable,
        body,
      };
    }
    this.expectOperator('=');
    const from = this.parseExpression();
    this.expectKeyword('to');
    const to = this.parseExpression();
    const step = this.matchKeyword('by') ? this.parseExpression() : undefined;
    const body = this.parseBlock();
    const statement: Statement = {
      id: this.id(),
      span: joinSpans(keyword.span, body.span),
      kind: 'for',
      variable,
      from,
      to,
      body,
    };
    if (step) statement.step = step;
    return statement;
  }

  protected parseWhile(): Statement {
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

  protected parseReturn(): Statement {
    const keyword = this.expectKeyword('return');
    const hasValue =
      this.current.kind !== 'newline' && !this.atEnd() && !this.isOperator('}');
    if (!hasValue) return { id: this.id(), span: keyword.span, kind: 'return' };
    const value = this.parseExpression();
    return {
      id: this.id(),
      span: joinSpans(keyword.span, value.span),
      kind: 'return',
      value,
    };
  }

  protected parseExpressionOrAssignment(): Statement {
    const expression = this.parseExpression();
    const operator = this.current;
    const assignmentOperator =
      operator.kind === 'operator'
        ? findIn(ASSIGNMENT_OPERATORS, operator.text)
        : undefined;
    if (assignmentOperator) {
      this.advance();
      const value = this.parseExpression();
      return {
        id: this.id(),
        span: joinSpans(expression.span, value.span),
        kind: 'assignment',
        operator: assignmentOperator,
        target: expression,
        value,
      };
    }
    return {
      id: this.id(),
      span: expression.span,
      kind: 'expressionStatement',
      expression,
    };
  }

  protected binaryOperator(token: Token): BinaryOperator | undefined {
    return token.kind === 'operator' && isBinaryOperator(token.text)
      ? token.text
      : undefined;
  }

  parseExpression(minPrecedence = 0): Expression {
    let left = this.parseUnary();
    for (;;) {
      const token = this.current;
      if (
        token.kind === 'operator' &&
        token.text === '|>' &&
        PIPE_PRECEDENCE >= minPrecedence
      ) {
        left = this.parsePipe(left);
        continue;
      }
      const operator = this.binaryOperator(token);
      if (!operator) break;
      const precedence = BINARY_PRECEDENCE[operator];
      if (precedence < minPrecedence) break;
      this.advance();
      const right = this.parseExpression(precedence + 1);
      left = {
        id: this.id(),
        span: joinSpans(left.span, right.span),
        kind: 'binary',
        operator,
        left,
        right,
      };
    }
    return left;
  }

  protected parsePipe(input: Expression): Expression {
    this.expectOperator('|>');
    const target = this.parseExpression(PIPE_PRECEDENCE + 1);
    const piped: Argument = { id: this.id(), span: input.span, value: input };
    const span = joinSpans(input.span, target.span);
    if (target.kind === 'call') {
      return { ...target, id: this.id(), span, args: [piped, ...target.args] };
    }
    if (target.kind === 'identifier' || target.kind === 'member') {
      return {
        id: this.id(),
        span,
        kind: 'call',
        callee: target,
        args: [piped],
      };
    }
    return this.fail(
      'P006',
      'The right side of |> must be a function or a call',
      target.span,
    );
  }

  protected parseUnary(): Expression {
    const token = this.current;
    if (
      token.kind === 'operator' &&
      (token.text === '-' || token.text === '+' || token.text === '!')
    ) {
      this.advance();
      const operand = this.parseExpression(UNARY_PRECEDENCE);
      return {
        id: this.id(),
        span: joinSpans(token.span, operand.span),
        kind: 'unary',
        operator: token.text,
        operand,
      };
    }
    return this.parsePostfix();
  }

  protected parsePostfix(): Expression {
    let expression = this.parsePrimary();
    for (;;) {
      if (this.isOperator('(')) {
        const args = this.parseArguments();
        expression = {
          id: this.id(),
          span: joinSpans(expression.span, this.previousSpan(expression.span)),
          kind: 'call',
          callee: expression,
          args,
        };
      } else if (this.isOperator('[')) {
        this.advance();
        const index = this.parseExpression();
        const close = this.expectOperator(']');
        expression = {
          id: this.id(),
          span: joinSpans(expression.span, close.span),
          kind: 'index',
          object: expression,
          index,
        };
      } else if (this.isOperator('.')) {
        this.advance();
        const property = this.current;
        if (property.kind !== 'identifier' && property.kind !== 'keyword') {
          this.fail('P002', 'Expected member name');
        }
        this.advance();
        if (property.text === 'prev') {
          expression = this.parseHistory(expression, property.span);
          continue;
        }
        expression = {
          id: this.id(),
          span: joinSpans(expression.span, property.span),
          kind: 'member',
          object: expression,
          property: property.text,
          propertySpan: property.span,
        };
      } else {
        return expression;
      }
    }
  }

  protected parseHistory(object: Expression, nameSpan: Span): Expression {
    const history: Expression = {
      id: this.id(),
      span: joinSpans(object.span, nameSpan),
      kind: 'history',
      object,
    };
    if (!this.isOperator('(')) return history;
    this.advance();
    history.offset = this.parseExpression();
    const close = this.expectOperator(')');
    history.span = joinSpans(object.span, close.span);
    return history;
  }

  protected parseArguments(): Argument[] {
    this.expectOperator('(');
    const args: Argument[] = [];
    if (!this.isOperator(')')) {
      do {
        if (this.isOperator(')')) break;
        args.push(this.parseArgument());
      } while (this.matchOperator(','));
    }
    this.expectOperator(')');
    return args;
  }

  protected parseArgument(): Argument {
    const token = this.current;
    const isNamed =
      (token.kind === 'identifier' || token.kind === 'keyword') &&
      this.isOperator(':', this.peekToken(1));
    if (isNamed) {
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
    const value = this.parseExpression();
    return { id: this.id(), span: value.span, value };
  }

  protected parsePrimary(): Expression {
    const token = this.current;
    switch (token.kind) {
      case 'int':
      case 'float':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'number',
          value: Number(token.text),
          isInt: token.kind === 'int',
        };
      case 'string':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'string',
          value: token.text,
        };
      case 'color':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'color',
          rgba: parseColor(token.text),
        };
      case 'identifier':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'identifier',
          name: token.text,
        };
      case 'keyword':
        return this.parseKeywordPrimary(token);
      case 'operator':
        return this.parseOperatorPrimary(token);
      default:
        return this.fail('P005', 'Expected expression');
    }
  }

  protected parseKeywordPrimary(token: Token): Expression {
    switch (token.text) {
      case 'true':
      case 'false':
        this.advance();
        return {
          id: this.id(),
          span: token.span,
          kind: 'bool',
          value: token.text === 'true',
        };
      case 'none':
        this.advance();
        return { id: this.id(), span: token.span, kind: 'none' };
      case 'if':
        return this.parseIf();
      case 'on':
        return this.parseOn();
      default:
        return this.fail('P005', 'Expected expression');
    }
  }

  protected parseOperatorPrimary(token: Token): Expression {
    if (token.text === '(') return this.parseParenthesized();
    if (token.text === '[') return this.parseArrayLiteral();
    return this.fail('P005', 'Expected expression');
  }

  protected parseParenthesized(): Expression {
    const open = this.expectOperator('(');
    const first = this.parseExpression();
    if (!this.isOperator(',')) {
      this.expectOperator(')');
      return first;
    }
    const elements = [first];
    while (this.matchOperator(',')) {
      if (this.isOperator(')')) break;
      elements.push(this.parseExpression());
    }
    const close = this.expectOperator(')');
    return {
      id: this.id(),
      span: joinSpans(open.span, close.span),
      kind: 'tuple',
      elements,
    };
  }

  protected parseArrayLiteral(): Expression {
    const open = this.expectOperator('[');
    const elements: Expression[] = [];
    if (!this.isOperator(']')) {
      do {
        if (this.isOperator(']')) break;
        elements.push(this.parseExpression());
      } while (this.matchOperator(','));
    }
    const close = this.expectOperator(']');
    return {
      id: this.id(),
      span: joinSpans(open.span, close.span),
      kind: 'array',
      elements,
    };
  }

  protected parseOn(): OnExpression {
    const keyword = this.expectKeyword('on');
    const timeframe = this.parseExpression();
    const live =
      this.current.kind === 'identifier' && this.current.text === 'live';
    if (live) this.advance();
    const body = this.parseBlock();
    return {
      id: this.id(),
      span: joinSpans(keyword.span, body.span),
      kind: 'on',
      timeframe,
      live,
      body,
    };
  }

  protected parseIf(): IfExpression {
    const keyword = this.expectKeyword('if');
    const condition = this.parseExpression();
    const consequent = this.parseBlock();
    let otherwise: Block | IfExpression | undefined;
    if (this.matchKeyword('else')) {
      otherwise = this.isKeyword('if') ? this.parseIf() : this.parseBlock();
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
}
