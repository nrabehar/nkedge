import type {
  Argument,
  Block,
  Expression,
  IfExpression,
  TypeNode,
} from './ast';
import { joinSpans } from './parser-support';
import type { Token } from './tokens';
import { NOT_PRECEDENCE } from './python-parser-support';
import { PythonStatementParser } from './python-parser-statement';

export abstract class PythonExpressionParser extends PythonStatementParser {
  override parseExpression(minPrecedence = 0): Expression {
    const value = super.parseExpression(minPrecedence);
    if (minPrecedence !== 0 || !this.isKeyword('if')) return value;
    this.advance();
    const condition = super.parseExpression(1);
    this.expectKeyword('else');
    const otherwise = this.parseExpression();
    return this.ternary(value, condition, otherwise);
  }

  protected single(expression: Expression): Block {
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

  protected ternary(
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
}
