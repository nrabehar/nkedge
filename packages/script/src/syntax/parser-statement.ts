import type { Block, Statement } from './ast';
import {
  ASSIGNMENT_OPERATORS,
  findIn,
  ParseAbort,
  joinSpans,
} from './parser-support';
import { TypeParser } from './parser-types';

export abstract class StatementParser extends TypeParser {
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
        case 'candle':
        case 'paintbar':
        case 'mark':
        case 'alert':
        case 'trace':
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
        case 'enum':
          return this.parseEnumDeclaration(false);
        case 'import':
          return this.parseImport();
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

  protected parseImport(): Statement {
    const keyword = this.expectKeyword('import');
    const library = this.parseExpression();
    if (library.kind !== 'string') {
      return this.fail(
        'P005',
        'A library is imported by its name in quotes: import "Name" as alias',
        library.span,
      );
    }
    this.expectKeyword('as');
    const alias = this.expectIdentifier('library alias');
    return {
      id: this.id(),
      span: joinSpans(keyword.span, alias.span),
      kind: 'import',
      library: library.value,
      alias,
    };
  }

  protected parseExported(): Statement {
    this.expectKeyword('export');
    if (this.isKeyword('fn')) return this.parseFunction(true);
    if (this.isKeyword('type')) return this.parseTypeDeclaration(true);
    if (this.isKeyword('enum')) return this.parseEnumDeclaration(true);
    if (this.isKeyword('let')) {
      const declaration = this.parseDeclaration();
      if (declaration.kind === 'declaration') declaration.exported = true;
      return declaration;
    }
    return this.fail(
      'P004',
      "Expected 'fn', 'type', 'enum' or 'let' after 'export'",
    );
  }

  protected parseDeclaration(): Statement {
    const keyword = this.expectKeyword('let');
    const mutable = this.matchKeyword('mut') !== undefined;
    const persistent = this.matchKeyword('varip') !== undefined;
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
    if (persistent) declaration.persistent = true;
    return declaration;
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
}
