import type { Expression, IfExpression, Statement } from '../syntax/ast';
import { MULTIPLICATIVE, wrap } from './emit';
import { PineExpressionEmitter } from './pine-expression';

export abstract class PineStatementEmitter extends PineExpressionEmitter {
  protected emitStatements(
    statements: readonly Statement[],
    valueUsed: boolean,
  ): void {
    statements.forEach((statement, index) => {
      this.emitStatement(
        statement,
        valueUsed && index === statements.length - 1,
      );
    });
  }

  protected emitStatement(statement: Statement, isValue: boolean): void {
    switch (statement.kind) {
      case 'declaration':
        this.emitDeclaration(statement, false);
        return;
      case 'assignment':
        this.emitAssignment(statement);
        return;
      case 'expressionStatement':
        this.emitExpressionStatement(statement.expression, isValue);
        return;
      case 'for':
        this.emitFor(statement);
        return;
      case 'forIn':
        this.emitForIn(statement);
        return;
      case 'while':
        this.emitWhile(statement);
        return;
      case 'break':
        this.line('break');
        return;
      case 'continue':
        this.line('continue');
        return;
      case 'return':
        this.emitReturn(statement, isValue);
        return;
      default:
        return;
    }
  }

  protected emitReturn(
    statement: Statement & { kind: 'return' },
    isValue: boolean,
  ): void {
    if (!isValue) {
      this.report(
        'E300',
        'Pine functions return their last expression; an early return cannot be exported. Restructure with if/else',
        statement.span,
      );
      return;
    }
    if (statement.value) this.line(this.expression(statement.value).text);
  }

  protected emitAssignment(
    statement: Statement & { kind: 'assignment' },
  ): void {
    const target = statement.target;
    const value = this.expression(statement.value);
    if (target.kind === 'identifier') {
      const operator = statement.operator === '=' ? ':=' : statement.operator;
      this.line(`${this.name(target.name)} ${operator} ${value.text}`);
      return;
    }
    if (target.kind === 'index') {
      const list = this.expression(target.object);
      const index = this.expression(target.index);
      const updated =
        statement.operator === '='
          ? value.text
          : `array.get(${list.text}, ${index.text}) ${statement.operator.slice(0, 1)} ${wrap(value, MULTIPLICATIVE + 1)}`;
      this.line(`array.set(${list.text}, ${index.text}, ${updated})`);
    }
  }

  protected emitExpressionStatement(
    expression: Expression,
    isValue: boolean,
  ): void {
    if (expression.kind === 'if' && !isValue) {
      this.emitIfStatement(expression);
      return;
    }
    this.line(this.expression(expression).text);
  }

  protected emitIfStatement(node: IfExpression, keyword = 'if'): void {
    const condition = this.expression(node.condition);
    this.line(`${keyword} ${condition.text}`);
    this.emitIndented(node.consequent.statements, false);
    if (!node.otherwise) return;
    if (node.otherwise.kind === 'if') {
      this.emitIfStatement(node.otherwise, 'else if');
      return;
    }
    this.line('else');
    this.emitIndented(node.otherwise.statements, false);
  }

  protected emitIndented(
    statements: readonly Statement[],
    valueUsed: boolean,
  ): void {
    this.scope.indent += 1;
    const before = this.scope.lines.length;
    this.emitStatements(statements, valueUsed);
    if (this.scope.lines.length === before) this.line('na');
    this.scope.indent -= 1;
  }

  protected emitFor(statement: Statement & { kind: 'for' }): void {
    const variable = this.analysis.declarations.get(statement.id)?.[0];
    const name = this.name(variable?.name ?? statement.variable.name);
    const from = this.expression(statement.from);
    const to = this.expression(statement.to);
    const step = statement.step ? this.expression(statement.step) : undefined;
    this.line(
      `for ${name} = ${from.text} to ${to.text}${step ? ` by ${step.text}` : ''}`,
    );
    this.emitIndented(statement.body.statements, false);
  }

  protected emitForIn(statement: Statement & { kind: 'forIn' }): void {
    const iterable = this.expression(statement.iterable);
    const value = this.name(statement.variable.name);
    const index = statement.indexVariable
      ? this.name(statement.indexVariable.name)
      : undefined;
    this.line(
      `for ${index ? `[${index}, ${value}]` : value} in ${iterable.text}`,
    );
    this.emitIndented(statement.body.statements, false);
  }

  protected emitWhile(statement: Statement & { kind: 'while' }): void {
    this.line(`while ${this.expression(statement.condition).text}`);
    this.emitIndented(statement.body.statements, false);
  }
}
