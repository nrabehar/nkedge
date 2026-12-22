import type {
  Argument,
  Block,
  Expression,
  FunctionDeclaration,
  Identifier,
  Parameter,
  Statement,
  TypeDeclaration,
} from './ast';
import { joinSpans } from './parser-support';
import type { Span } from './source';
import { PythonExpressionParser } from './python-parser-expression';

export class PythonParser extends PythonExpressionParser {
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

  protected rangeLoop(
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

  protected inclusive(
    end: Expression,
    step: Expression | undefined,
  ): Expression {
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

  protected parseDef(exported: boolean): FunctionDeclaration {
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

  protected parseEnum(exported: boolean): TypeDeclaration {
    const keyword = this.expectKeyword('enum');
    const name = this.expectIdentifier('enum name');
    this.expectOperator(':');
    this.expectOperator('{');
    const members: string[] = [];
    this.skipNewlines();
    while (!this.isOperator('}') && !this.atEnd()) {
      members.push(this.expectIdentifier('enum member').name);
      this.matchOperator(',');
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

  protected parseClass(exported: boolean): TypeDeclaration {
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
