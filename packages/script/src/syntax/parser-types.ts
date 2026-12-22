import type {
  Block,
  FieldDeclaration,
  FunctionDeclaration,
  Identifier,
  Parameter,
  Pattern,
  Statement,
  TypeDeclaration,
  TypeNode,
} from './ast';
import { joinSpans } from './parser-support';
import { ExpressionParser } from './parser-expression';

export abstract class TypeParser extends ExpressionParser {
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
    while (this.isOperator('.') && this.peekToken(1).kind === 'identifier') {
      this.advance();
      name.name = `${name.name}.${this.advance().text}`;
    }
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

  protected parseEnumDeclaration(exported: boolean): TypeDeclaration {
    const keyword = this.expectKeyword('enum');
    const name = this.expectIdentifier('enum name');
    this.expectOperator('{');
    const members: string[] = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      members.push(this.expectIdentifier('enum member').name);
      if (this.current.kind === 'newline') this.skipNewlines();
      else if (!this.isOperator('}')) this.expectOperator(',');
      this.skipNewlines();
    }
    const close = this.expectOperator('}');
    return {
      id: this.id(),
      span: joinSpans(keyword.span, close.span),
      kind: 'typeDeclaration',
      name: name.name,
      fields: [],
      members,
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
}
