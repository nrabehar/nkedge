import type {
  Block,
  Expression,
  Identifier,
  Pattern,
  Property,
  Statement,
  TypeNode,
  VariableDeclaration,
} from './ast';
import { joinSpans } from './parser-support';
import type { Span } from './source';
import { CLASSIC_WORDS } from './python-parser-support';
import type { Scope } from './python-parser-support';
import { PythonHeaderParser } from './python-parser-header';

export abstract class PythonStatementParser extends PythonHeaderParser {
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
        case 'enum':
          return this.parseEnum(false);
        case 'varip': {
          this.advance();
          const declaration = this.parseBinding();
          if (declaration.kind === 'declaration') declaration.persistent = true;
          return declaration;
        }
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

  protected parseExport(): Statement {
    this.expectKeyword('export');
    if (this.isKeyword('def')) return this.parseDef(true);
    if (this.isKeyword('class')) return this.parseClass(true);
    if (this.isKeyword('enum')) return this.parseEnum(true);
    if (this.current.kind === 'identifier') {
      const declaration = this.parseBinding();
      if (declaration.kind === 'declaration') declaration.exported = true;
      return declaration;
    }
    return this.fail(
      'P004',
      "Expected 'def', 'class' or 'enum' after 'export'",
    );
  }

  protected tupleTargetAhead(): boolean {
    let offset = 0;
    for (;;) {
      if (this.peekToken(offset).kind !== 'identifier') return false;
      const next = this.peekToken(offset + 1);
      if (this.isOperator('=', next)) return offset > 0;
      if (!this.isOperator(',', next)) return false;
      offset += 2;
    }
  }

  protected tryParseBinding(): Statement | undefined {
    const next = this.peekToken(1);
    if (this.isOperator(':', next)) return this.parseBinding();
    if (this.isOperator('=', next)) return this.parseBinding();
    if (this.isOperator(',', next) && this.tupleTargetAhead()) {
      return this.parseBinding();
    }
    return undefined;
  }

  protected parsePythonPattern(): Pattern {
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

  protected parseBinding(): Statement {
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

  protected reassign(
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

  protected inputCall(
    expression: Expression,
  ): Extract<Expression, { kind: 'call' }> | undefined {
    return expression.kind === 'call' &&
      expression.callee.kind === 'identifier' &&
      expression.callee.name === 'input'
      ? expression
      : undefined;
  }

  protected parseInput(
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
}
