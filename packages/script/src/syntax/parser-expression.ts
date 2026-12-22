import type {
  Argument,
  BinaryOperator,
  Block,
  Expression,
  IfExpression,
  OnExpression,
  Statement,
  VariableDeclaration,
} from './ast';
import type { Span } from './source';
import type { Token } from './tokens';
import {
  PIPE_PRECEDENCE,
  BINARY_PRECEDENCE,
  isBinaryOperator,
  UNARY_PRECEDENCE,
  joinSpans,
  parseColor,
} from './parser-support';
import { ParserBase } from './parser-base';

export abstract class ExpressionParser extends ParserBase {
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
      case 'switch':
        return this.parseSwitch();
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

  protected parseArmBody(): Block {
    if (this.isOperator('{')) return this.parseBlock();
    const expression = this.parseExpression();
    const statement: Statement = {
      id: this.id(),
      span: expression.span,
      kind: 'expressionStatement',
      expression,
    };
    return {
      id: this.id(),
      span: expression.span,
      kind: 'block',
      statements: [statement],
    };
  }

  protected parseSwitch(): Expression {
    const keyword = this.expectKeyword('switch');
    const subject = this.isOperator('{') ? undefined : this.parseExpression();
    this.matchOperator(':');
    this.expectOperator('{');
    const arms: { conditions: Expression[]; body: Block }[] = [];
    let fallback: Block | undefined;
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      if (this.matchKeyword('else')) {
        this.expectOperator('->');
        fallback = this.parseArmBody();
      } else {
        const conditions = [this.parseExpression()];
        while (this.matchOperator(',')) conditions.push(this.parseExpression());
        this.expectOperator('->');
        arms.push({ conditions, body: this.parseArmBody() });
      }
      if (this.current.kind === 'newline') this.skipNewlines();
      else if (!this.isOperator('}')) this.expectOperator(',');
      this.skipNewlines();
    }
    const close = this.expectOperator('}');
    const span = joinSpans(keyword.span, close.span);
    if (arms.length === 0) {
      return this.fail('P006', 'A switch needs at least one case');
    }
    const simple =
      subject === undefined ||
      subject.kind === 'identifier' ||
      subject.kind === 'string' ||
      subject.kind === 'number' ||
      subject.kind === 'bool';
    const held = simple ? undefined : `__switch${this.id()}`;
    const test = (pattern: Expression): Expression => {
      if (subject === undefined) return pattern;
      const left: Expression =
        held === undefined
          ? Object.assign(structuredClone(subject), { id: this.id() })
          : { id: this.id(), span, kind: 'identifier', name: held };
      return {
        id: this.id(),
        span: pattern.span,
        kind: 'binary',
        operator: '==',
        left,
        right: pattern,
      };
    };
    let otherwise: Block | IfExpression | undefined = fallback;
    let chain: IfExpression | undefined;
    for (const arm of arms.toReversed()) {
      const [first, ...rest] = arm.conditions;
      if (!first) continue;
      let condition = test(first);
      for (const pattern of rest) {
        condition = {
          id: this.id(),
          span,
          kind: 'binary',
          operator: '||',
          left: condition,
          right: test(pattern),
        };
      }
      const branch: IfExpression = {
        id: this.id(),
        span,
        kind: 'if',
        condition,
        consequent: arm.body,
      };
      if (otherwise) branch.otherwise = otherwise;
      otherwise = branch;
      chain = branch;
    }
    if (!chain) return this.fail('P006', 'A switch needs at least one case');
    if (held === undefined || subject === undefined) return chain;
    const declaration: VariableDeclaration = {
      id: this.id(),
      span,
      kind: 'declaration',
      mutable: false,
      pattern: { id: this.id(), span, kind: 'identifier', name: held },
      initializer: subject,
    };
    return {
      id: this.id(),
      span,
      kind: 'if',
      condition: { id: this.id(), span, kind: 'bool', value: true },
      consequent: {
        id: this.id(),
        span,
        kind: 'block',
        statements: [
          declaration,
          {
            id: this.id(),
            span,
            kind: 'expressionStatement',
            expression: chain,
          },
        ],
      },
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
